import {pool} from './config/database.js';
import {transaction} from './catalogStore.js';
import type {OrderRecord} from '../src/lib/catalog.js';
import type {PersistedStore} from '../server.js';

export const schema = `
 CREATE TABLE IF NOT EXISTS shop.hero_clips (
   filename text PRIMARY KEY, bytes bytea NOT NULL CHECK(octet_length(bytes) BETWEEN 1 AND 4194304)
 );
 ALTER TABLE shop.hero_clips ENABLE ROW LEVEL SECURITY;
 REVOKE ALL ON shop.hero_clips FROM PUBLIC,anon,authenticated;
 CREATE TABLE IF NOT EXISTS shop.store_state (
   scope text PRIMARY KEY, revision bigint NOT NULL DEFAULT 1,
   data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
 );
 CREATE TABLE IF NOT EXISTS shop.store_orders (
   id text PRIMARY KEY, account text NOT NULL, revision bigint NOT NULL DEFAULT 1,
   snapshot jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
 );
 CREATE INDEX IF NOT EXISTS store_orders_account ON shop.store_orders(account);
 ALTER TABLE shop.store_state ENABLE ROW LEVEL SECURITY;
 ALTER TABLE shop.store_orders ENABLE ROW LEVEL SECURITY;
 REVOKE ALL ON shop.store_state,shop.store_orders FROM PUBLIC,anon,authenticated;
`;
export async function migrate(){
 await transaction(async db=>{
   await db.query(schema);
   await db.query('SELECT scope,revision,data FROM shop.store_state LIMIT 0');
   await db.query('SELECT id,account,revision,snapshot FROM shop.store_orders LIMIT 0');
 });
}

const conflict=()=>Object.assign(Error('Refresh and try again.'),{status:409});
type State=PersistedStore;
type Cart={bag:State['bags'][string],wishlist:string[]};
export async function mergeGuest(guest:string,account:string){
 await transaction(async db=>{
   const source=await db.query('DELETE FROM shop.store_state WHERE scope=$1 RETURNING data',[guest]);
   if(!source.rowCount)return;
   const incoming:Cart=source.rows[0].data;
   await db.query("INSERT INTO shop.store_state(scope,data) VALUES ($1,'{}') ON CONFLICT DO NOTHING",[account]);
   const {rows}=await db.query('SELECT data FROM shop.store_state WHERE scope=$1 FOR UPDATE',[account]);
   const cart:Cart=rows[0].data;
   const bag=cart.bag??[];
   for(const line of incoming.bag??[]){
     const match=bag.find(x=>line.size!=='Custom'&&line.productId===x.productId&&line.size===x.size);
     if(match)match.quantity=Math.min(10,match.quantity+line.quantity);
     else bag.push(line);
   }
   const wishlist=[...new Set([...(cart.wishlist??[]),...(incoming.wishlist??[])])];
   await db.query('UPDATE shop.store_state SET data=$2,revision=revision+1,updated_at=now() WHERE scope=$1',[account,{bag,wishlist}]);
 });
}

export async function load(store:State,scope:string,orders:boolean){
 let revision='0';
 const revisions=new Map<string,string>();
 if(scope && scope!=='admin'){
   const {rows}=await pool.query('SELECT revision,data FROM shop.store_state WHERE scope=$1',[scope]);
   revision=rows[0]?.revision??'0';
   const data=rows[0]?.data??{};
   if(scope==='hero')store.heroMedia=data.heroMedia??store.heroMedia;
   else if(scope==='newsletter')store.newsletter=data.newsletter??[];
   else {
     store.bags[scope]=data.bag??[];
     store.wishlists[scope]=data.wishlist??[];
   }
 }
 if(orders){
   const {rows}=await pool.query('SELECT account,revision,snapshot FROM shop.store_orders'+
     (scope==='admin'?'':' WHERE account=$1')+' ORDER BY created_at DESC',scope==='admin'?[]:[scope]);
   for(const row of rows){
     (store.orders[row.account]??=[]).push(row.snapshot);
     revisions.set(row.snapshot.id,row.revision);
   }
 }
 return async (order?:OrderRecord,clip?:{filename:string,bytes:Buffer})=>transaction(async db=>{
   if(clip)await db.query('INSERT INTO shop.hero_clips(filename,bytes) VALUES ($1,$2)',[clip.filename,clip.bytes]);
   if(scope!=='admin'){
     const data=scope==='hero'?{heroMedia:store.heroMedia}:scope==='newsletter'?{newsletter:store.newsletter}:
       {bag:store.bags[scope],wishlist:store.wishlists[scope]};
     const saved=revision==='0'
       ? await db.query('INSERT INTO shop.store_state(scope,data) VALUES ($1,$2) ON CONFLICT DO NOTHING',[scope,data])
       : await db.query('UPDATE shop.store_state SET data=$2,revision=revision+1,updated_at=now() WHERE scope=$1 AND revision=$3',[scope,data,revision]);
     if(!saved.rowCount)throw conflict();
   }
   if(!order)return;
   const admin=scope==='admin';
   if(admin){
     const saved=await db.query('UPDATE shop.store_orders SET snapshot=$2,revision=revision+1 WHERE id=$1 AND revision=$3',[order.id,order,revisions.get(order.id)]);
     if(!saved.rowCount)throw conflict();
     if(order.status!=='Cancelled'||order.archivedAt)return;
   }else{
     await db.query('INSERT INTO shop.store_orders(id,account,snapshot) VALUES ($1,$2,$3)',[order.id,scope,order]);
   }
   // Lock products in stable order. Each garment has one shared stock count.
   for(const item of [...order.items].sort((a,b)=>a.productId.localeCompare(b.productId))){
     const result=await db.query(`UPDATE shop.products p SET details=jsonb_set(details,'{stockCount}',
       to_jsonb((details->>'stockCount')::integer + $2::integer))
       WHERE p.id=$1 AND ($3::boolean OR (NOT archived AND currency='CAD' AND price_minor=$4
       AND (details->>'stockCount')::integer >= -$2::integer AND EXISTS(
         SELECT 1 FROM shop.product_variants WHERE product_id=p.id AND enabled AND size=$5)))
       RETURNING details->>'stockCount' AS stock`,[item.productId,admin?item.quantity:-item.quantity,admin,Math.round(item.unitPrice*100),item.size]);
     if(!result.rowCount)throw conflict();
     await db.query('UPDATE shop.product_variants SET stock_quantity=$2 WHERE product_id=$1 AND enabled',[item.productId,result.rows[0].stock]);
   }
 });
}
