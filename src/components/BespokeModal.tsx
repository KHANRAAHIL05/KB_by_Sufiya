import {MakingTime} from './BespokeAtelierSection';
import {useAuth} from '@clerk/react';
import {ImagePlus} from 'lucide-react';
import { CheckCircle2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  validateBespokeForm,
  type BespokeInquiryInput,
  type BespokeInquiryRecord,
} from '../lib/catalog';

interface BespokeModalProps {
  open: boolean;
  inquiries: BespokeInquiryRecord[];
  onClose: () => void;
  onSubmitInquiry: (payload: BespokeInquiryInput) => Promise<BespokeInquiryRecord>;
}

const fields = ['bust','waist','hip','shoulder','sleeve','length'] as const;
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

export function BespokeModal({
  open,
  inquiries,
  onClose,
  onSubmitInquiry,
}: BespokeModalProps) {
  const [tab, setTab] = useState<'request' | 'saved'>('request');
  const {isSignedIn}=useAuth();
  const [processing,setProcessing]=useState(false);
  const [photoError,setPhotoError]=useState('');
  const [form, setForm] = useState<BespokeInquiryInput>(INITIAL_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof BespokeInquiryInput, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<BespokeInquiryRecord | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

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
      const created = await onSubmitInquiry(form);
      setConfirmed(created);
      setForm(INITIAL_FORM);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to send inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Bespoke custom design studio"
    >
      <div
        className="absolute inset-0 bg-[#231914]/55 animate-overlay-fade"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-2xl max-h-[92vh] bg-[#FAF7F2] border border-[#2E221B]/15 flex flex-col overflow-hidden animate-modal-pop shadow-2xl">
        <div className="px-6 py-5 border-b border-[#2E221B]/12 flex items-center justify-between">
          <div>
            <p className="text-[11px] tracking-[0.18em] text-[#8B5A2B]">
              KB by Sufiya Atelier
            </p>
            <h2 className="font-display text-2xl md:text-3xl font-normal text-[#2E221B]">
              Commission a Custom Design
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bespoke studio"
            className="w-10 h-10 -mr-2 flex items-center justify-center text-[#6A5A4E] hover:text-[#2E221B] cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.6} />
          </button>
        </div>

        <div className="px-6 pt-3 flex gap-6 border-b border-[#2E221B]/10 text-xs">
          <button
            type="button"
            onClick={() => {
              setTab('request');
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
            onClick={() => setTab('saved')}
            className={`pb-3 border-b transition-colors cursor-pointer ${
              tab === 'saved'
                ? 'border-[#8B5A2B] text-[#2E221B] font-medium'
                : 'border-transparent text-[#847366] hover:text-[#2E221B]'
            }`}
          >
            Saved Requests ({inquiries.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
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
                  onClick={() => setTab('saved')}
                  className="px-6 py-2.5 text-xs tracking-[0.06em] text-[#FAF7F2] bg-[#2E221B] hover:bg-[#47342A] cursor-pointer"
                >
                  View Saved Requests
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 text-xs text-[#2E221B] border border-[#2E221B]/25 hover:border-[#8B5A2B] cursor-pointer"
                >
                  Return to Store
                </button>
              </div>
            </div>
          )}

          {!isSignedIn && <div className="text-center py-10">
            <p className="mb-6">Sign in to share your measurements and save a private design reference.</p>
            <a href="/sign-in" className="px-6 py-3 bg-[#35241C] text-white">Sign in</a>
          </div>}
          {isSignedIn && tab === 'request' && !confirmed && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h3 className="font-display text-2xl">Your contact details</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              </div>

              <div className="grid grid-cols-1 gap-4">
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

              <h3 className="font-display text-2xl pt-3">Your garment</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              </div>

              <div>
                <label htmlFor="bk-size" className="block text-xs text-[#6A5A4E] mb-1.5">
                  Size Required (S–XXXL, or 4XL / 5XL+ for Extended Sizing)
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

              <fieldset className="bg-[#f3eade] p-4 rounded-xl">
                <legend className="font-display text-2xl">Measurements in inches</legend>
                <p className="text-xs text-[#695445] mb-4">Measure around the fullest part of your bust and hips and at your natural waist. Keep the tape level.</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {fields.map((key,i)=><label key={key} className="text-xs capitalize">
                    {key==='length'?'Garment length':key}{i<3?' *':''}
                    <input type="number" required={i<3} inputMode="decimal" step="0.01" min="0.01" max="200"
                      className="block mt-1.5 bg-white border border-[#dacbb9] rounded-lg p-3 w-full text-base"
                      value={form.measurements?.[key]??''} placeholder="in"
                      onChange={e=>{const value=e.target.value;setForm(prev=>({...prev,measurements:{...prev.measurements!,[key]:value}}))}}/>
                  </label>)}
                </div>
                {errors.measurements&&<p role="alert">{errors.measurements}</p>}
              </fieldset>
              <div className="border border-dashed border-[#ab8965] p-5 rounded-xl text-center">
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
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Describe your garment, neckline, embroidery or dupatta drape…"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                />
                {errors.notes && <p className="mt-1 text-xs text-red-700">{errors.notes}</p>}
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
            <div className="space-y-4">
              {inquiries.length === 0 ? (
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
                    <p className="text-[11px] text-[#847366] pt-1">
                      {inq.sizeRequired ? `Size ${inq.sizeRequired} · ` : ''}
                      {inq.measurements?.bust
                        ? `Bust ${inq.measurements.bust} / Waist ${inq.measurements.waist} / Hip ${inq.measurements.hip} · `
                        : ''}
                      {inq.fabricPreference} · {inq.budgetRange}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
