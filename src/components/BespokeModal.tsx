import {tailoringGroups,requiredMeasure,usesInches} from '../lib/tailoring';
import {TailoringDetails} from './TailoringDetails';
import {MakingTime} from './BespokeAtelierSection';
import {fetchInquiries, submitBespokeInquiry} from '../lib/api';
import {UserButton,useAuth} from '@clerk/react';
import {ChevronDown,ImagePlus} from 'lucide-react';
import { CheckCircle2, ArrowLeft, Scissors } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  validateBespokeForm,
  type BespokeInquiryInput,
  type BespokeInquiryRecord,
} from '../lib/catalog';


async function preparePhoto(file:File){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10485760)
    throw Error('Choose a JPG, PNG or WebP up to 10 MB.');
  const image=await createImageBitmap(file);
  try{
    const scale=Math.min(1,1600/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.width*scale));
    canvas.height=Math.max(1,Math.round(image.height*scale));
    const ctx=canvas.getContext('2d')!;
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const encoded=canvas.toDataURL('image/jpeg',0.86);
    if(encoded.length>4194327)throw Error('Choose a smaller photo.');
    return encoded;
  }finally{image.close()}
}

const INITIAL_FORM: BespokeInquiryInput = {
  measurements:{bust:'',waist:'',hip:'',length:''},
  fullName: '',
  email: '',
  phone: '',
  garmentType: 'Bridal Lehenga',
  fabricPreference: 'Pure Silk Velvet',
  preferredPalette: 'Ivory Silk & Antique Bronze',
  budgetRange: 'CAD 583.33 – CAD 1250.00',
  sizeRequired: '',
  notes: '',
};

export function BespokePage(){
  const [inquiries,setInquiries]=useState<BespokeInquiryRecord[]>([]);
  const [historyState,setHistoryState]=useState<'loading'|'ready'|'error'>('loading');
  const [tab,setTab]=useState(location.hash==='#saved'?'saved':'request');
  function switchTab(next:string){
    location.hash=next==='saved'?'saved':'new';
  }
  const {isSignedIn}=useAuth();
  const [processing,setProcessing]=useState(false);
  const [photoError,setPhotoError]=useState('');
  const [form, setForm] = useState<BespokeInquiryInput>(INITIAL_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof BespokeInquiryInput, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<BespokeInquiryRecord | null>(null);

  useEffect(()=>{
    const change=()=>{setTab(location.hash==='#saved'?'saved':'request');window.scrollTo(0,0)};
    const title=document.title;
    document.title='Bespoke Atelier · KB by Sufiya';
    window.addEventListener('hashchange',change);
    return ()=>{document.title=title;window.removeEventListener('hashchange',change)};
  },[]);
  useEffect(()=>{
    if(!isSignedIn)return;
    let active=true;
    fetchInquiries().then(({inquiries:rows})=>{
      if(active){setInquiries(rows);setHistoryState('ready')}
    }).catch(()=>{if(active)setHistoryState('error')});
    return ()=>{active=false};
  },[isSignedIn,tab,confirmed]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if(processing||submitting||photoError)return;
    const check = validateBespokeForm(form);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    setSubmitError('');
    setSubmitting(true);
    try {
      const {inquiry:created} = await submitBespokeInquiry(form);
      window.scrollTo(0,0);
      setConfirmed(created);
      setForm(INITIAL_FORM);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to send inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#faf7f2] text-[#35241c]">
      <header className="border-b border-[#ddcdbb] bg-[#f4ede4]">
        <div className="w-full flex justify-between items-center px-[4vw] py-5">
          <a href="/?store=1" className="font-display text-2xl sm:text-3xl">KB by Sufiya</a>
          <div className="flex items-center gap-4">
            <a href="/?store=1" className="inline-flex gap-2 items-center text-sm hover:underline"><ArrowLeft size={16}/>Back to store</a>
            {isSignedIn&&<UserButton/>}
          </div>
        </div>
      </header>
      <main className="w-full px-[4vw] pt-7 md:pt-10 pb-24">
        <div className="mb-7">
          <p className="flex items-center gap-3 text-[11px] uppercase tracking-[.22em] text-[#87572e]"><Scissors size={18}/>Bespoke atelier</p>
          <h1 className="font-display text-[42px] lg:text-[56px] leading-[1.05] mt-3">{tab==='saved'?'Your requests':'Commission a custom design'}</h1>
          <p className="mt-3 text-sm leading-6 text-[#6a5647]">{tab==='saved'?'Review your designs, measurements and request status.':'Tell us what you’d like to wear. Share your measurements in inches and add a photo to show us the details you love.'}</p>

        </div>
        <div className="min-w-0">
        <div className="flex gap-5 sm:gap-9 border-b border-[#2E221B]/15 text-sm">
          <button
            type="button"
            onClick={() => {
              switchTab('request');
              setConfirmed(null);
            }}
            className={`pb-3 border-b transition-colors cursor-pointer ${
              tab === 'request'
                ? 'border-[#8B5A2B] text-[#2E221B] font-medium'
                : 'border-transparent text-[#847366] hover:text-[#2E221B]'
            }`}
          >
            New Design Brief
          </button>
          <button
            type="button"
            onClick={() => switchTab('saved')}
            className={`pb-3 border-b transition-colors cursor-pointer ${
              tab === 'saved'
                ? 'border-[#8B5A2B] text-[#2E221B] font-medium'
                : 'border-transparent text-[#847366] hover:text-[#2E221B]'
            }`}
          >
            Saved Requests {historyState==='ready' && '('+inquiries.length+')'}
          </button>
        </div>

        <div className="py-7 [overflow-wrap:anywhere]">
          {tab === 'request' && confirmed && (
            <div className="py-8 flex flex-col items-center text-center">
              <CheckCircle2 className="w-11 h-11 text-[#8B5A2B] mb-4" strokeWidth={1.4} />
              <p className="text-xs tracking-[0.18em] text-[#8B5A2B]">
                Reference {confirmed.id}
              </p>
              <h3 className="mt-2 font-display text-3xl text-[#2E221B]">
                Atelier Request Received
              </h3>
              <MakingTime/>
              <p className="mt-3 text-sm text-[#6A5A4E] max-w-md leading-relaxed">
                Sufiya&apos;s design team will reach out regarding your custom{' '}
                {confirmed.garmentType.toLowerCase()}
                {confirmed.sizeRequired ? ` (Size ${confirmed.sizeRequired})` : ''}.
              </p>
              <div className="mt-6 flex gap-4">
                <button
                  type="button"
                  onClick={() => switchTab('saved')}
                  className="px-6 py-2.5 text-xs tracking-[0.06em] text-[#FAF7F2] bg-[#2E221B] hover:bg-[#47342A] cursor-pointer"
                >
                  View Saved Requests
                </button>
                <button
                  type="button"
                  onClick={()=>location.assign('/?store=1')}
                  className="px-6 py-2.5 text-xs text-[#2E221B] border border-[#2E221B]/25 hover:border-[#8B5A2B] cursor-pointer"
                >
                  Return to Store
                </button>
              </div>
            </div>
          )}

          {!isSignedIn && <div className="text-center py-10">
            <p className="mb-6">Sign in to share your measurements and save a private design reference.</p>
            <a href="/sign-in?from=bespoke" className="px-6 py-3 bg-[#35241C] text-white">Sign in</a>
          </div>}
          {isSignedIn && tab === 'request' && !confirmed && (
            <form onSubmit={handleSubmit} className="w-full space-y-6 [&_input]:rounded-md [&_select]:rounded-md [&_textarea]:rounded-md [&_h3]:text-3xl [&_select]:min-w-0 [&_label]:text-sm [&_input:not(.sr-only)]:text-base [&_select]:text-base">
              <h3 className="font-display text-2xl">Your contact details</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                  <label htmlFor="bk-name" className="block text-xs text-[#6A5A4E] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    id="bk-name"
                    type="text"
                    value={form.fullName}
                    onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  />
                  {errors.fullName && <p className="mt-1 text-xs text-red-700">{errors.fullName}</p>}
                </div>
                <div>
                  <label htmlFor="bk-phone" className="block text-xs text-[#6A5A4E] mb-1.5">
                    Phone / WhatsApp *
                  </label>
                  <input
                    id="bk-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  />
                  {errors.phone && <p className="mt-1 text-xs text-red-700">{errors.phone}</p>}
                </div>



                <div>
                  <label htmlFor="bk-email" className="block text-xs text-[#6A5A4E] mb-1.5">
                    Email *
                  </label>
                  <input
                    id="bk-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  />
                  {errors.email && <p className="mt-1 text-xs text-red-700">{errors.email}</p>}
                </div>
              </div>

              <h3 className="font-display text-2xl border-t border-[#dfd1c0] pt-6">Your garment</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-5">
                <div>
                  <label htmlFor="bk-garment" className="block text-xs text-[#6A5A4E] mb-1.5">
                    Clothing type *
                  </label>
                  <select
                    id="bk-garment"
                    value={form.garmentType}
                    onChange={(e) => setForm((p) => ({ ...p, garmentType: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  >
                    <option>Bridal Lehenga</option>
                    <option>Salwar Suit</option>
                    <option>Palazzo Set</option>
                    <option>Floor-Length Anarkali</option>
                    <option>Other custom garment</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="bk-fabric" className="block text-xs text-[#6A5A4E] mb-1.5">
                    Preferred Fabric
                  </label>
                  <select
                    id="bk-fabric"
                    value={form.fabricPreference}
                    onChange={(e) => setForm((p) => ({ ...p, fabricPreference: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  >
                    <option>Pure Silk Velvet</option>
                    <option>Handwoven Raw Silk</option>
                    <option>Banarasi Katan Silk</option>
                    <option>Chanderi &amp; Organza</option>
                  </select>
                </div>



                <div>
                  <label htmlFor="bk-palette" className="block text-xs text-[#6A5A4E] mb-1.5">
                    Color Palette
                  </label>
                  <input
                    id="bk-palette"
                    type="text"
                    value={form.preferredPalette}
                    onChange={(e) => setForm((p) => ({ ...p, preferredPalette: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="bk-budget" className="block text-xs text-[#6A5A4E] mb-1.5">
                    Estimated Budget
                  </label>
                  <select
                    id="bk-budget"
                    value={form.budgetRange}
                    onChange={(e) => setForm((p) => ({ ...p, budgetRange: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  >
                    <option>CAD 300.00 – CAD 583.33</option>
                    <option>CAD 583.33 – CAD 1250.00</option>
                    <option>CAD 1250.00 – CAD 2083.33</option>
                    <option>CAD 2083.33+</option>
                  </select>
                </div>


              <div>
                <label htmlFor="bk-size" className="block text-xs text-[#6A5A4E] mb-1.5">
                  Size requested
                </label>
                <input
                  id="bk-size"
                  type="text"
                  value={form.sizeRequired ?? ''}
                  onChange={(e) => setForm((p) => ({ ...p, sizeRequired: e.target.value }))}
                  placeholder="e.g. XL, XXXL, 4XL, 5XL, or Custom"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                />
              </div>
              </div>

              <fieldset className="w-full min-w-0 border-t border-[#dfd1c0] pt-4">
                <legend className="font-display text-3xl pr-4">Measurements in inches</legend>
                <p className="text-sm text-[#695445] mb-5">Chest, waist and hip are required. Fill in the other measurements that apply to your garment.</p>
                <div className="space-y-3">
                  {tailoringGroups.map((group,index)=><details key={group.title} open={index===0}
                    className="group rounded-xl border border-[#dcccb9] bg-[#fffcf7] open:pb-6">
                    <summary className="list-none [&::-webkit-details-marker]:hidden flex cursor-pointer items-center gap-4 px-4 sm:px-7 py-4 bg-[#f3eade] rounded-xl group-open:rounded-b-none">
                      <span className="text-xs text-[#895b32] tracking-widest">0{index+1}</span>
                      <span className="font-display text-3xl">{group.title}</span>
                      <span className="ml-auto text-xs text-[#705841]">{group.fields.filter(([k])=>form.measurements?.[k]).length} of {group.fields.length} filled</span>
                      <ChevronDown size={19} className="group-open:rotate-180 transition-transform"/>
                    </summary>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-4 gap-y-5 px-4 sm:px-7 pt-5">
                      {group.fields.map(([key,label])=>{
                        const numeric=usesInches(key);
                        return <label key={key} className="min-w-0 flex flex-col justify-end text-[#574536]">
                          {label}{requiredMeasure(key)?' *':''}
                          <input onInvalid={e=>{const section=e.currentTarget.closest('details');if(section)section.open=true}} name={group.title+'-'+key} required={requiredMeasure(key)}
                            {...(numeric?{type:'number',inputMode:'decimal' as const,step:'0.01',min:'0.01',max:'200'}:{type:'text',maxLength:80})}
                            className="mt-2 bg-white border border-[#dacbb9] p-3 w-full min-w-0 focus:border-[#8B5A2B]"
                            value={form.measurements?.[key]??''} placeholder={numeric?'in':key==='zipper'?'e.g. Side':'e.g. Two'}
                            onChange={e=>{const value=e.target.value;setForm(prev=>({...prev,measurements:{...prev.measurements!,[key]:value}}))}}/>
                        </label>
                      })}
                    </div>
                  </details>)}
                  <label className="block pt-2 text-[#574536]">Measurement notes
                      <textarea rows={3} maxLength={240} placeholder="Any fit preferences or alterations?" className="block mt-2 w-full bg-white border border-[#dacbb9] p-3"
                        value={form.measurements?.notes??''} onChange={e=>{const notes=e.target.value;setForm(prev=>({...prev,measurements:{...prev.measurements!,notes}}))}}/>
                  </label>
                </div>
                {errors.measurements&&<p role="alert" className="mt-3 text-red-800">{errors.measurements}</p>}
              </fieldset>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="border border-dashed border-[#ab8965] p-6 rounded-xl text-center">
                <h3 className="font-display text-2xl">Design inspiration</h3>
                <p className="text-xs my-2">Optional · One JPG, PNG or WebP up to 10 MB. Only you and the store owner can view it.</p>
                {form.designImage&&<img alt="Design preview" className="mx-auto max-h-60 rounded-lg my-4" src={form.designImage}/>}
                <label className="inline-flex items-center gap-2 border rounded-lg px-4 py-3 cursor-pointer text-sm focus-within:ring-2">
                  <ImagePlus size={16}/>{processing?'Preparing photo…':form.designImage?'Replace image':'Choose image'}
                  <input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp" disabled={processing||submitting}
                    onChange={async e=>{
                      const file=e.target.files?.[0];e.target.value='';
                      if(!file)return;
                      setProcessing(true);setPhotoError('');
                      try{
                        const designImage=await preparePhoto(file);
                        setForm(prev=>({...prev,designImage}));
                      }catch(err){setPhotoError(err instanceof Error?err.message:'Cannot read photo.')}
                      finally{setProcessing(false)}
                    }}/>
                </label>
                {(form.designImage||photoError)&&<button type="button" disabled={processing||submitting} className="ml-4 text-sm underline"
                  onClick={()=>{setPhotoError('');setForm(prev=>({...prev,designImage:undefined}))}}>Remove image</button>}
                {photoError&&<p role="alert" className="text-red-800 text-sm mt-3">{photoError}</p>}
              </div>
              <div>
                <label htmlFor="bk-notes" className="block text-xs text-[#6A5A4E] mb-1.5">
                  Design notes * (at least 10 characters)
                </label>
                <textarea
                  id="bk-notes" maxLength={1000}
                  rows={5}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Describe your garment, neckline, embroidery or dupatta drape…"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                />
                {errors.notes && <p className="mt-1 text-xs text-red-700">{errors.notes}</p>}
              </div>
              </div>

              <MakingTime/>
              {submitError && (
                <p className="text-xs text-red-700" role="alert">
                  {submitError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting||processing||Boolean(photoError)}
                className="w-full py-3.5 text-sm font-medium tracking-[0.06em] text-[#FAF7F2] bg-[#2E221B] hover:bg-[#47342A] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? 'Submitting Brief...' : 'Submit Bespoke Request'}
              </button>
            </form>
          )}

          {isSignedIn && tab === 'saved' && (
            <div className="space-y-5 [&_input]:rounded-md [&_select]:rounded-md [&_textarea]:rounded-md [&_h3]:text-3xl">
              {historyState==='loading'? <p role="status">Loading requests…</p> : historyState==='error'? <p role="alert">Unable to load requests. <button className="underline" onClick={()=>location.reload()}>Retry</button></p> : inquiries.length === 0 ? (
                <p className="py-12 text-center text-sm text-[#847366]">
                  No custom design requests submitted yet.
                </p>
              ) : (
                inquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="p-4 bg-[#F2ECE3]/75 border border-[#2E221B]/12 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#8B5A2B] font-medium tabular-nums">{inq.id}</span>
                      <span className="text-[#6A5A4E]">{inq.status}</span>
                    </div>
                    {inq.hasPhoto&&<a href={'/api/inquiries/'+encodeURIComponent(inq.id)+'/photo'} target="_blank" rel="noreferrer" className="underline text-sm">View design image</a>}
                    <h4 className="font-display text-xl text-[#2E221B]">
                      {inq.garmentType} · {inq.preferredPalette}
                    </h4>
                    <p className="text-xs text-[#6A5A4E] leading-relaxed">{inq.notes}</p>
                    {inq.measurements&&<TailoringDetails values={inq.measurements}/>}
                    {inq.measurements?.notes&&<p className="text-sm">Fit notes · {inq.measurements.notes}</p>}
                    <p className="text-[11px] text-[#847366] pt-1">
                      {inq.sizeRequired ? `Size ${inq.sizeRequired} · ` : ''}
                      {inq.fabricPreference} · {inq.budgetRange}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
      </main>
    </div>
  );
}
