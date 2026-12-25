import {readMeasurements} from './src/lib/tailoring.js';
import {trustedOrigins} from './server/origins.js';
import {cancelDesign,decodeDesign,saveDesign,listDesigns,designPhoto} from './server/designRequests.js';
import {installCatalog,migrateCatalog} from './server/catalogStore.js';
import 'dotenv/config';
import {clerkMiddleware,getAuth} from '@clerk/express';
import {installAccess} from './server/access.js';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {pool} from './server/config/database.js';
import {load,mergeGuest} from './server/cloudStore.js';
import {
  calculateBagTotals,
  filterAndSortProducts,
  FREE_SHIPPING_THRESHOLD,
  validateBespokeForm,
  validateCheckoutForm,
  validateHeroVideoUrl,
  type BagItem,
  type BespokeInquiryRecord,
  type CustomMeasurements,
  type DepartmentId,
  type HeroMediaConfig,
  type Occasion,
  type OrderRecord,
  type Product,
  type SortOption,
} from './src/lib/catalog.js';
import { DEPARTMENTS, SEED_PRODUCTS } from './src/lib/seedData.js';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const STORE_PATH = path.resolve(DATA_DIR, 'store-cad.json');
const GUIDE_PDF_PATH = path.resolve(process.cwd(), 'private', 'guides', 'KB-by-Sufiya-Store-Management-Guide.pdf');
const MAX_VIDEO_BYTES = (process.env.VERCEL ? 4 : 45) * 1024 * 1024; // 45 MB limit

const DEFAULT_VIDEO_URL =
  '/assets/aistudio/Wedding_outfit_of_the_day__trending__trendingreels____fyp__reelkarofeelkaro__suit_349267bb.mp4';

const DEFAULT_HERO_MEDIA: HeroMediaConfig = {
  mode: 'video',
  videoUrl: DEFAULT_VIDEO_URL,
  videoLabel: 'Wedding Suit Campaign Reel',
  posterUrl: '',
  mobilePosterUrl: '',
  eyebrow: 'Chapter I · Bridal Edit',
  headline: 'KB by Sufiya',
  subtitle: 'a beginning shaped by artistry, detail, and timeless craft.',
  scrimOpacity: 0.14,
  updatedAt: new Date(0).toISOString(),
};

const VALID_DEPARTMENT_IDS = new Set<string>(DEPARTMENTS.map((d) => d.id));

interface RawBagLine {
  lineId: string;
  productId: string;
  size: string;
  quantity: number;
  customMeasurements?: CustomMeasurements;
}

export interface PersistedStore {
  catalogCurrency: 'CAD';
  products: Product[];
  bags: Record<string, RawBagLine[]>;
  wishlists: Record<string, string[]>;
  orders: Record<string, OrderRecord[]>;
  inquiries: Record<string, BespokeInquiryRecord[]>;
  newsletter: Array<{ email: string; subscribedAt: string }>;
  heroMedia: HeroMediaConfig;
}

function createInitialStore(): PersistedStore {
  return {
    catalogCurrency:'CAD', products: SEED_PRODUCTS,
    bags: {},
    wishlists: {},
    orders: {},
    inquiries: {},
    newsletter: [],
    heroMedia: DEFAULT_HERO_MEDIA,
  };
}

class CatalogSetupError extends Error {}

// The bundled INR sample already has matching CAD prices in seedData.
const sampleINR = new Map<string, number>([
  ['kb-c-01',84500], ['kb-c-02',26800], ['kb-c-03',112000], ['kb-c-04',18900],
  ['kb-c-05',34500], ['kb-c-06',21500], ['kb-c-07',16400], ['kb-c-08',42000],
]);

function readStore(): PersistedStore {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const seeded = createInitialStore();
      const legacy=path.join(DATA_DIR,'store.json');
      if(fs.existsSync(legacy)){
        const original=JSON.parse(fs.readFileSync(legacy,'utf8'));
        const currency = original.catalogCurrency ?? 'INR';
        if (!['CAD','INR'].includes(currency) || !Array.isArray(original.products)) {
          throw new CatalogSetupError('Check the catalog currency and product list in data/store.json.');
        }
        Object.assign(seeded,original,{catalogCurrency:'CAD'});
        if (currency === 'INR') {
          const configured = process.env.INR_PER_CAD?.trim();
          const ratio = Number(configured);
          for (const p of seeded.products) {
            const sample = SEED_PRODUCTS.find(item=>item.id===p.id);
            if (!configured && sample && sampleINR.get(p.id)===p.price &&
                (p.compareAtPrice ?? 0)===(p.id==='kb-c-01'?96000:0)) {
              p.price=sample.price;
              p.compareAtPrice=sample.compareAtPrice;
              continue;
            }
            if (!Number.isFinite(ratio) || ratio<1 || ratio>1000) {
              throw new CatalogSetupError('Custom INR prices require INR_PER_CAD in .env. Set your chosen number of rupees per Canadian dollar and restart Express.');
            }
            p.price=Math.round(p.price*100/ratio)/100;
            if(p.compareAtPrice)p.compareAtPrice=Math.round(p.compareAtPrice*100/ratio)/100;
          }
        }
      }
      writeStore(seeded);
      return seeded;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedStore>;
    if(parsed.catalogCurrency!=='CAD') throw new Error('Expected migrated CAD catalog');
    const existingHero =
      parsed.heroMedia && typeof parsed.heroMedia === 'object'
        ? { ...DEFAULT_HERO_MEDIA, ...parsed.heroMedia }
        : DEFAULT_HERO_MEDIA;
    // Migrate legacy headline or empty image-only hero to the user's uploaded campaign video
    let migratedHero: HeroMediaConfig =
      existingHero.headline === 'Khanz Couture' || existingHero.headline === 'Khanz Boutique'
        ? { ...existingHero, headline: 'KB by Sufiya' }
        : existingHero;
    if (!migratedHero.videoUrl) {
      migratedHero = {
        ...migratedHero,
        mode: 'video',
        videoUrl: DEFAULT_VIDEO_URL,
        videoLabel: 'Wedding Suit Campaign Reel',
        scrimOpacity: 0.14,
      };
    }
    const store: PersistedStore = {
      catalogCurrency:'CAD',
      products: parsed.products ?? [],
      bags: parsed.bags && typeof parsed.bags === 'object' ? parsed.bags : {},
      wishlists: parsed.wishlists && typeof parsed.wishlists === 'object' ? parsed.wishlists : {},
      orders: parsed.orders && typeof parsed.orders === 'object' ? parsed.orders : {},
      inquiries: parsed.inquiries && typeof parsed.inquiries === 'object' ? parsed.inquiries : {},
      newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
      heroMedia: migratedHero,
    };

    if (migratedHero !== existingHero) {
      writeStore(store);
    }
    return store;
  } catch(error) { throw error; }
}

function writeStore(store: PersistedStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const resolved = path.resolve(STORE_PATH);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  const tempPath = `${resolved}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tempPath, resolved);
}

function sanitizeSessionId(raw: unknown): string {
  if (typeof raw !== 'string') return 'guest-default';
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length >= 4 ? cleaned : 'guest-default';
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function hydrateBag(store: PersistedStore, sessionId: string) {
  const rawLines = store.bags[sessionId] ?? [];
  const productMap = new Map(store.products.map((p) => [p.id, p]));
  const items: BagItem[] = [];

  for (const line of rawLines) {
    const product = productMap.get(line.productId);
    if (!product) continue;
    items.push({
      lineId: line.lineId,
      productId: line.productId,
      size: line.size,
      quantity: line.quantity,
      customMeasurements: line.customMeasurements,
      product,
    });
  }

  const totals = calculateBagTotals(
    items.map((item) => ({ price: item.product.price, quantity: item.quantity })),
  );

  return {
    items,
    itemCount: totals.itemCount,
    subtotal: totals.subtotal,
    shippingFee: totals.shippingFee,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    total: totals.total,
  };
}

// Never serialize a request's live catalog back into the legacy seed snapshot.
function catalogStore(res:express.Response):PersistedStore {
  const state=process.env.VERCEL && !res.locals.state ? createInitialStore() : requestStore(res);
  const products:Product[]=res.locals.catalog;
  if(!Array.isArray(products))throw Error('Catalog not loaded');
  const source=state.products;
  return Object.assign(state,{products,toJSON:()=>({...state,products:source})});
}

function getAccountId(req: express.Request) {
  return 'account:' + getAuth(req).userId;
}
function guestKey(req:express.Request){
  const key=req.header('x-client-session')??'';
  if(!/^[a-f0-9-]{36}$/i.test(key))throw Object.assign(Error('Missing guest session'),{status:400});
  return 'guest:'+crypto.createHash('sha256').update(key).digest('hex');
}
function getSessionId(req: express.Request): string {
  if(process.env.VERCEL)return getAuth(req).userId?getAccountId(req):guestKey(req);
  return sanitizeSessionId(req.header('x-client-session'));
}

function getVideoMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.webm') return 'video/webm';
  if (ext === '.mov') return 'video/quicktime';
  return 'video/mp4';
}

function resolveVideoExtension(contentType: string, rawFilename: string): '.mp4' | '.webm' | '.mov' | null {
  const lowerType = contentType.toLowerCase();
  const ext = path.extname(rawFilename).toLowerCase();
  if (lowerType.includes('webm') || ext === '.webm') return '.webm';
  if (lowerType.includes('quicktime') || ext === '.mov') return '.mov';
  if (lowerType.includes('mp4') || ext === '.mp4') return '.mp4';
  return null;
}

// Vercel has no durable local disk. Keep the non-catalog state in a private
// versioned row. Conflicting writes must retry instead of losing an order.
async function loadState(req:express.Request,res:express.Response,next:express.NextFunction){
  try{
    const path=req.baseUrl.toLowerCase();
    const admin=path.startsWith('/api/admin');
    const scope=admin?'admin':path==='/api/hero-media'?'hero':path==='/api/newsletter'?'newsletter':getSessionId(req);
    if(scope.startsWith('account:') && req.header('x-client-session')){
      await mergeGuest(guestKey(req),scope);
    }
    const state=createInitialStore();
    state.products=[];
    res.locals.state=state;
    res.locals.save=await load(state,scope,path==='/api/admin/dashboard'||path==='/api/admin/orders'||(path==='/api/orders'&&req.method==='GET'));
    res.set('Cache-Control','private, no-store');
    next();
  }catch(e){next(e)}
}
function requestStore(res:express.Response):PersistedStore{
  if(!process.env.VERCEL)return readStore();
  if(!res.locals.state)throw Error('Missing database state');
  return res.locals.state;
}
async function persistState(res:express.Response,store:PersistedStore,order?:OrderRecord){
  try{
    if(process.env.VERCEL)await res.locals.save(order,res.locals.clip);
    else writeStore(store);
    return true;
  }catch(e){
    if((e as {status?:number}).status===409){
      res.status(409).json({error:'Stock or account details changed. Refresh and try again.'});
    }else{
      console.error('Store write failed',(e as Error).name);
      res.status(503).json({error:'Unable to save your changes.'});
    }
    return false;
  }
}
function guarded(fn:express.RequestHandler):express.RequestHandler{
  return (req,res,next)=>{Promise.resolve(fn(req,res,next)).catch(next)};
}

export function createApi() {
  const app = express();
  app.set('case sensitive routing',true);
  app.use(clerkMiddleware({authorizedParties:trustedOrigins(PORT),
    publishableKey:process.env.VITE_CLERK_PUBLISHABLE_KEY?.trim()||process.env.CLERK_PUBLISHABLE_KEY?.trim()}));
  installAccess(app);
  app.disable('x-powered-by');
  app.post('/api/inquiries',express.json({limit:'4300kb'}));
  app.use(express.json({ limit: '100kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  
  installCatalog(app,()=>{
    if(process.env.VERCEL)throw new CatalogSetupError('Run the catalog migration locally before deploying.');
    return readStore().products;
  });
  if(process.env.VERCEL){

    app.get('/api/media/:filename',guarded(async(req,res)=>{
      const filename=String(req.params.filename);
      const {rows}=await pool.query('SELECT bytes FROM shop.hero_clips WHERE filename=$1',[filename]);
      if(!rows.length)return res.status(404).json({error:'Video not found.'});
      const bytes:Buffer=rows[0].bytes;
      res.set({'Accept-Ranges':'bytes','Cache-Control':'public,max-age=86400'});
      res.type(getVideoMimeType(filename));
      const ranges=req.range(bytes.length);
      if(ranges===-1)return res.status(416).set('Content-Range','bytes */'+bytes.length).end();
      if(Array.isArray(ranges)&&ranges.length===1){
        const {start,end}=ranges[0];
        return res.status(206).set('Content-Range',`bytes ${start}-${end}/${bytes.length}`).send(bytes.subarray(start,end+1));
      }
      res.send(bytes);
    }));
    app.use(['/api/admin/dashboard','/api/admin/orders','/api/admin/inquiries','/api/hero-media',
      '/api/bag','/api/wishlist','/api/orders','/api/newsletter'],loadState);
  }

  // Owner routes inherit installAccess(app)'s requireAdmin guard.
  app.use(['/api/orders','/api/admin'], (_req,res,next)=>{
    res.set('Cache-Control','private, no-store');
    next();
  });

  app.delete('/api/admin/orders/:id', guarded(async (req,res)=>{
    const store=requestStore(res);
    const matches=Object.values(store.orders).flat().filter(o=>o.id===req.params.id);
    if(!matches.length) return res.status(404).json({error:'Order not found.'});
    const order=matches[0];
    if(matches.length!==1 || order.status!=='Cancelled' || order.archivedAt)
      return res.status(409).json({error:'Only a unique cancelled order can be deleted.'});
    order.archivedAt=new Date().toISOString();
    order.archivedBy=getAuth(req).userId ?? undefined;
    if(!await persistState(res,store,order))return;
    res.json({success:true});
  }));

  app.get('/api/admin/dashboard', guarded(async (_req,res,next)=>{
    try{
    const store=catalogStore(res);
    const orders = Object.values(store.orders).flat().filter(order=>!order.archivedAt).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
    const totalOrderValue = orders.reduce((cents,order)=>
      order.currency==='CAD' && order.status!=='Cancelled'
        ? cents+Math.round(order.total*100) : cents,0)/100;
    const inquiries=await listDesigns(Object.values(store.inquiries).flat());
    res.set('Cache-Control','private, no-store').json({orders, inquiries, products:store.products, statistics:{
      totalOrders:orders.length,totalOrderValue,
      pendingOrders:orders.filter(order=>order.status !== 'Dispatched' && order.status !== 'Cancelled').length,
      totalProducts:store.products.length,
      outOfStock:store.products.filter(p=>p.stockCount===0).length,
      totalInquiries:inquiries.length
    }});
    }catch(e){next(e)}
  }));
  app.patch('/api/admin/orders/:id/status',guarded(async (req,res)=>{
    const store=requestStore(res);
    const status=req.body?.status;
    const allowedStatuses = ['Cancelled','Confirmed','In Atelier Tailoring','Dispatched'];
    if(!allowedStatuses.includes(status)) return res.status(400).json({error:'Unknown status.'});
    const matches=Object.values(store.orders).flat().filter(o=>o.id===req.params.id);
    if(!matches.length) return res.status(404).json({error:'Order not found.'});
    if(matches.length!==1) return res.status(409).json({error:'Duplicate order reference.'});
    const order=matches[0];
    if (order.archivedAt || order.status==='Cancelled' || order.status==='Dispatched') {
      return res.status(409).json({error:'This order is closed.'});
    }
    if(order.status==='In Atelier Tailoring' && status==='Confirmed') return res.status(409).json({error:'Tailoring has already started.'});
    if(status==='Cancelled'){
      order.cancelledAt=new Date().toISOString();
      order.cancelledBy=getAuth(req).userId ?? undefined;
    }
    order.status = status;
    if(!await persistState(res,store,order))return;
    res.json({order});
  }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', store: 'KB by Sufiya' });
  });

  // Hero Media Config API
  app.get('/api/hero-media', (_req, res) => {
    const store = requestStore(res);
    const pictures=(res.locals.catalog as Product[]).filter(p=>p.image);
    res.json({heroMedia:{...store.heroMedia,
      posterUrl:pictures[0]?.image??'',mobilePosterUrl:pictures[1]?.image??pictures[0]?.image??''}});
  });

  app.put('/api/hero-media', guarded(async (req, res) => {
    const store = requestStore(res);
    const current = store.heroMedia;
    const rawMode = sanitizeText(req.body?.mode, 16);
    const mode: 'image' | 'video' =
      rawMode === 'video' ? 'video' : rawMode === 'image' ? 'image' : current.mode;

    const rawUrl = typeof req.body?.videoUrl === 'string' ? req.body.videoUrl : current.videoUrl;
    const urlCheck = validateHeroVideoUrl(rawUrl);
    if(process.env.VERCEL && /^http:/i.test(rawUrl.trim())){
      res.status(400).json({error:'Use an HTTPS video link.'});
      return;
    }
    if (!urlCheck.valid) {
      res.status(400).json({ error: urlCheck.error ?? 'Invalid video URL.' });
      return;
    }

    const rawScrim = typeof req.body?.scrimOpacity === 'number' ? req.body.scrimOpacity : current.scrimOpacity;
    const scrimOpacity = Number.isFinite(rawScrim) ? Math.min(0.75, Math.max(0.08, rawScrim)) : current.scrimOpacity;

    const updated: HeroMediaConfig = {
      ...current,
      mode: mode === 'video' && urlCheck.normalized ? 'video' : 'image',
      videoUrl: urlCheck.normalized,
      videoLabel:
        typeof req.body?.videoLabel === 'string'
          ? sanitizeText(req.body.videoLabel, 80)
          : urlCheck.normalized === current.videoUrl
          ? current.videoLabel
          : '',
      eyebrow:
        typeof req.body?.eyebrow === 'string' && req.body.eyebrow.trim()
          ? sanitizeText(req.body.eyebrow, 80)
          : current.eyebrow,
      headline:
        typeof req.body?.headline === 'string' && req.body.headline.trim()
          ? sanitizeText(req.body.headline, 80)
          : current.headline,
      subtitle:
        typeof req.body?.subtitle === 'string' && req.body.subtitle.trim()
          ? sanitizeText(req.body.subtitle, 140)
          : current.subtitle,
      scrimOpacity,
      updatedAt: new Date().toISOString(),
    };

    store.heroMedia = updated;
    if(!await persistState(res,store))return;
    res.json({ heroMedia: updated });
  }));

  app.post(
    '/api/hero-media/upload',
    express.raw({
      type: ['video/mp4', 'video/webm', 'video/quicktime', 'application/octet-stream'],
      limit: MAX_VIDEO_BYTES,
    }),
    guarded(async (req, res) => {
      const contentType = String(req.header('content-type') || '');
      const encodedName = req.header('x-file-name-encoded');
      let rawName: string;
      try {
        const label = encodedName ? decodeURIComponent(encodedName) : req.header('x-file-name');
        rawName = sanitizeText(label, 255).replace(/[\x00-\x1f\x7f]/g, '');
      } catch {
        res.status(400).json({error:'Invalid video filename encoding.'});
        return;
      }
      const ext = resolveVideoExtension(contentType, rawName);
      if (!ext) {
        res.status(400).json({ error: 'Only MP4, WebM, and MOV video files are supported.' });
        return;
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Uploaded video file is empty.' });
        return;
      }

      if (req.body.length > MAX_VIDEO_BYTES) {
        res.status(413).json({ error: 'Video file must be under 45 MB.' });
        return;
      }

      const filename = `hero-${crypto.randomBytes(8).toString('hex')}${ext}`;
      if(process.env.VERCEL){
        res.locals.clip={filename,bytes:req.body};
      }else{
        fs.mkdirSync(UPLOADS_DIR,{recursive:true});
        fs.writeFileSync(path.join(UPLOADS_DIR,filename),req.body);
      }

      const store = requestStore(res);
      const updated: HeroMediaConfig = {
        ...store.heroMedia,
        mode: 'video',
        videoUrl: `/api/media/${filename}`,
        videoLabel: rawName || filename,
        updatedAt: new Date().toISOString(),
      };
      store.heroMedia = updated;
      if(!await persistState(res,store))return;

      res.status(201).json({ heroMedia: updated });
    }),
  );

  app.get('/api/media/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9._-]+\.(mp4|webm|mov)$/i.test(filename)) {
      res.status(400).json({ error: 'Invalid media identifier.' });
      return;
    }

    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Media file not found.' });
      return;
    }

    const stat = fs.statSync(resolved);
    const totalSize = stat.size;
    const mimeType = getVideoMimeType(filename);
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : totalSize - 1;
      if (Number.isNaN(start) || start >= totalSize || end >= totalSize || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
        return;
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${totalSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': mimeType,
      });
      fs.createReadStream(resolved, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Length': totalSize,
      'Content-Type': mimeType,
      'Accept-Ranges': 'bytes',
    });
    fs.createReadStream(resolved).pipe(res);
  });

  // Categories (Garments only)
  app.get('/api/categories', (_req, res) => {
    const store = catalogStore(res);
    const categories = DEPARTMENTS.map((dept) => {
      const deptProducts = store.products.filter((p) => p.department === dept.id);
      const subcategoryCounts = dept.subcategories.map((sub) => ({
        name: sub,
        count: deptProducts.filter((p) => p.subcategory === sub).length,
      }));
      return {
        ...dept,
        heroImage:deptProducts.find(p=>p.image)?.image || '',
        count: deptProducts.length,
        subcategoryCounts,
      };
    });
    res.json({
      totalCount: store.products.length,
      categories,
    });
  });

  // Products catalog with server-side filtering & sorting
  app.get('/api/products', (req, res) => {
    const store = catalogStore(res);
    const validOccasions = new Set(['all', 'Bridal', 'Festive', 'Reception', 'Sangeet', 'Evening']);
    const validSorts = new Set(['featured', 'price_asc', 'price_desc', 'newest']);

    const rawCategory = sanitizeText(req.query.category, 32);
    const category = (VALID_DEPARTMENT_IDS.has(rawCategory) ? rawCategory : 'all') as DepartmentId | 'all';

    const rawOccasion = sanitizeText(req.query.occasion, 32);
    const occasion = (validOccasions.has(rawOccasion) ? rawOccasion : 'all') as Occasion | 'all';

    const rawSort = sanitizeText(req.query.sort, 32);
    const sort = (validSorts.has(rawSort) ? rawSort : 'featured') as SortOption;

    const maxPriceNum = req.query.maxPrice ? Number(req.query.maxPrice) : null;
    const maxPrice = maxPriceNum && Number.isFinite(maxPriceNum) && maxPriceNum > 0 ? maxPriceNum : null;

    let results = filterAndSortProducts(store.products, {
      category,
      subcategory: sanitizeText(req.query.subcategory, 64),
      occasion,
      maxPrice,
      search: sanitizeText(req.query.search, 100),
      sort,
    });

    if (req.query.featured === 'true') {
      results = results.filter((p) => p.featured);
    }

    res.json({
      count: results.length,
      products: results,
    });
  });

  app.get('/api/products/:slug', (req, res) => {
    const store = catalogStore(res);
    const slug = sanitizeText(req.params.slug, 120);
    const product = store.products.find((p) => p.slug === slug || p.id === slug);
    if (!product) {
      res.status(404).json({ error: 'Piece not found in our collection.' });
      return;
    }
    res.json({ product });
  });

  // Downloadable PDF Store Management Guide
  app.get('/api/guide-pdf', (_req, res) => {
    if (!fs.existsSync(GUIDE_PDF_PATH)) {
      res.status(404).json({ error: 'Store management guide PDF not found.' });
      return;
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="KB-by-Sufiya-Store-Management-Guide.pdf"');
    fs.createReadStream(GUIDE_PDF_PATH).pipe(res);
  });

  // Shopping Bag API
  app.get('/api/bag', (req, res) => {
    const store = catalogStore(res);
    res.json(hydrateBag(store, getSessionId(req)));
  });

  app.post('/api/bag', guarded(async (req, res) => {
    const store = catalogStore(res);
    const sessionId = getSessionId(req);
    const productId = sanitizeText(req.body?.productId, 64);
    const size = sanitizeText(req.body?.size, 32) || 'M';
    const qtyRaw = Number(req.body?.quantity ?? 1);
    const quantity = Number.isFinite(qtyRaw) ? Math.min(10, Math.max(1, Math.floor(qtyRaw))) : 1;

    const product = store.products.find((p) => p.id === productId);
    if (!product) {
      res.status(404).json({ error: 'Selected piece is no longer available.' });
      return;
    }
    if (product.stockCount <= 0) {
      res.status(400).json({ error: 'This design is currently out of stock. You can send a custom request instead.' });
      return;
    }
    if (!product.sizes.includes(size)) {
      res.status(400).json({ error: 'Please select a valid size option.' });
      return;
    }

    let customMeasurements: CustomMeasurements | undefined;
    if (size === 'Custom' && req.body?.customMeasurements && typeof req.body.customMeasurements === 'object') {
      const m = req.body.customMeasurements as Record<string, unknown>;
      customMeasurements = {
        sizeRequired: sanitizeText(m.sizeRequired, 32),
        bust: sanitizeText(m.bust, 24),
        waist: sanitizeText(m.waist, 24),
        hip: sanitizeText(m.hip, 24),
        shoulder: sanitizeText(m.shoulder, 24),
        sleeve: sanitizeText(m.sleeve, 24),
        length: sanitizeText(m.length, 24),
        notes: sanitizeText(m.notes, 240),
      };
    }

    const lines = store.bags[sessionId] ?? [];
    const existingIndex =
      size === 'Custom'
        ? -1
        : lines.findIndex((line) => line.productId === productId && line.size === size);

    if (existingIndex >= 0) {
      lines[existingIndex].quantity = Math.min(10, lines[existingIndex].quantity + quantity);
    } else {
      lines.push({
        lineId: `ln-${crypto.randomBytes(6).toString('hex')}`,
        productId,
        size,
        quantity,
        customMeasurements,
      });
    }

    store.bags[sessionId] = lines;
    if(!await persistState(res,store))return;
    res.status(201).json(hydrateBag(store, sessionId));
  }));

  app.patch('/api/bag/:lineId', guarded(async (req, res) => {
    const store = catalogStore(res);
    const sessionId = getSessionId(req);
    const lineId = sanitizeText(req.params.lineId, 64);
    const qtyRaw = Number(req.body?.quantity);

    if (!Number.isFinite(qtyRaw)) {
      res.status(400).json({ error: 'Quantity must be a valid number.' });
      return;
    }

    const quantity = Math.floor(qtyRaw);
    const lines = store.bags[sessionId] ?? [];
    const index = lines.findIndex((line) => line.lineId === lineId);
    if (index === -1) {
      res.status(404).json({ error: 'Bag item not found.' });
      return;
    }

    if (quantity <= 0) {
      lines.splice(index, 1);
    } else {
      lines[index].quantity = Math.min(10, quantity);
    }

    store.bags[sessionId] = lines;
    if(!await persistState(res,store))return;
    res.json(hydrateBag(store, sessionId));
  }));

  app.delete('/api/bag/:lineId', guarded(async (req, res) => {
    const store = catalogStore(res);
    const sessionId = getSessionId(req);
    const lineId = sanitizeText(req.params.lineId, 64);
    const lines = store.bags[sessionId] ?? [];
    store.bags[sessionId] = lines.filter((line) => line.lineId !== lineId);
    if(!await persistState(res,store))return;
    res.json(hydrateBag(store, sessionId));
  }));

  // Wishlist API
  app.get('/api/wishlist', (req, res) => {
    const store = catalogStore(res);
    const sessionId = getSessionId(req);
    const ids = (store.wishlists[sessionId] ?? []).filter(id=>store.products.some(p=>p.id===id));
    res.json({ productIds: ids });
  });

  app.post('/api/wishlist/toggle', guarded(async (req, res) => {
    const store = catalogStore(res);
    const sessionId = getSessionId(req);
    const productId = sanitizeText(req.body?.productId, 64);
    if (!store.products.some((p) => p.id === productId)) {
      res.status(404).json({ error: 'Piece not found.' });
      return;
    }
    const existing = new Set(store.wishlists[sessionId] ?? []);
    if (existing.has(productId)) {
      existing.delete(productId);
    } else {
      existing.add(productId);
    }
    const updated = Array.from(existing);
    store.wishlists[sessionId] = updated;
    if(!await persistState(res,store))return;
    res.json({ productIds: updated });
  }));

  // Orders API (authoritative server-side price & total calculation)
  app.get('/api/orders', (req, res) => {
    const store = catalogStore(res);
    const sessionId = getAccountId(req);
    res.json({ orders: store.orders[sessionId] ?? [] });
  });

  app.post('/api/orders', guarded(async (req, res) => {
    const store = catalogStore(res);
    const sessionId = getAccountId(req);
    const bagId=getSessionId(req);
    const bag = hydrateBag(store, bagId);
    if (bag.items.length !== (store.bags[bagId] ?? []).length) {
      store.bags[bagId]=store.bags[bagId].filter(line=>store.products.some(p=>p.id===line.productId));
      if(!await persistState(res,store))return;
      res.status(409).json({error:'An item was removed from the catalog. Refresh and review your bag before ordering.'});
      return;
    }
    if (bag.items.length === 0) {
      res.status(400).json({ error: 'Your shopping bag is empty.' });
      return;
    }

    const requested = new Map<string,number>();
    for (const line of bag.items) {
      const quantity=(requested.get(line.productId)??0)+line.quantity;
      requested.set(line.productId,quantity);
      if (!line.product.sizes.includes(line.size) || quantity>line.product.stockCount) {
        res.status(409).json({error:'A size or quantity is no longer available. Please update your bag.'});
        return;
      }
    }
    const allowedPayments = new Set(['COD', 'Card on Delivery', 'Bank Transfer']);
    const rawPayment = sanitizeText(req.body?.paymentMethod, 32);
    const paymentMethod = (
      allowedPayments.has(rawPayment) ? rawPayment : 'COD'
    ) as 'COD' | 'Card on Delivery' | 'Bank Transfer';

    const customer = {
      fullName: sanitizeText(req.body?.fullName, 100),
      email: sanitizeText(req.body?.email, 120),
      phone: sanitizeText(req.body?.phone, 32),
      address: sanitizeText(req.body?.address, 260),
      city: sanitizeText(req.body?.city, 80),
      postalCode: sanitizeText(req.body?.postalCode, 20),
      paymentMethod,
      giftNote: sanitizeText(req.body?.giftNote, 240),
    };

    const validation = validateCheckoutForm(customer);
    if (!validation.valid) {
      res.status(400).json({ error: 'Please complete all required delivery details.', errors: validation.errors });
      return;
    }

    const hasCustom = bag.items.some((item) => item.size === 'Custom');
    const orderNumber = `KB-${crypto.randomUUID()}`;

    const order: OrderRecord = {
      currency: 'CAD',
      id: orderNumber,
      createdAt: new Date().toISOString(),
      status: hasCustom ? 'In Atelier Tailoring' : 'Confirmed',
      customer,
      items: bag.items.map((item) => ({
        productId: item.productId,
        name: item.product.name,
        department: item.product.department,
        size: item.size,
        quantity: item.quantity,
        unitPrice: item.product.price,
        image: item.product.image,
        motif: item.product.motif,
        customMeasurements: item.customMeasurements,
      })),
      subtotal: bag.subtotal,
      shippingFee: bag.shippingFee,
      total: bag.total,
    };

    const sessionOrders = store.orders[sessionId] ?? [];
    sessionOrders.unshift(order);
    store.orders[sessionId] = sessionOrders;
    store.bags[getSessionId(req)] = [];
    if(!await persistState(res,store,order))return;

    res.status(201).json({ order, bag: hydrateBag(store, getSessionId(req)) });
  }));

  // Bespoke & Custom Extended-Size Inquiries API
  app.patch('/api/admin/inquiries/:id/cancel',async(req,res,next)=>{
    try{
      const id=req.params.id;
      if(!await cancelDesign(id)){
        const store=requestStore(res);
        const legacy=Object.values(store.inquiries).flat().find(r=>r.id===id);
        if(!legacy || !['Received','Consultation Scheduled'].includes(legacy.status)){
          res.status(409).json({error:'This request is no longer available for cancellation. Refresh the dashboard.'});
          return;
        }
        legacy.status='Cancelled';
        legacy.cancelledAt=new Date().toISOString();
        if(!await persistState(res,store))return;
      }
      res.json({id,status:'Cancelled'});
    }catch(error){next(error)}
  });

  app.get('/api/inquiries', guarded(async (req,res)=>{
    const account=getAccountId(req);
    try{
      const inquiries=await listDesigns((process.env.VERCEL?[]:readStore().inquiries[account])??[],account);
      res.set('Cache-Control','private, no-store').json({inquiries});
    }catch{res.status(503).json({error:'Cannot load design requests.'})}
  }));

  const photoRoute=(admin:boolean):express.RequestHandler=>async (req,res)=>{
    res.set({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'});
    try{
      const photo=await designPhoto(String(req.params.id),admin?undefined:getAccountId(req));
      if(!photo){res.sendStatus(404);return}
      res.type('image/jpeg').send(photo);
    }catch{res.sendStatus(503)}
  };
  app.get('/api/inquiries/:id/photo',photoRoute(false));
  app.get('/api/admin/inquiries/:id/photo',photoRoute(true));

  app.post('/api/inquiries', guarded(async (req, res) => {
    const sessionId = getAccountId(req);
    const photo=decodeDesign(req.body?.designImage);
    if(req.body?.designImage!=null&&!photo){
      res.status(400).json({error:'Please select a valid design photo.'});return;
    }

    const rawMeasurements =
      req.body?.measurements && typeof req.body.measurements === 'object'
        ? (req.body.measurements as Record<string, unknown>)
        : null;

    const measurements = rawMeasurements ? readMeasurements(rawMeasurements) : undefined;

    const payload = {
      fullName: sanitizeText(req.body?.fullName, 100),
      email: sanitizeText(req.body?.email, 120),
      phone: sanitizeText(req.body?.phone, 32),
      garmentType: sanitizeText(req.body?.garmentType, 120),
      fabricPreference: sanitizeText(req.body?.fabricPreference, 80),
      preferredPalette: sanitizeText(req.body?.preferredPalette, 80),
      sizeRequired: sanitizeText(req.body?.sizeRequired, 40),
      measurements,
      notes: sanitizeText(req.body?.notes, 1000),
    };

    const validation = validateBespokeForm(payload);
    if(!measurements || validation.errors.measurements){
      res.status(400).json({error:validation.errors.measurements||'Check the measurements and use up to 80 characters for Plates and Zipper.'});return;
    }
    if (!validation.valid) {
      res.status(400).json({ error: 'Please complete the required bespoke inquiry fields.', errors: validation.errors });
      return;
    }

    const inquiry: BespokeInquiryRecord = {
      ...payload,
      id: `AT-${crypto.randomUUID()}`,
      createdAt: new Date().toISOString(),
      status: 'Received',
      hasPhoto: Boolean(photo),
    };
    try{await saveDesign(sessionId,inquiry,photo)}
    catch{res.status(503).json({error:'Your request could not be saved. Please try again.'});return}
    res.status(201).json({ inquiry });
  }));

  // Newsletter API
  app.post('/api/newsletter', guarded(async (req, res) => {
    const store = requestStore(res);
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (!store.newsletter.some((entry) => entry.email === email)) {
      store.newsletter.push({ email, subscribedAt: new Date().toISOString() });
      if(!await persistState(res,store))return;
    }
    res.status(201).json({ subscribed: true, message: 'Welcome to the KB by Sufiya private list.' });
  }));

  // Keep all API failures out of Vite's HTML fallback.
  app.use('/api', (_req,res)=>{ res.status(404).json({error:'API route not found.'}); });
  const apiError: express.ErrorRequestHandler = (err,_req,res,next)=>{
    if (res.headersSent) return next(err);
    if (err instanceof CatalogSetupError) {
      res.status(503).json({error:err.message});
      return;
    }
    const status=Number(err?.status);
    console.error('API error',err?.code ?? err?.name);
    res.status(Number.isInteger(status) && status>=400 && status<500 ? status : 500)
       .json({error:'Request failed. Please retry or contact the store.'});
  };
  app.use('/api',apiError);

  return app;
}
async function startServer(){
  const app=createApi();
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const {createServer:createViteServer}=await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/data/**','**/private/**','**/*.pdf']} },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '127.0.0.1', () => {
    console.log(`KB by Sufiya server running on http://localhost:${PORT}`);
  });
}

if(process.argv.includes('--migrate-catalog')){
  migrateCatalog(()=>readStore().products).catch(error=>{
    const reason=error.code==='ENOENT' ? 'Missing file: '+path.basename(error.path || '') :
      String(error.message).replace(/postgres(?:ql)?:\/\/\S+/gi,'[redacted]');
    console.error('Catalog migration failed',error.code??'',reason);
    process.exitCode=1;
  });
}else if(!process.env.VERCEL) startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
