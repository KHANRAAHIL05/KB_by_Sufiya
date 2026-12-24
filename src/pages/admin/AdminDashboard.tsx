import {useState,useEffect} from 'react';
import {UserButton} from '@clerk/react';
import {formatCAD,type OrderRecord} from '../../lib/catalog';

type Summary = {orders:OrderRecord[], statistics:Record<string,number>};

async function request(url:string, method='GET', status?:string){
  const response=await fetch('/api/admin/'+url,{
    method,cache:'no-store',
    headers:{'Content-Type':'application/json'},
    body:status ? JSON.stringify({status}) : undefined
  });
  const result=await response.json();
  if(!response.ok) throw Error(result.error || 'Request failed');
  return result;
}

export default function AdminDashboard(){
  const [data,setData]=useState<Summary>();
  const [query,setQuery]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function refresh(){
    setError('');
    try { setData(await request('dashboard')); }
    catch(e){ setError(String(e)); }
  }
  useEffect(()=>{void refresh()},[]);
  async function change(order:OrderRecord,status:OrderRecord['status']|'Delete'){
    const deleting=status==='Delete';
    const question=deleting ? 'Remove this cancelled order from the dashboard? Customer history will be retained.'
      : status==='Cancelled' ? 'Cancel this order? This cannot be undone and does not refund a payment.'
      : 'Change order status to '+status+'?';
    if(!window.confirm(order.id+' — '+question))return;
    setBusy(true);
    try {
      const path='orders/'+encodeURIComponent(order.id);
      if(deleting)await request(path,'DELETE');
      else await request(path+'/status','PATCH',status);
      await refresh();
    } catch(e){setError(String(e))}
    finally{setBusy(false)}
  }
  const stats=data?.statistics;
  const orders=data?.orders.filter(o=>[o.id,o.customer.fullName,o.customer.phone,o.customer.email,o.status]
    .join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const control='cursor-pointer px-4 py-2 rounded border border-[#81583c] disabled:opacity-50';
  return <main className="min-h-screen bg-[#faf6ef] text-[#34241b] pb-16">
    <header className="flex gap-5 items-center p-5 bg-[#34241b] text-white">
      <a href="/?store=1" className="mr-auto font-display text-xl">KB by Sufiya · Visit store</a>
      <button onClick={refresh}>Refresh</button><UserButton/>
    </header>
    <section className="max-w-5xl mx-auto p-5">
      <h1 className="font-display text-4xl my-8">Order management</h1>
      {error && <p role="alert" className="p-3 bg-red-100">{error}</p>}
      {stats && <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {Object.entries({'Active & dispatched value':formatCAD(stats.totalOrderValue),'Orders':stats.totalOrders,
          'Pending':stats.pendingOrders,'Products':stats.totalProducts,'Out of stock':stats.outOfStock,'Inquiries':stats.totalInquiries})
          .map(([title,value])=><div key={title} className="p-5 rounded-xl bg-white">
            <p className="text-sm text-[#865d39]">{title}</p><strong className="text-xl">{value}</strong>
          </div>)}
      </div>}
      <p className="text-xs my-3">Order value excludes cancellations and historical INR orders. Payment collection is separate.</p>
      <input className="w-full p-4 my-4 border rounded" placeholder="Search order, customer or status" aria-label="Search orders"
        value={query} onChange={e=>setQuery(e.target.value)}/>
      {orders?.length===0 && <p>No matching orders.</p>}
      {orders?.map(o=><details key={o.id+o.createdAt} className="rounded-xl bg-white p-5 my-3 break-words">
        <summary className="cursor-pointer">{o.customer.fullName} · {o.status} · {formatCAD(o.total,o.currency??'INR')} · {new Date(o.createdAt).toLocaleDateString('en-CA')}</summary>
        <p className="mt-4">{o.id}</p>
        <p>{o.customer.phone} · {o.customer.email}</p>
        <p>{o.customer.address}, {o.customer.city} {o.customer.postalCode}</p>
        {o.items.map((i,k)=><p key={k}>{i.quantity} × {i.name} ({i.size}) · {formatCAD(i.unitPrice*i.quantity,o.currency??'INR')}</p>)}
        <p>Shipping {formatCAD(o.shippingFee,o.currency??'INR')} · {o.customer.paymentMethod}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {o.status==='Cancelled' ? <button className={control} disabled={busy} onClick={()=>change(o,'Delete')}>Delete from dashboard</button>
          : o.status!=='Dispatched' && <>
            {o.status==='Confirmed' && <button className={control} disabled={busy} onClick={()=>change(o,'In Atelier Tailoring')}>Start tailoring</button>}
            <button className={control} disabled={busy} onClick={()=>change(o,'Dispatched')}>Mark dispatched</button>
            <button className={control+' text-red-800'} disabled={busy} onClick={()=>change(o,'Cancelled')}>Cancel order</button>
          </>}
        </div>
      </details>)}
    </section>
  </main>
}
