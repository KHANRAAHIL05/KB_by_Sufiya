import {useActionDialog} from '../../components/ActionDialog';
import {ProductManager} from './ProductManager';
import {Plus,Scissors} from 'lucide-react';
import type {Product} from '../../lib/catalog';
import './AdminDashboard.css';
import {LayoutDashboard, ShoppingBag, Store, RefreshCw, ChevronDown, Package, MapPin, UserRound, Search} from 'lucide-react';
import {useState,useEffect} from 'react';
import {UserButton} from '@clerk/react';
import {formatCAD,type OrderRecord,type BespokeInquiryRecord} from '../../lib/catalog';

type Summary = {inquiries:BespokeInquiryRecord[],products:Product[], orders:OrderRecord[], statistics:Record<string,number>};

async function request(url:string, method='GET', status?:string){
  const response=await fetch('/api/admin/'+url,{
    method,cache:'no-store',
    headers:{'Content-Type':'application/json'},
    body:status ? JSON.stringify({status}) : undefined
  });
  if(!response.headers.get('content-type')?.includes('application/json')){
    throw Error('Unexpected API response (HTTP '+response.status+'). Restart the app with npm run dev.');
  }
  const result=await response.json();
  if(!response.ok) throw Error(result.error || 'Request failed');
  return result;
}

export default function AdminDashboard({onVisitStore}:{onVisitStore:()=>void}){
  const [data,setData]=useState<Summary>();
  const [page,setPage]=useState<'overview'|'orders'|'products'|'bespoke'>('overview');
  const [newProduct,setNewProduct]=useState(false);
  const overview=page==='overview';
  const [filter,setFilter]=useState('All');
  const [query,setQuery]=useState('');
  const {ask,dialog}=useActionDialog();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function refresh(){
    setError('');
    try { setData(await request('dashboard')); }
    catch(e){ setError(e instanceof Error?e.message:'Cannot load orders.'); }
  }
  useEffect(()=>{void refresh()},[]);
  async function change(order:OrderRecord,status:OrderRecord['status']|'Delete'){
    const deleting=status==='Delete';
    const question=deleting ? 'Remove this cancelled order from the dashboard? Customer history will be retained.'
      : status==='Cancelled' ? 'Cancel this order? This cannot be undone and does not refund a payment.'
      : 'Change order status to '+status+'?';
    if(await ask({title:deleting?'Remove order?':status==='Cancelled'?'Cancel order?':'Update order?',
      item:order.customer.fullName,meta:order.id,detail:question,
      danger:deleting||status==='Cancelled',action:deleting?'Remove order':status==='Cancelled'?'Cancel order':status==='Dispatched'?'Mark dispatched':'Start tailoring'})===null)return;
    setBusy(true);
    try {
      const path='orders/'+encodeURIComponent(order.id);
      if(deleting)await request(path,'DELETE');
      else await request(path+'/status','PATCH',status);
      await refresh();
    } catch(e){setError(e instanceof Error?e.message:'Cannot load orders.')}
    finally{setBusy(false)}
  }
  async function cancelBrief(r:BespokeInquiryRecord){
    if(busy||r.status==='Cancelled')return;
    const answer=await ask({
      title:'Cancel bespoke request?',item:r.fullName,meta:r.garmentType+' · '+r.id,
      detail:'The customer will see Cancelled in Saved Requests. This keeps the design and measurements on file. It cannot be undone and does not issue a refund.',
      danger:true,action:'Cancel request',cancel:'Keep request'
    });
    if(answer===null)return;
    setBusy(true);
    setError('');
    try{
      await request('inquiries/'+encodeURIComponent(r.id)+'/cancel','PATCH');
      await refresh();
    }catch(e){setError(e instanceof Error?e.message:'Could not cancel this request.')}
    finally{setBusy(false)}
  }
  const stats=data?.statistics;
  const orders=data?.orders.filter(o=>filter==='All'||o.status===filter).filter(o=>[o.id,o.customer.fullName,o.customer.phone,o.customer.email,o.customer.phone,o.status]
    .join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const control='cursor-pointer px-4 py-2 rounded border border-[#81583c] disabled:opacity-50';
  return <main className="atelier">
    {dialog}
    <aside>
      <div className="brand">KB by Sufiya<small>Atelier management</small></div>
      <nav aria-label="Administration">
        <button aria-pressed={overview} onClick={()=>setPage('overview')}><LayoutDashboard size={18}/>Overview</button>
        <button aria-pressed={page==='orders'} onClick={()=>setPage('orders')}><ShoppingBag size={18}/>Orders</button>
        <button aria-pressed={page==='products'} onClick={()=>setPage('products')}><Package size={18}/>Manage products</button>
        <button aria-pressed={page==='bespoke'} onClick={()=>setPage('bespoke')}><Scissors size={18}/>Bespoke</button>
        <button onClick={onVisitStore}><Store size={18}/>Visit store</button>
      </nav>
      <div className="owner"><UserButton/> Store owner</div>
    </aside>
    <section>
      <header>
        <h1>{overview?'Dashboard':page==='products'?'Products':page==='bespoke'?'Bespoke requests':'Orders'}</h1>
        <div className="kb-top-actions">
          {page!=='products' && <button onClick={()=>setPage('products')}><Package size={16}/>Manage products</button>}
          <button className="kb-add" disabled={!data} onClick={()=>{setNewProduct(true);setPage('products')}}><Plus size={16}/>Add product</button>
        <button onClick={refresh}><RefreshCw size={16}/> Refresh</button>
        </div>
      </header>
      {overview && <div className="welcome"><small>KB by Sufiya</small><h2>Welcome back.</h2>
        <p>{stats ? stats.pendingOrders+' orders awaiting dispatch' : 'Boutique overview'}</p></div>}
      {!data && !error && <p role="status">Loading orders…</p>}
      {error && <p role="alert" className="p-3 bg-red-100">{error}</p>}
      {overview && stats && <div className="metrics">
        {Object.entries({'Active & dispatched value':formatCAD(stats.totalOrderValue),'Orders':stats.totalOrders,
          'Pending':stats.pendingOrders,'Products':stats.totalProducts,'Out of stock':stats.outOfStock,'Inquiries':stats.totalInquiries})
          .map(([title,value])=><div key={title} className="p-5 rounded-xl bg-white">
            <p className="text-sm text-[#865d39]">{title}</p><strong className="text-xl">{value}</strong>
          </div>)}
      </div>}
      {overview && <p className="note">CAD order value excludes cancellations and historical INR orders. Payments are tracked separately.</p>}
      {page==='bespoke' ? data && <div className="ledger">
        <h2>Design briefs · {data.inquiries.length}</h2>
        {!data.inquiries.length&&<p>No requests yet.</p>}
        {data.inquiries.map(r=><details className="kb-order" key={r.id}>
          <summary className="cursor-pointer">{r.fullName} · {r.garmentType} · {new Date(r.createdAt).toLocaleDateString('en-CA')}
            <span className="kb-pill ml-2" data-status={r.status}>{r.status}</span>
          </summary>
          <div className="grid sm:grid-cols-2 gap-6 py-5 text-sm break-words">
            <div className="space-y-3">
              <p>{r.email} · {r.phone}</p>
              <p>{r.fabricPreference} · {r.preferredPalette}</p>
              <p>{r.budgetRange}</p>
              <p>Size · {r.sizeRequired||'Made to measure'}</p>
              {r.measurements&&<dl className="grid grid-cols-2 gap-2">
                {(['bust','waist','hip','shoulder','sleeve','length'] as const).map(k=>r.measurements?.[k]&&
                  <div key={k} className="rounded-lg bg-[#f7f1e9] p-3"><dt className="capitalize">{k}</dt><dd>{r.measurements[k]} in</dd></div>)}
              </dl>}
              <p className="whitespace-pre-wrap">{r.notes}</p>
              <small>{r.id}</small>
              <div>{r.status==='Cancelled'
                ? <p className="text-[#903b30]">Cancelled {r.cancelledAt && new Date(r.cancelledAt).toLocaleDateString('en-CA')}</p>
                : <button type="button" disabled={busy} className="kb-danger" onClick={()=>cancelBrief(r)}>Cancel request</button>}
              </div>
            </div>
            {r.hasPhoto&&<a target="_blank" rel="noreferrer" href={'/api/admin/inquiries/'+encodeURIComponent(r.id)+'/photo'}>
              <img loading="lazy" className="rounded-xl max-h-96 object-contain" alt="Customer design reference" src={'/api/admin/inquiries/'+encodeURIComponent(r.id)+'/photo'}/>
              View full image ↗
            </a>}
          </div>
        </details>)}
      </div> : page==='products' ? data && <ProductManager key={String(newProduct)} products={data.products} reload={refresh}
        openNew={newProduct} onDone={()=>setNewProduct(false)}/> :
      <div className="ledger">
      <div className="line"><h2>{overview?'Recent orders':'All orders'}</h2>
        <select aria-label="Order status" value={filter} onChange={e=>setFilter(e.target.value)}>
          {['All','Confirmed','In Atelier Tailoring','Dispatched','Cancelled'].map(v=><option key={v} value={v}>{v==='All'?'All statuses':v}</option>)}
        </select>
      </div>
      <label className="kb-search"><Search size={18}/><input type="search" placeholder="Search order, customer or status" aria-label="Search orders"
        value={query} onChange={e=>setQuery(e.target.value)}/></label>
      {orders?.length===0 && <p>{data?.orders.length?'No matching orders.':'No orders yet.'}</p>}
      {orders?.slice(0,overview?8:undefined).map(o=><details key={o.id+o.createdAt} className="kb-order">
        <summary>
          <span className="kb-person">
            <span className="kb-initial">{o.customer.fullName.trim().slice(0,1).toUpperCase()}</span>
            <span><strong>{o.customer.fullName}</strong>
              <span className="kb-caption">{o.id.slice(0,11)} · {new Date(o.createdAt).toLocaleDateString('en-CA',{month:'short',day:'numeric',year:'numeric'})}</span>
            </span>
          </span>
          <span className="kb-pill" data-status={o.status}>{o.status}</span>
          <strong className="kb-money">{formatCAD(o.total,o.currency??'INR')}</strong>
          <ChevronDown className="kb-toggle" size={18}/>
        </summary>
        <div className="kb-detail">
          <div className="kb-contact">
            <div><h3><UserRound size={16}/>Customer</h3>
              <a href={'tel:'+o.customer.phone}>{o.customer.phone}</a>
              <a href={'mailto:'+o.customer.email}>{o.customer.email}</a>
            </div>
            <div><h3><MapPin size={16}/>Delivery</h3>
              <p>{o.customer.address}</p><p>{o.customer.city}, {o.customer.postalCode}</p>
            </div>
            <div><h3>Order reference</h3><code>{o.id}</code></div>
          </div>
          <div className="kb-pieces">
            <h3><Package size={16}/>Order items ({o.items.reduce((n,i)=>n+i.quantity,0)})</h3>
            {o.items.map((i,k)=><div className="kb-piece" key={k}>
              <div><strong>{i.name}</strong><span className="kb-caption">Size {i.size} · Qty {i.quantity}</span></div>
              <span>{formatCAD(i.unitPrice*i.quantity,o.currency??'INR')}</span>
            </div>)}
            <div className="kb-piece"><span>Shipping</span><span>{formatCAD(o.shippingFee,o.currency??'INR')}</span></div>
            <div className="kb-piece"><div><strong>Total</strong><span className="kb-caption">{o.customer.paymentMethod}</span></div><strong>{formatCAD(o.total,o.currency??'INR')}</strong></div>
          </div>
        </div>
        <div className="kb-actions">
          {o.status==='Cancelled' ? <button className='kb-danger' disabled={busy} onClick={()=>change(o,'Delete')}>Delete from dashboard</button>
          : o.status!=='Dispatched' && <>
            {o.status==='Confirmed' && <button className={control} disabled={busy} onClick={()=>change(o,'In Atelier Tailoring')}>Start tailoring</button>}
            <button className='kb-primary' disabled={busy} onClick={()=>change(o,'Dispatched')}>Mark dispatched</button>
            <button className='kb-danger' disabled={busy} onClick={()=>change(o,'Cancelled')}>Cancel order</button>
          </>}
        </div>
      </details>)}
      {overview && orders && orders.length>8 && <button onClick={()=>setPage('orders')}>See all orders →</button>}
      </div>}
    </section>
  </main>
}
