import {ArrowUpRight,ChevronDown,Mail,Phone,Ruler,Scissors,UserRound,NotebookPen,CalendarDays} from 'lucide-react';
import type {BespokeInquiryRecord} from '../../lib/catalog';
import './DesignBrief.css';

const measures=['bust','waist','hip','shoulder','sleeve','length'] as const;
const date=(value:string)=>new Date(value).toLocaleDateString('en-CA',{month:'short',day:'numeric',year:'numeric'});

export function DesignBrief({brief:r,busy,onCancel}:{
  brief:BespokeInquiryRecord;busy:boolean;onCancel:()=>void
}){
  const initials=r.fullName.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
  const photo='/api/admin/inquiries/'+encodeURIComponent(r.id)+'/photo';
  const values=measures.filter(key=>r.measurements?.[key]);
  const notes=[r.notes,r.measurements?.notes].filter(Boolean).join('\n');
  return <details className="design-brief">
    <summary>
      <span className="db-initials" aria-hidden="true">{initials}</span>
      <span className="db-person"><strong>{r.fullName}</strong>{r.garmentType}</span>
      <time dateTime={r.createdAt}><CalendarDays size={15}/>{date(r.createdAt)}</time>
      <span className="kb-pill" data-status={r.status}>{r.status}</span>
      <ChevronDown className="db-arrow" size={18}/>
    </summary>
    <div className={'db-body'+(r.hasPhoto?' db-photo':'')}>
      <div className="db-info">
        <div className="db-pair">
          <div>
            <h3><UserRound/>Client contact</h3>
            <a href={'mailto:'+encodeURIComponent(r.email).replace('%40','@')}><Mail/>{r.email}</a>
            <a href={'tel:'+r.phone.replace(/[^+0-9]/g,'')}><Phone/>{r.phone}</a>
          </div>
          <div>
            <h3><Scissors/>Garment details</h3>
            <dl className="db-spec">
              <dt>Fabric</dt><dd>{r.fabricPreference||'Unspecified'}</dd>
              <dt>Colour</dt><dd>{r.preferredPalette||'Unspecified'}</dd>
              <dt>Size</dt><dd>{r.sizeRequired||r.measurements?.sizeRequired||'Made to measure'}</dd>
              <dt>Budget</dt><dd>{r.budgetRange||'Quote requested'}</dd>
            </dl>
          </div>
        </div>
        {values.length>0&&<div>
          <h3><Ruler/>Measurements</h3>
          <dl className="db-measures">
            {values.map(key=><div key={key}>
              <dt>{key==='length'?'Garment length':key}</dt>
              <dd>{r.measurements?.[key]} <span>in</span></dd>
            </div>)}
          </dl>
        </div>}
        {notes&&<div><h3><NotebookPen/>Design notes</h3><p>{notes}</p></div>}
      </div>
      {r.hasPhoto&&<a className="db-image" href={photo} target="_blank" rel="noreferrer">
        <img loading="lazy" src={photo} alt={'Design reference for '+r.garmentType}/>
        <span>Open full image <ArrowUpRight size={16}/></span>
      </a>}
    </div>
    <div className="db-end">
      <span>Reference <code>{r.id}</code></span>
      {r.status==='Cancelled'
        ? <strong>Cancelled{r.cancelledAt?' on '+date(r.cancelledAt):''}</strong>
        : <button type="button" disabled={busy} onClick={onCancel}>Cancel request</button>}
    </div>
  </details>;
}
