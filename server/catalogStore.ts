import {createHash,randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, {type Express,type RequestHandler} from 'express';
import type {PoolClient} from 'pg';
import {pool} from './config/database.js';
import {STANDARD_SIZES,validateProductInput,type Product,type DepartmentId} from '../src/lib/catalog.js';

const categories:Record<DepartmentId,string>={
  lehengas:'bridal-lehengas','salwar-suits':'salwar-suits',
  'palazzo-sets':'palazzo-sets', anarkalis:'anarkali-gowns'
};
const mediaPrefix='/api/product-media/';
const failure=(status:number,message:string)=>Object.assign(new Error(message),{status});
export async function transaction<T>(work:(db:PoolClient)=>Promise<T>){
  const db=await pool.connect();
  try{
    await db.query('BEGIN');
    const result=await work(db);
    await db.query('COMMIT');
    return result;
  }catch(error){await db.query('ROLLBACK'); throw error}
  finally{db.release()}
}

async function savePhoto(db:PoolClient,bytes:Buffer){
  if(!Buffer.isBuffer(bytes)||bytes.length>10*1024*1024) throw failure(400,'Select a photo under 10 MB.');
  const ext=bytes.subarray(0,3).toString('hex')==='ffd8ff'?'jpg':
    bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':
    bytes.toString('latin1',0,4)==='RIFF'&&bytes.toString('latin1',8,12)==='WEBP'?'webp':null;
  if(!ext) throw failure(400,'Use a JPEG, PNG or WebP image.');
  const filename=createHash('sha256').update(bytes).digest('hex')+'.'+ext;
  await db.query('INSERT INTO shop.catalog_media(filename,bytes) VALUES ($1,$2) ON CONFLICT DO NOTHING',[filename,bytes]);
  return mediaPrefix+filename;
}

async function importPhoto(db:PoolClient,url?:string){
  if(!url||url.startsWith('https://')) return url;
  const dir=url.startsWith('/src/assets/images/')?'src/assets/images':
    url.startsWith(mediaPrefix)?'data/uploads':url.startsWith('/assets/')?'public/assets':'';
  if(!dir) throw Error('Unsupported local catalog image path');
  const root=fs.realpathSync(dir);
  const file=fs.realpathSync(dir==='public/assets'?path.join('public',url):path.join(root,path.basename(url)));
  if(!file.startsWith(root+path.sep)||fs.statSync(file).size>10485760) throw Error('Invalid catalog photo');
  return savePhoto(db,fs.readFileSync(file));
}

const selectProducts=`
 SELECT p.id,p.slug,p.name,p.description,p.details,p.price_minor,
  (SELECT array_agg(size) FROM shop.product_variants WHERE product_id=p.id AND enabled) AS sizes,
  (SELECT storage_path FROM shop.product_images WHERE product_id=p.id ORDER BY sort_order,id LIMIT 1) AS image
 FROM shop.products p WHERE NOT p.archived AND p.currency='CAD'`;
function decode(row:any):Product{
  const sizes=STANDARD_SIZES.filter(size=>row.sizes?.includes(size));
  return {...row.details,id:row.id,slug:row.slug,name:row.name,description:row.description,
    price:Number(row.price_minor)/100,sizes,image:row.image??undefined,allowCustomMeasurements:sizes.includes('Custom')};
}
async function persist(db:PoolClient,p:Product,create:boolean){
  const {id,slug,name,description,price,sizes,image,...details}=p;
  const values=[id,slug,name,description,Math.round(price*100),categories[p.department],details];
  if(create){
    await db.query(`INSERT INTO shop.products(id,slug,name,description,price_minor,category_id,details,currency)
      VALUES ($1,$2,$3,$4,$5,$6,$7,'CAD')`,values);
  }else{
    await db.query(`UPDATE shop.products SET slug=$2,name=$3,description=$4,price_minor=$5,
      category_id=$6,details=$7 WHERE id=$1 AND NOT archived`,values);
  }
  // Stock is a single shared garment count. Each enabled size can draw from that pool.
  await db.query(`INSERT INTO shop.product_variants(product_id,size,enabled,stock_quantity)
    SELECT $1,v,v=ANY($3::text[]),CASE WHEN v=ANY($3::text[]) THEN $4::integer ELSE 0 END
    FROM unnest($2::text[]) AS options(v)
    ON CONFLICT(product_id,size) DO UPDATE SET enabled=excluded.enabled,stock_quantity=excluded.stock_quantity`,
    [id,STANDARD_SIZES,sizes,p.stockCount]);
  await db.query('DELETE FROM shop.product_images WHERE product_id=$1 AND sort_order=0',[id]);
  if(image){
    if(image.startsWith(mediaPrefix)){
      const found=await db.query('SELECT 1 FROM shop.catalog_media WHERE filename=$1',[image.slice(mediaPrefix.length)]);
      if(!found.rowCount) throw failure(400,'Photo missing. Please upload it again.');
    }else if(!image.startsWith('https://')) throw failure(400,'Upload a photo or provide an HTTPS URL.');
    await db.query('INSERT INTO shop.product_images(product_id,storage_path) VALUES ($1,$2)',[id,image]);
  }
}

async function initialize(source:()=>Product[]){
  await transaction(async db=>{
    await db.query("SELECT pg_advisory_xact_lock(hashtext('kb.catalog.v1'))");
    await db.query(`CREATE TABLE IF NOT EXISTS shop.catalog_media(
      filename text PRIMARY KEY, bytes bytea NOT NULL CHECK(octet_length(bytes)<=10485760));
      CREATE TABLE IF NOT EXISTS shop.catalog_imports(version text PRIMARY KEY,created_at timestamptz DEFAULT now());
      ALTER TABLE shop.catalog_media ENABLE ROW LEVEL SECURITY;
      ALTER TABLE shop.catalog_imports ENABLE ROW LEVEL SECURITY;
      REVOKE ALL ON shop.catalog_media,shop.catalog_imports FROM PUBLIC,anon,authenticated;`);
    if((await db.query("SELECT 1 FROM shop.catalog_imports WHERE version='v1'")).rowCount)return;
    const existing=await db.query('SELECT id,slug FROM shop.products');
    for(const product of source()){
      if(existing.rows.some(r=>r.id===product.id || r.slug===product.slug))continue;
      const image=await importPhoto(db,product.image);
      await persist(db,{...product,image},true);
    }
    await db.query("INSERT INTO shop.catalog_imports(version) VALUES ('v1')");
  });
}

function productFrom(body:any,old?:Product):Product{
  const input={...old,...body};
  const text=(key:string,max:number)=>typeof input[key]==='string'?input[key].trim().slice(0,max):'';
  const requested=input.sizes===undefined?STANDARD_SIZES:input.sizes;
  if(!Array.isArray(requested)||!requested.length||requested.some(size=>!STANDARD_SIZES.includes(size)))
    throw failure(400,'Select at least one available size.');
  const sizes=STANDARD_SIZES.filter(size=>requested.includes(size));
  if(!Number.isSafeInteger(input.stockCount)||input.stockCount<0||input.stockCount>2147483647)
    throw failure(400,'Enter a whole stock count of zero or more.');
  if(!Number.isFinite(input.price)||input.price<0.01||input.price>10000000)
    throw failure(400,'Enter a valid CAD price.');
  const id=old?.id??'kb-'+randomUUID();
  const name=text('name',100);
  const department=input.department;
  const p:Product={
    id,name,slug:old?.slug??(name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+id),
    department,subcategory:text('subcategory',60),occasion:input.occasion,
    price:Math.round(input.price*100)/100,stockCount:input.stockCount,
    compareAtPrice:Number.isFinite(input.compareAtPrice)&&input.compareAtPrice>input.price?input.compareAtPrice:undefined,
    fabric:text('fabric',100),description:text('description',600),colorName:text('colorName',60),
    colorHex:/^#[0-9a-f]{6}$/i.test(input.colorHex)?input.colorHex:'#C96F3B',
    craftsmanship:text('craftsmanship',240),deliveryEstimate:text('deliveryEstimate',100),
    featured:!!input.featured,isNew:!!input.isNew,tag:old?.tag,imagePosition:old?.imagePosition,
    motif:department==='lehengas'?'lehenga':department==='anarkalis'?'anarkali':'salwar',
    sizes,allowCustomMeasurements:sizes.includes('Custom'),image:text('image',2048)||undefined
  };
  const check=validateProductInput(p);
  if(!check.valid)throw failure(400,Object.values(check.errors).join(' '));
  return p;
}

export async function migrateCatalog(source:()=>Product[]){
  try{
    const info=await pool.query("SELECT to_regclass('shop.products') AS products");
    if(!info.rows[0].products) throw Error('Missing shop.products. Check DATABASE_URL and the original shop schema.');
    await initialize(source);
    const result=await pool.query(`SELECT
      (SELECT count(*) FROM shop.products WHERE NOT archived AND currency='CAD') AS active_products,
      (SELECT count(*) FROM shop.catalog_media) AS stored_photos,
      (SELECT count(*) FROM shop.catalog_imports WHERE version='v1') AS import_complete`);
    console.table(result.rows);
  }finally{await pool.end()}
}

export function installCatalog(app:Express,source:()=>Product[]){
  let ready:Promise<void>|undefined;
  const handle=(handler:RequestHandler):RequestHandler=>(req,res,next)=>{
    ready??=initialize(source).catch(error=>{ready=undefined;throw error});
    ready.then(()=>handler(req,res,next)).catch(error=>{
      if(error.status===400||error.status===404) return res.status(error.status).json({error:error.message});
      console.error('Catalog operation failed:',error.code??error.name,error.path??'');
      res.status(503).json({error:'Catalog unavailable. Check the shop schema, database permissions and original photos.'});
    });
  };
  // All mutation paths are protected by installAccess before this router.
  app.post('/api/products/upload-image',express.raw({type:['image/jpeg','image/png','image/webp','application/octet-stream'],limit:'10mb'}),
    handle(async(req,res)=>{
      const imageUrl=await transaction(db=>savePhoto(db,req.body));
      res.status(201).json({imageUrl,filename:imageUrl.slice(mediaPrefix.length)});
    }));
  app.get('/api/product-media/:filename',handle(async(req,res)=>{
    const result=await pool.query('SELECT bytes FROM shop.catalog_media WHERE filename=$1',[req.params.filename]);
    if(!result.rowCount) throw failure(404,'Image not found.');
    res.set({'X-Content-Type-Options':'nosniff','Cache-Control':'public,max-age=31536000,immutable'});
    res.type(path.extname(String(req.params.filename))).send(result.rows[0].bytes);
  }));
  app.post('/api/products',handle(async(req,res)=>{
    const product=productFrom(req.body);
    await transaction(db=>persist(db,product,true));
    res.status(201).json({product});
  }));
  app.put('/api/products/:id',handle(async(req,res)=>{
    const product=await transaction(async db=>{
      const r=await db.query(selectProducts+' AND p.id=$1 FOR UPDATE OF p',[req.params.id]);
      if(!r.rowCount)throw failure(404,'Product not found.');
      const next=productFrom(req.body,decode(r.rows[0]));
      await persist(db,next,false);
      return next;
    });
    res.json({product});
  }));
  app.delete('/api/products/:id',handle(async(req,res)=>{
    const id=req.params.id;
    await transaction(async db=>{
      const r=await db.query("UPDATE shop.products SET archived=true WHERE id=$1 AND currency='CAD' AND NOT archived",[id]);
      if(!r.rowCount)throw failure(404,'Product not found.');
      await db.query('UPDATE shop.product_variants SET enabled=false,stock_quantity=0 WHERE product_id=$1',[id]);
    });
    res.json({deleted:true,id});
  }));
  app.use(['/api/products','/api/categories','/api/bag','/api/orders','/api/wishlist','/api/admin/dashboard','/api/hero-media'],
    handle(async(_req,res,next)=>{
      const result=await pool.query(selectProducts+' ORDER BY p.id');
      res.locals.catalog=result.rows.map(decode);
      res.set('Cache-Control','no-store');
      next();
    }));
}
