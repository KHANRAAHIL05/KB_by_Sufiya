// Run with node --import tsx smoke.mjs after installing @electric-sql/pglite without saving.
import {PGlite} from '@electric-sql/pglite'
process.env.DATABASE_URL='postgresql://localhost/unused'
process.env.CLERK_TELEMETRY_DISABLED='1'
const {pool}=await import('./server/config/database.ts')
const {migrate,load,mergeGuest}=await import('./server/cloudStore.ts')

import assert from 'node:assert/strict'
const db=new PGlite()
await db.exec('create role anon;create role authenticated;create schema shop;create table shop.products(id text primary key,details jsonb,price_minor bigint,archived boolean default false,currency text default \'CAD\');create table shop.product_variants(product_id text,size text,enabled boolean,stock_quantity int);')
await db.exec(`insert into shop.products(id,details,price_minor) values ('p','{"stockCount":1}',2500);insert into shop.product_variants values('p','M',true,1)`)
pool.query=async (q,p)=>{if(!p&&q.includes(';'))return db.exec(q);const r=await db.query(q,p);return {...r,rowCount:r.affectedRows||r.rows.length}}
pool.connect=async()=>({query:pool.query,release(){}})
await migrate();await migrate()
function state(){return {bags:{},wishlists:{},orders:{}}}
const a=state(),b=state(),acct='account:user',guest='guest:1'
let save=await load(a,guest,false)
a.bags[guest]=[{productId:'p',quantity:1,size:'M'}]
a.wishlists[guest]=['p']
await save()
await mergeGuest(guest,acct);await mergeGuest(guest,acct)
save=await load(b,acct,false)
assert.equal(b.bags[acct].length,1);assert.deepEqual(b.wishlists[acct],['p'])
const order={id:'kb',status:'Confirmed',items:[{productId:'p',size:'M',quantity:1,unitPrice:25}]}
b.bags[acct]=[]
await save(order)
const other=state()
const second=await load(other,'account:other',true)
assert.deepEqual(other.orders,{})
await assert.rejects(second({...order,id:'two'}),{status:409})
const admin=state(),cancel=await load(admin,'admin',true)
assert.equal(admin.orders[acct].length,1)
await cancel({...order,status:'Cancelled'})
await assert.rejects(cancel({...order,status:'Cancelled'}),{status:409})
assert.equal((await db.query('select stock_quantity from shop.product_variants')).rows[0].stock_quantity,1)
console.log('PASS migration twice, cart merge twice, wishlist, order, isolation, oversell rollback, cancellation, stale update and stock')
process.env.VERCEL='1'
process.env.NODE_ENV='production'
process.env.VERCEL_PROJECT_PRODUCTION_URL='kb-by-sufiya.vercel.app'
process.env.CLERK_SECRET_KEY='sk_test_dummy'
process.env.VITE_CLERK_PUBLISHABLE_KEY='pk_test_'+Buffer.from('test-store-12.clerk.accounts.dev$').toString('base64')
await db.exec(`alter table shop.products add column slug text, add column name text,add column description text;
update shop.products set name='Sample',slug='sample',details='{"stockCount":1,"department":"lehengas"}';
create table shop.product_images(product_id text,storage_path text,id int,sort_order int);
create table shop.catalog_imports(version text primary key);insert into shop.catalog_imports values ('v1')`)
const {default:handler}=await import('./api/handler.ts')
const {createServer}=await import('node:http')
const server=createServer(handler)
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const base='http://127.0.0.1:'+server.address().port+'/api/'
const headers={'x-client-session':crypto.randomUUID(),'Content-Type':'application/json'}
const call=async(path,status,body,h=headers)=>{
 const r=await fetch(base+path,{headers:h,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined})
 const data=await r.json()
 assert.equal(r.status,status,path+' '+JSON.stringify(data).slice(0,140))
 return data
}
try{
 await call('health',200)
 await call('auth/status',200)
 await call('admin/dashboard',401)
 await call('orders',401)
 await call('hero-media',200)
 await call('products',200)
 await call('bag',200)
 await call('bag',201,{productId:'p',size:'M',quantity:1})
 assert.equal((await call('bag',200)).itemCount,1)
 assert.equal((await call('bag',200,undefined,{'x-client-session':crypto.randomUUID()})).itemCount,0)
 console.log('PASS cloud HTTP checks')
}finally{server.close()}
await db.close()
