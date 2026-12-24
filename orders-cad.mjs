/** Run in project root with the server stopped. Node 22+. Preview first.
 * node orders-cad.mjs <INR per CAD> [--apply]
 * Exchange ratio is owner selected, not live FX. Only run against an INR store.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
const rate=Number(process.argv[2]);
assert(Number.isFinite(rate)&&rate>=1&&rate<=1000,'Supply your INR per CAD ratio. Example: node orders-cad.mjs 60');
const cad=n=>Math.round(Number(n)*100/rate)/100;
const read=p=>fs.readFileSync(p,'utf8');
const edits=new Map();
function edit(p,fn){
 const before=read(p), after=fn(before);
 if(after!==before) edits.set(p,after);
}
function change(s,re,value){
 const result=s.replace(re,value);
 assert(result!==s,'Unexpected project version or already installed. Missing: '+re);
 return result;
}
assert(fs.existsSync('src/pages/admin/AdminDashboard.tsx') && fs.existsSync('server/access.ts'),'Run from your local Step 10 project, not a clean clone of the initial storefront.');
const access=read('server/access.ts');
assert(/app\.use\(['"]\/api\/admin['"],\s*requireAdmin\)/.test(access),'Step 10 admin guard required');
const data=JSON.parse(read('data/store.json'));
assert(!data.catalogCurrency,'Currency already configured');
for(const product of data.products){
 const old=product.price;
 for(const key of ['price','compareAtPrice']) if(product[key]!=null){
   product[key]=cad(product[key]);
   assert(Number.isFinite(product[key])&&product[key]>0,'Check '+product.id);
 }
 console.log(product.name,old,'INR -> CAD',product.price.toFixed(2));
}
data.catalogCurrency='CAD';
assert(!fs.existsSync('data/store-cad.json'),'CAD data already exists');
edit('.gitignore',s=>s+'\ndata/store-cad.json\n');
console.log('Shipping CAD',cad(450),'Free from CAD',cad(15000));
const routes=String.raw`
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
`;
edit('server.ts',s=>{
 assert(s.includes('getAccountId(req)')&&s.includes('installAccess(app)')&&s.indexOf('installAccess(app)')<s.indexOf("app.get('/api/admin/dashboard'"));
 s=change(s,/app\.get\('\/api\/admin\/dashboard'/,routes+"\n  app.get('/api/admin/dashboard'");
 s=change(s,/(const orders = Object\.values\(store.orders\)\s*\.flat\(\))/, '$1.filter(order=>!order.archivedAt)');
 s=change(s,/const totalOrderValue = orders\.reduce\([\s\S]*?\);/,`const totalOrderValue = orders.reduce((cents,order)=>
      order.currency==='CAD' && order.status!=='Cancelled'
        ? cents+Math.round(order.total*100) : cents,0)/100;`);
 s=change(s,"order.status !== 'Dispatched'","order.status !== 'Dispatched' && order.status !== 'Cancelled'");
 s=change(s,/const allowedStatuses = \[/,"const allowedStatuses = ['Cancelled',");
 s=change(s,'order.status = status;',`if (order.archivedAt || order.status==='Cancelled' || order.status==='Dispatched') {
      return res.status(409).json({error:'This order is closed.'});
    }
    if(order.status==='In Atelier Tailoring' && status==='Confirmed') return res.status(409).json({error:'Tailoring has already started.'});
    if(status==='Cancelled'){
      order.cancelledAt=new Date().toISOString();
      order.cancelledBy=getAuth(req).userId ?? undefined;
    }
    order.status = status;`);
 s=change(s,'const order: OrderRecord = {',"const order: OrderRecord = {\n      currency: 'CAD',");
 s=change(s,"DATA_DIR, 'store.json'","DATA_DIR, 'store-cad.json'");
 s=change(s,'interface PersistedStore {',"interface PersistedStore {\n  catalogCurrency: 'CAD';");
 s=change(s,'products: SEED_PRODUCTS,',"catalogCurrency:'CAD', products: SEED_PRODUCTS,");
 s=change(s,'const store: PersistedStore = {',"const store: PersistedStore = {\n      catalogCurrency:'CAD',");
 s=change(s,'const existingHero =',"if(parsed.catalogCurrency!=='CAD') throw new Error('Expected migrated CAD catalog');\n    const existingHero =");
 s=change(s,/catch\s*\{\s*return createInitialStore\(\);\s*\}/,"catch(error) { throw error; }");
 return s.replace(/Math.round\(((?:input|req.body)\.(?:price|compareAtPrice))\)/g,'(Math.round($1*100)/100)');
});
edit('src/lib/catalog.ts',s=>{
 s=change(s,"status: 'Confirmed' | 'In Atelier Tailoring' | 'Dispatched';",`currency?: 'CAD' | 'INR';
  archivedAt?: string;
  archivedBy?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  status: 'Confirmed' | 'In Atelier Tailoring' | 'Dispatched' | 'Cancelled';`);
 s=change(s,/export const FREE_SHIPPING_THRESHOLD[\s\S]*?export function filterAndSortProducts/,`export const FREE_SHIPPING_THRESHOLD = ${cad(15000)};
export const STANDARD_SHIPPING_FEE = ${cad(450)};

export function formatCAD(amount:number, currency:'CAD'|'INR'='CAD'){
  return new Intl.NumberFormat('en-CA',{style:'currency',currency,currencyDisplay:'code'}).format(amount);
}

export function filterAndSortProducts`);
 return s.replace('subtotal += unit * qty;', 'subtotal += Math.round(unit * 100) * qty;')
 .replace('const shippingFee = subtotal','subtotal /= 100;\n  const shippingFee = subtotal')
 .replace('total: subtotal + shippingFee','total: (Math.round(subtotal*100)+Math.round(shippingFee*100))/100');
});
edit('src/lib/seedData.ts',s=>s.replace(/((?:price|compareAtPrice): )(\d+)/g,(_,a,n)=>a+cad(n)));
edit('src/lib/catalog.test.ts',s=>s.replaceAll('6850','10').replaceAll('formatINR','formatCAD').replace('Indian currency without decimals','CAD with cents').replace("includes('₹')","includes('CAD')"));
edit('src/App.tsx',s=>s.replace('fetchOrders(),','fetchOrders().catch(()=>({orders:[]})),').replace('fetchInquiries(),','fetchInquiries().catch(()=>({inquiries:[]})),'));
for(const f of fs.readdirSync('src/components').filter(f=>f.endsWith('.tsx'))){
 edit('src/components/'+f,s=>{
  s=s.replaceAll('formatINR','formatCAD').replaceAll('en-IN','en-CA').replace('Price (INR)','Price (CAD)')
   .replace('price: 22500','price: '+cad(22500)).replace(/(id="pm-price"\s+type="number"\s+)min=\{1\}/,'$1min="0.01" step="0.01"')
   .replace(/Under ₹[\d,]+', value: (\d+)/g,(_,n)=>"Under CAD "+cad(n)+"', value: "+cad(n))
   .replace(/₹([\d,]+)/g,(_,n)=>'CAD '+cad(n.replaceAll(',','')).toFixed(2));
  if(f==='BagDrawer.tsx'){
    s=change(s,'formatCAD(order.total)',"formatCAD(order.total,order.currency ?? 'INR')");
  }
  return s;
 });
}
edit('src/pages/admin/AdminDashboard.tsx',s=>{
 s=change(s,/const formatCurrency = [\s\S]*?\n  \};/,`const formatCurrency = (amount:number, currency:'CAD'|'INR'='CAD') =>
    new Intl.NumberFormat('en-CA',{style:'currency', currency, currencyDisplay:'code'}).format(amount);
  const detailMoney=(amount:number)=>formatCurrency(amount, selectedOrder?.currency ?? 'INR');

  async function removeOrder(order:OrderRecord){
    if(!confirm('Delete from dashboard? The cancelled record stays in customer history and the store archive.')) return;
    setUpdating(true);
    try{
      const r=await fetch('/api/admin/orders/'+encodeURIComponent(order.id),{method:'DELETE'});
      if(!r.ok) throw new Error((await r.json()).error);
      setSelectedOrder(null);
      await loadDashboard();
    }catch(e){alert(e instanceof Error?e.message:'Delete failed.')}
    finally{setUpdating(false)}
  }`);
 s=s.replaceAll('IndianRupee','DollarSign').replaceAll('en-IN','en-CA')
 .replace('Total Order Value','Active & dispatched orders (CAD only)')
 .replace('formatCurrency(order.total)',"formatCurrency(order.total, order.currency ?? 'INR')");
 s=change(s,'<option value="All">','<option value="Cancelled">Cancelled</option><option value="All">');
 const i=s.indexOf('<h2>Order Details</h2>');
 assert(i>0);
 const details=s.slice(i).replaceAll('formatCurrency(','detailMoney(');
 return s.slice(0,i)+change(details,/<select\s+value=\{selectedOrder.status\}[\s\S]*?<\/select>/,`{selectedOrder.status==='Cancelled' ? (
                <>
                  <p>Cancelled · Refunds are handled separately</p>
                  <button className="kb-admin-view" disabled={updating} onClick={()=>removeOrder(selectedOrder)}>Delete from dashboard</button>
                </>
              ) : selectedOrder.status==='Dispatched' ? <p>Dispatched · Closed</p> : (
                <>
                  <select aria-label="Update order status" disabled={updating} value={selectedOrder.status}
                    onChange={e=>handleStatusChange(selectedOrder,e.target.value as OrderRecord['status'])}>
                    <option disabled={selectedOrder.status==='In Atelier Tailoring'}>Confirmed</option>
                    <option>In Atelier Tailoring</option>
                    <option>Dispatched</option>
                  </select>
                  <button disabled={updating} className="kb-admin-view" style={{marginTop:16,background:'#88352c'}}
                    onClick={()=>{if(confirm('Cancel this order permanently? This does not issue a refund.')) void handleStatusChange(selectedOrder,'Cancelled')}}>
                    Cancel order
                  </button>
                </>
              )}`);
});
for(const [file,content] of edits){
 if(file.endsWith('.ts')||file.endsWith('.tsx')){
   if(content.includes('formatINR(')) throw Error('Check remaining currency formatter in '+file);
 }
}
if(process.argv[3]!=='--apply'){
 console.log('Preview only. Stop the server, save all files and rerun with --apply if prices are correct.');
}else{
 const backup=fs.mkdtempSync(path.join(os.homedir(),'kb-original-'));
 console.log('Private backup:',backup);
 for(const p of edits.keys()){
   fs.mkdirSync(path.dirname(path.join(backup,p)),{recursive:true});
   fs.copyFileSync(p,path.join(backup,p));
 }
 try{
   fs.copyFileSync('data/store.json',path.join(backup,'original-store.json'));
   for(const [p,s] of edits) fs.writeFileSync(p,s);
   fs.writeFileSync('data/store-cad.json',JSON.stringify(data,null,2),{flag:'wx',mode:0o600});
 }catch(e){
   for(const p of edits.keys()) fs.copyFileSync(path.join(backup,p),p);
   throw e;
 }
 console.log('Updated',edits.size,'files. Run npm run lint and npm run build. Keep backups and data/store.json private.');
}
