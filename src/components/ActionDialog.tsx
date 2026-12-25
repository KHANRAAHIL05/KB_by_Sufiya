import {useId,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Package,Trash2,X,ClipboardList} from 'lucide-react';
import {formatCAD,type Product} from '../lib/catalog';
import './ActionDialog.css';

type Options={title:string;detail:string;item:string;meta:string;action:string;
  image?:string;danger?:boolean;quantity?:boolean;cancel?:string};
type Pending=Options & {finish:(answer:string|null)=>void};

export function productAction(p:Product,remove=false):Options{
  const stocked=p.stockCount>0;
  return {
    item:p.name,meta:formatCAD(p.price)+' · '+p.stockCount+' in stock',image:p.image,
    title:remove?'Remove product?':stocked?'Mark out of stock?':'Restock product',
    action:remove?'Remove product':stocked?'Mark out of stock':'Update stock',
    cancel:remove?'Keep product':'Cancel',danger:remove,quantity:!remove&&!stocked,
    detail:remove?'This piece will leave the storefront and your active catalog. Past orders will stay in your records.':
      stocked?'Customers can still view this piece, but won’t be able to order it.':'Enter the total pieces available across all sizes.'
  };
}

export function useActionDialog(){
  const [pending,setPending]=useState<Pending|null>(null);
  function ask(options:Options){
    return new Promise<string|null>(resolve=>setPending({...options,finish(answer){
      setPending(null);
      resolve(answer);
    }}));
  }
  return {ask,dialog:pending?createPortal(<Panel {...pending}/>,document.body):null};
}

function Panel(p:Pending){
  const ref=useRef<HTMLDialogElement>(null);
  const id=useId();
  const dismiss=()=>p.finish(null);
  useLayoutEffect(()=>{
    const node=ref.current!;
    node.showModal();
    const field=node.querySelector('input');
    if(field){field.focus();field.select()}
    else node.querySelector<HTMLButtonElement>('.kb-back')?.focus();
    return ()=>node.close();
  },[]);
  const Icon=p.danger?Trash2:p.quantity?Package:ClipboardList;
  return <dialog ref={ref} className="kb-decision" aria-labelledby={id} aria-describedby={id+'-info'}
    onKeyDown={e=>{if(e.key==='Escape')e.stopPropagation()}}
    onCancel={e=>{e.preventDefault();dismiss()}} onClick={e=>{if(e.target===e.currentTarget)dismiss()}}>
    <form onSubmit={e=>{e.preventDefault();p.finish(String(new FormData(e.currentTarget).get('qty')??'0'))}}>
      <div className="kb-stamp"><Icon size={17}/> KB by Sufiya
        <button type="button" aria-label="Close" onClick={dismiss}><X size={19}/></button>
      </div>
      <h2 id={id}>{p.title}</h2>
      <div className="kb-piece">
        {p.image&&<img src={p.image} alt=""/>}
        <div><strong>{p.item}</strong><small>{p.meta}</small></div>
      </div>
      <p id={id+'-info'}>{p.detail}</p>
      {p.quantity&&<label>Available quantity<input name="qty" type="number" inputMode="numeric" min="1" max="2147483647" step="1" defaultValue="1" required/></label>}
      <div className="kb-choices">
        <button className="kb-back" type="button" onClick={dismiss}>{p.cancel??'Go back'}</button>
        <button className={p.danger?'kb-remove':'kb-proceed'} type="submit">{p.action}</button>
      </div>
    </form>
  </dialog>
}
