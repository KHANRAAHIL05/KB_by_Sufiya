import 'dotenv/config';
import {clerkMiddleware,getAuth} from '@clerk/express';
import {installAccess} from './server/access';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import {
  calculateBagTotals,
  filterAndSortProducts,
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SIZES,
  validateBespokeForm,
  validateCheckoutForm,
  validateHeroVideoUrl,
  validateProductImageUrl,
  validateProductInput,
  type BagItem,
  type BespokeInquiryRecord,
  type CustomMeasurements,
  type DepartmentId,
  type HeroMediaConfig,
  type Occasion,
  type OrderRecord,
  type Product,
  type SortOption,
} from './src/lib/catalog';
import { DEPARTMENTS, SEED_PRODUCTS } from './src/lib/seedData';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const STORE_PATH = path.resolve(DATA_DIR, 'store-cad.json');
const GUIDE_PDF_PATH = path.resolve(process.cwd(), 'private', 'guides', 'KB-by-Sufiya-Store-Management-Guide.pdf');
const MAX_VIDEO_BYTES = 45 * 1024 * 1024; // 45 MB limit
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB limit

const DEFAULT_VIDEO_URL =
  '/assets/aistudio/Wedding_outfit_of_the_day__trending__trendingreels____fyp__reelkarofeelkaro__suit_349267bb.mp4';

const DEFAULT_HERO_MEDIA: HeroMediaConfig = {
  mode: 'video',
  videoUrl: DEFAULT_VIDEO_URL,
  videoLabel: 'Wedding Suit Campaign Reel',
  posterUrl: '/src/assets/images/hero_emerald_lehenga_1798066850860.jpg',
  mobilePosterUrl: '/src/assets/images/dept_bridal_lehenga_1798066851320.jpg',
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

interface PersistedStore {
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
    const hasLegacyProducts =
      !Array.isArray(parsed.products) ||
      parsed.products.length === 0 ||
      parsed.products.some((p) => !VALID_DEPARTMENT_IDS.has(p.department)) ||
      parsed.products.some((p) => !p.sizes?.includes('XXXL'));

    const store: PersistedStore = {
      catalogCurrency:'CAD',
      products: hasLegacyProducts ? SEED_PRODUCTS : (parsed.products as Product[]),
      bags: parsed.bags && typeof parsed.bags === 'object' ? parsed.bags : {},
      wishlists: parsed.wishlists && typeof parsed.wishlists === 'object' ? parsed.wishlists : {},
      orders: parsed.orders && typeof parsed.orders === 'object' ? parsed.orders : {},
      inquiries: parsed.inquiries && typeof parsed.inquiries === 'object' ? parsed.inquiries : {},
      newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
      heroMedia: migratedHero,
    };

    if (hasLegacyProducts || migratedHero !== existingHero) {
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

function getAccountId(req: express.Request) {
  return 'account:' + getAuth(req).userId;
}
function getSessionId(req: express.Request): string {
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

async function startServer() {
  const app = express();
  app.use(clerkMiddleware({authorizedParties:[process.env.FRONTEND_URL || 'http://localhost:3000']}));
  installAccess(app);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  
  // Owner routes inherit installAccess(app)'s requireAdmin guard.
  app.use(['/api/orders','/api/admin'], (_req,res,next)=>{
    res.set('Cache-Control','private, no-store');
    next();
  });

  app.delete('/api/admin/orders/:id', (req,res)=>{
    const store=readStore();
    const matches=Object.values(store.orders).flat().filter(o=>o.id===req.params.id);
    if(!matches.length) return res.status(404).json({error:'Order not found.'});
    const order=matches[0];
    if(matches.length!==1 || order.status!=='Cancelled' || order.archivedAt)
      return res.status(409).json({error:'Only a unique cancelled order can be deleted.'});
    order.archivedAt=new Date().toISOString();
    order.archivedBy=getAuth(req).userId ?? undefined;
    writeStore(store);
    res.json({success:true});
  });

  app.get('/api/admin/dashboard', (_req,res)=>{
    const store=readStore();
    const orders = Object.values(store.orders).flat().filter(order=>!order.archivedAt).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
    const totalOrderValue = orders.reduce((cents,order)=>
      order.currency==='CAD' && order.status!=='Cancelled'
        ? cents+Math.round(order.total*100) : cents,0)/100;
    res.json({orders, statistics:{
      totalOrders:orders.length,totalOrderValue,
      pendingOrders:orders.filter(order=>order.status !== 'Dispatched' && order.status !== 'Cancelled').length,
      totalProducts:store.products.length,
      outOfStock:store.products.filter(p=>p.stockCount===0).length,
      totalInquiries:Object.values(store.inquiries).flat().length
    }});
  });
  app.patch('/api/admin/orders/:id/status',(req,res)=>{
    const store=readStore();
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
    writeStore(store);
    res.json({order});
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', store: 'KB by Sufiya' });
  });

  // Hero Media Config API
  app.get('/api/hero-media', (_req, res) => {
    const store = readStore();
    res.json({ heroMedia: store.heroMedia });
  });

  app.put('/api/hero-media', (req, res) => {
    const store = readStore();
    const current = store.heroMedia;
    const rawMode = sanitizeText(req.body?.mode, 16);
    const mode: 'image' | 'video' =
      rawMode === 'video' ? 'video' : rawMode === 'image' ? 'image' : current.mode;

    const rawUrl = typeof req.body?.videoUrl === 'string' ? req.body.videoUrl : current.videoUrl;
    const urlCheck = validateHeroVideoUrl(rawUrl);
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
    writeStore(store);
    res.json({ heroMedia: updated });
  });

  app.post(
    '/api/hero-media/upload',
    express.raw({
      type: ['video/mp4', 'video/webm', 'video/quicktime', 'application/octet-stream'],
      limit: MAX_VIDEO_BYTES,
    }),
    (req, res) => {
      const contentType = String(req.header('content-type') || '');
      const rawName = sanitizeText(req.header('x-file-name'), 120);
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

      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }

      const filename = `hero-${crypto.randomBytes(8).toString('hex')}${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, filename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      fs.writeFileSync(targetPath, req.body);

      const store = readStore();
      const updated: HeroMediaConfig = {
        ...store.heroMedia,
        mode: 'video',
        videoUrl: `/api/media/${filename}`,
        videoLabel: rawName || filename,
        updatedAt: new Date().toISOString(),
      };
      store.heroMedia = updated;
      writeStore(store);

      res.status(201).json({ heroMedia: updated });
    },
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
    const store = readStore();
    const categories = DEPARTMENTS.map((dept) => {
      const deptProducts = store.products.filter((p) => p.department === dept.id);
      const subcategoryCounts = dept.subcategories.map((sub) => ({
        name: sub,
        count: deptProducts.filter((p) => p.subcategory === sub).length,
      }));
      return {
        ...dept,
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
    const store = readStore();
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
    const store = readStore();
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

  // Product Image Upload & Serving
  app.post(
    '/api/products/upload-image',
    express.raw({
      type: ['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream'],
      limit: MAX_IMAGE_BYTES,
    }),
    (req, res) => {
      const contentType = String(req.header('content-type') || '').toLowerCase();
      const rawName = sanitizeText(req.header('x-file-name'), 120);
      const extFromName = path.extname(rawName).toLowerCase();
      let ext: '.jpg' | '.png' | '.webp' | null = null;
      if (contentType.includes('png') || extFromName === '.png') ext = '.png';
      else if (contentType.includes('webp') || extFromName === '.webp') ext = '.webp';
      else if (contentType.includes('jpeg') || contentType.includes('jpg') || extFromName === '.jpg' || extFromName === '.jpeg') ext = '.jpg';

      if (!ext) {
        res.status(400).json({ error: 'Only JPG, PNG, and WebP images are supported.' });
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Uploaded image file is empty.' });
        return;
      }
      if (req.body.length > MAX_IMAGE_BYTES) {
        res.status(413).json({ error: 'Image must be under 10 MB.' });
        return;
      }
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      const filename = `prod-${crypto.randomBytes(8).toString('hex')}${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, filename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }
      fs.writeFileSync(targetPath, req.body);
      res.status(201).json({ imageUrl: `/api/product-media/${filename}`, filename });
    },
  );

  app.get('/api/product-media/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(filename)) {
      res.status(400).json({ error: 'Invalid image identifier.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Image file not found.' });
      return;
    }
    const ext = path.extname(filename).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    fs.createReadStream(resolved).pipe(res);
  });

  // Product Management CRUD (Add / Edit / Out of Stock / Delete)
  app.post('/api/products', (req, res) => {
    const store = readStore();
    const department = sanitizeText(req.body?.department, 32) as DepartmentId;
    const rawImg = sanitizeText(req.body?.image, 300);
    const imgCheck = validateProductImageUrl(rawImg);
    if (!imgCheck.valid) {
      res.status(400).json({ error: imgCheck.error ?? 'Invalid image URL.' });
      return;
    }
    const input = {
      name: sanitizeText(req.body?.name, 100),
      department,
      subcategory: sanitizeText(req.body?.subcategory, 60),
      occasion: sanitizeText(req.body?.occasion, 32) as Occasion,
      price: Number(req.body?.price),
      compareAtPrice: req.body?.compareAtPrice ? Number(req.body.compareAtPrice) : undefined,
      image: imgCheck.normalized || undefined,
      colorName: sanitizeText(req.body?.colorName, 60) || 'Signature Tone',
      colorHex: /^#[0-9a-fA-F]{6}$/.test(String(req.body?.colorHex ?? '')) ? String(req.body.colorHex) : '#C96F3B',
      fabric: sanitizeText(req.body?.fabric, 80),
      craftsmanship: sanitizeText(req.body?.craftsmanship, 240) || 'Hand-finished by KB by Sufiya artisans.',
      description: sanitizeText(req.body?.description, 600),
      deliveryEstimate: sanitizeText(req.body?.deliveryEstimate, 80) || 'Ships in 5–7 business days',
      stockCount: Math.max(0, Math.floor(Number(req.body?.stockCount ?? 0))),
      featured: Boolean(req.body?.featured),
      isNew: req.body?.isNew !== false,
    };

    const validation = validateProductInput(input);
    if (!validation.valid) {
      res.status(400).json({ error: 'Please complete all required product fields.', errors: validation.errors });
      return;
    }

    const motif: Product['motif'] =
      input.department === 'lehengas' ? 'lehenga' : input.department === 'anarkalis' ? 'anarkali' : 'salwar';
    const baseSlug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    const id = `kb-p-${crypto.randomBytes(4).toString('hex')}`;

    const product: Product = {
      id,
      slug: `${baseSlug || id}-${id.slice(-4)}`,
      name: input.name,
      department: input.department,
      subcategory: input.subcategory,
      occasion: input.occasion,
      price: (Math.round(input.price*100)/100),
      compareAtPrice: input.compareAtPrice && input.compareAtPrice > input.price ? (Math.round(input.compareAtPrice*100)/100) : undefined,
      image: input.image,
      motif,
      colorName: input.colorName,
      colorHex: input.colorHex,
      fabric: input.fabric,
      craftsmanship: input.craftsmanship,
      description: input.description,
      deliveryEstimate: input.deliveryEstimate,
      sizes: [...STANDARD_SIZES],
      allowCustomMeasurements: true,
      featured: Boolean(input.featured),
      isNew: Boolean(input.isNew),
      stockCount: input.stockCount,
    };

    store.products.unshift(product);
    writeStore(store);
    res.status(201).json({ product });
  });

  app.put('/api/products/:id', (req, res) => {
    const store = readStore();
    const id = sanitizeText(req.params.id, 64);
    const idx = store.products.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const existing = store.products[idx];
    let nextImage = existing.image;
    if (typeof req.body?.image === 'string') {
      const imgCheck = validateProductImageUrl(req.body.image);
      if (!imgCheck.valid) {
        res.status(400).json({ error: imgCheck.error ?? 'Invalid image URL.' });
        return;
      }
      nextImage = imgCheck.normalized || undefined;
    }

    const nextDept = (
      typeof req.body?.department === 'string' && VALID_DEPARTMENT_IDS.has(req.body.department)
        ? req.body.department
        : existing.department
    ) as DepartmentId;

    const updated: Product = {
      ...existing,
      name: typeof req.body?.name === 'string' && req.body.name.trim() ? sanitizeText(req.body.name, 100) : existing.name,
      department: nextDept,
      subcategory:
        typeof req.body?.subcategory === 'string' && req.body.subcategory.trim()
          ? sanitizeText(req.body.subcategory, 60)
          : existing.subcategory,
      occasion:
        typeof req.body?.occasion === 'string' &&
        ['Bridal', 'Festive', 'Reception', 'Sangeet', 'Evening'].includes(req.body.occasion)
          ? (req.body.occasion as Occasion)
          : existing.occasion,
      price:
        typeof req.body?.price === 'number' && Number.isFinite(req.body.price) && req.body.price > 0
          ? (Math.round(req.body.price*100)/100)
          : existing.price,
      image: nextImage,
      colorName:
        typeof req.body?.colorName === 'string' && req.body.colorName.trim()
          ? sanitizeText(req.body.colorName, 60)
          : existing.colorName,
      fabric:
        typeof req.body?.fabric === 'string' && req.body.fabric.trim()
          ? sanitizeText(req.body.fabric, 80)
          : existing.fabric,
      description:
        typeof req.body?.description === 'string' && req.body.description.trim()
          ? sanitizeText(req.body.description, 600)
          : existing.description,
      stockCount:
        req.body?.stockCount !== undefined && Number.isFinite(Number(req.body.stockCount))
          ? Math.max(0, Math.floor(Number(req.body.stockCount)))
          : existing.stockCount,
    };

    store.products[idx] = updated;
    writeStore(store);
    res.json({ product: updated });
  });

  app.delete('/api/products/:id', (req, res) => {
    const store = readStore();
    const id = sanitizeText(req.params.id, 64);
    const exists = store.products.some((p) => p.id === id);
    if (!exists) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    store.products = store.products.filter((p) => p.id !== id);
    for (const sid of Object.keys(store.bags)) {
      store.bags[sid] = store.bags[sid].filter((line) => line.productId !== id);
    }
    for (const sid of Object.keys(store.wishlists)) {
      store.wishlists[sid] = store.wishlists[sid].filter((pid) => pid !== id);
    }
    writeStore(store);
    res.json({ deleted: true, id });
  });

  // Shopping Bag API
  app.get('/api/bag', (req, res) => {
    const store = readStore();
    res.json(hydrateBag(store, getSessionId(req)));
  });

  app.post('/api/bag', (req, res) => {
    const store = readStore();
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
    writeStore(store);
    res.status(201).json(hydrateBag(store, sessionId));
  });

  app.patch('/api/bag/:lineId', (req, res) => {
    const store = readStore();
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
    writeStore(store);
    res.json(hydrateBag(store, sessionId));
  });

  app.delete('/api/bag/:lineId', (req, res) => {
    const store = readStore();
    const sessionId = getSessionId(req);
    const lineId = sanitizeText(req.params.lineId, 64);
    const lines = store.bags[sessionId] ?? [];
    store.bags[sessionId] = lines.filter((line) => line.lineId !== lineId);
    writeStore(store);
    res.json(hydrateBag(store, sessionId));
  });

  // Wishlist API
  app.get('/api/wishlist', (req, res) => {
    const store = readStore();
    const sessionId = getSessionId(req);
    const ids = store.wishlists[sessionId] ?? [];
    res.json({ productIds: ids });
  });

  app.post('/api/wishlist/toggle', (req, res) => {
    const store = readStore();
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
    writeStore(store);
    res.json({ productIds: updated });
  });

  // Orders API (authoritative server-side price & total calculation)
  app.get('/api/orders', (req, res) => {
    const store = readStore();
    const sessionId = getAccountId(req);
    res.json({ orders: store.orders[sessionId] ?? [] });
  });

  app.post('/api/orders', (req, res) => {
    const store = readStore();
    const sessionId = getAccountId(req);
    const bag = hydrateBag(store, getSessionId(req));

    if (bag.items.length === 0) {
      res.status(400).json({ error: 'Your shopping bag is empty.' });
      return;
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
    writeStore(store);

    res.status(201).json({ order, bag: hydrateBag(store, getSessionId(req)) });
  });

  // Bespoke & Custom Extended-Size Inquiries API
  app.get('/api/inquiries', (req, res) => {
    const store = readStore();
    const sessionId = getAccountId(req);
    res.json({ inquiries: store.inquiries[sessionId] ?? [] });
  });

  app.post('/api/inquiries', (req, res) => {
    const store = readStore();
    const sessionId = getAccountId(req);

    const rawMeasurements =
      req.body?.measurements && typeof req.body.measurements === 'object'
        ? (req.body.measurements as Record<string, unknown>)
        : null;

    const measurements: CustomMeasurements | undefined = rawMeasurements
      ? {
          sizeRequired: sanitizeText(rawMeasurements.sizeRequired, 32),
          bust: sanitizeText(rawMeasurements.bust, 24),
          waist: sanitizeText(rawMeasurements.waist, 24),
          hip: sanitizeText(rawMeasurements.hip, 24),
          shoulder: sanitizeText(rawMeasurements.shoulder, 24),
          sleeve: sanitizeText(rawMeasurements.sleeve, 24),
          length: sanitizeText(rawMeasurements.length, 24),
          notes: sanitizeText(rawMeasurements.notes, 240),
        }
      : undefined;

    const payload = {
      fullName: sanitizeText(req.body?.fullName, 100),
      email: sanitizeText(req.body?.email, 120),
      phone: sanitizeText(req.body?.phone, 32),
      garmentType: sanitizeText(req.body?.garmentType, 120),
      fabricPreference: sanitizeText(req.body?.fabricPreference, 80) || 'Silk Velvet',
      preferredPalette: sanitizeText(req.body?.preferredPalette, 80) || 'Ivory Silk & Antique Bronze',
      eventDate: sanitizeText(req.body?.eventDate, 32),
      budgetRange: sanitizeText(req.body?.budgetRange, 64) || 'Made-to-Measure Quote',
      sizeRequired: sanitizeText(req.body?.sizeRequired, 40),
      measurements,
      notes: sanitizeText(req.body?.notes, 1000),
    };

    const validation = validateBespokeForm(payload);
    if (!validation.valid) {
      res.status(400).json({ error: 'Please complete the required bespoke inquiry fields.', errors: validation.errors });
      return;
    }

    const inquiry: BespokeInquiryRecord = {
      ...payload,
      id: `AT-${crypto.randomUUID()}`,
      createdAt: new Date().toISOString(),
      status: 'Consultation Scheduled',
    };

    const list = store.inquiries[sessionId] ?? [];
    list.unshift(inquiry);
    store.inquiries[sessionId] = list.slice(0, 25);
    writeStore(store);

    res.status(201).json({ inquiry });
  });

  // Newsletter API
  app.post('/api/newsletter', (req, res) => {
    const store = readStore();
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (!store.newsletter.some((entry) => entry.email === email)) {
      store.newsletter.push({ email, subscribedAt: new Date().toISOString() });
      writeStore(store);
    }
    res.status(201).json({ subscribed: true, message: 'Welcome to the KB by Sufiya private list.' });
  });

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
       .json({error:'Request failed. Check the Express terminal and store data files.'});
  };
  app.use('/api',apiError);

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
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

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
