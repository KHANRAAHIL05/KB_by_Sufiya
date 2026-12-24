import {useState} from 'react';
import {createPortal} from 'react-dom';
import {ImagePlus, Pencil, Search, Trash2} from 'lucide-react';
import {deleteProduct,updateProduct} from '../../lib/api';
import {formatCAD,type Product} from '../../lib/catalog';
import {StoreManagerModal} from '../../components/StoreManagerModal';

export function ProductManager({products,reload,openNew,onDone}:{
  products:Product[]; reload:()=>Promise<void>; openNew:boolean;onDone:()=>void
}){
  const [edit,setEdit]=useState<Product|'new'|null>(openNew?'new':null);
  const [busy,setBusy]=useState(false);
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('All');
  const [message,setMessage]=useState('');
  const shown=products.filter(p=>
    [p.name,p.fabric,p.subcategory,p.id].join(' ').toLowerCase().includes(query.trim().toLowerCase()) &&
    (status==='All'||(status==='Available')===(p.stockCount>0)));
  async function change(p:Product,remove=false){
    if(busy)return;
    if(remove&&!confirm('Remove '+p.name+' from the store? Past orders will be kept.'))return;
    const value=remove||p.stockCount>0?'0':prompt('Quantity available for '+p.name,'1');
    if(value===null)return;
    const count=Number(value);
    if(!Number.isInteger(count)||(!remove&&!p.stockCount&&count<1)){
      setMessage('Enter a positive whole number.');return;
    }
    setBusy(true);
    try{
      if(remove)await deleteProduct(p.id);
      else await updateProduct(p.id,{stockCount:count});
      await reload();
      setMessage(p.name+(remove?' removed.':count?' is back in stock.':' marked out of stock.'));
    }catch(e){setMessage(e instanceof Error?e.message:'Could not update the catalog.')}
    finally{setBusy(false)}
  }
  return <div className="ledger kb-products">
    <div className="line">
      <h2>Catalog · {shown.length}</h2>
      <select aria-label="Filter products" value={status} onChange={e=>setStatus(e.target.value)}>
        <option value="All">All stock levels</option><option value="Available">In stock</option><option value="Sold out">Out of stock</option>
      </select>
    </div>
    <label className="kb-search"><Search size={18}/><input type="search" aria-label="Search products" placeholder="Search name, fabric or collection" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    {message&&<p role="status">{message}</p>}
    {!shown.length && <p>{products.length?'No matching products.':'Your catalog is empty.'}</p>}
    {shown.map(p=><article key={p.id}>
      <button className="kb-photo" aria-label={'Edit photo for '+p.name} onClick={()=>setEdit(p)}>
        {p.image?<img loading="lazy" src={p.image} alt={p.name}/>:<><ImagePlus size={22}/>Add photo</>}
      </button>
      <div>
        <span className="kb-caption">{p.subcategory} · {p.fabric}</span>
        <h3>{p.name}</h3>
        <strong>{formatCAD(p.price)}</strong>
        <div className="kb-sizes">{p.sizes.map(s=><span key={s}>{s}</span>)}</div>
      </div>
      <div className="kb-stock">
        <strong>{p.stockCount>0?p.stockCount+' in stock':'Out of stock'}</strong>
        <button disabled={busy} onClick={()=>change(p)}>{p.stockCount?'Mark out of stock':'Restock'}</button>
      </div>
      <div className="kb-edit">
        <button disabled={busy} onClick={()=>setEdit(p)}><Pencil size={15}/>Edit</button>
        <button className="kb-danger" disabled={busy} onClick={()=>change(p,true)}><Trash2 size={15}/>Remove</button>
      </div>
    </article>)}
    {edit && createPortal(<StoreManagerModal open products={products} initialProduct={edit}
      onCatalogChanged={reload} onClose={()=>{setEdit(null);onDone()}} onOpenHeroVideo={()=>{}}/>,document.body)}
  </div>
}
