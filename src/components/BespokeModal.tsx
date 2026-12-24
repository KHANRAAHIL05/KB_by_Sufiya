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

const INITIAL_FORM: BespokeInquiryInput = {
  fullName: '',
  email: '',
  phone: '',
  garmentType: 'Bridal Lehenga',
  fabricPreference: 'Pure Silk Velvet',
  preferredPalette: 'Ivory Silk & Antique Bronze',
  eventDate: '',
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

          {tab === 'request' && !confirmed && (
            <form onSubmit={handleSubmit} className="space-y-4">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                <div>
                  <label htmlFor="bk-date" className="block text-xs text-[#6A5A4E] mb-1.5">
                    Occasion Date *
                  </label>
                  <input
                    id="bk-date"
                    type="date"
                    value={form.eventDate}
                    onChange={(e) => setForm((p) => ({ ...p, eventDate: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  />
                  {errors.eventDate && (
                    <p className="mt-1 text-xs text-red-700">{errors.eventDate}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="bk-garment" className="block text-xs text-[#6A5A4E] mb-1.5">
                    Garment Silhouette *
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
                    <option>Above XXXL / Custom Extended Size</option>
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

              <div>
                <label htmlFor="bk-notes" className="block text-xs text-[#6A5A4E] mb-1.5">
                  Design, Embroidery &amp; Measurement Notes *
                </label>
                <textarea
                  id="bk-notes"
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Include neckline, sleeve style, dupatta drape, or exact bust/waist/hip/length measurements..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                />
                {errors.notes && <p className="mt-1 text-xs text-red-700">{errors.notes}</p>}
              </div>

              {submitError && (
                <p className="text-xs text-red-700" role="alert">
                  {submitError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 text-sm font-medium tracking-[0.06em] text-[#FAF7F2] bg-[#2E221B] hover:bg-[#47342A] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? 'Submitting Brief...' : 'Submit Bespoke Request'}
              </button>
            </form>
          )}

          {tab === 'saved' && (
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
                    <h4 className="font-display text-xl text-[#2E221B]">
                      {inq.garmentType} · {inq.preferredPalette}
                    </h4>
                    <p className="text-xs text-[#6A5A4E] leading-relaxed">{inq.notes}</p>
                    <p className="text-[11px] text-[#847366] pt-1">
                      {inq.sizeRequired ? `Size ${inq.sizeRequired} · ` : ''}
                      {inq.measurements?.bust
                        ? `Bust ${inq.measurements.bust} / Waist ${inq.measurements.waist} / Hip ${inq.measurements.hip} · `
                        : ''}
                      {inq.fabricPreference} · Event {inq.eventDate} · {inq.budgetRange}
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
