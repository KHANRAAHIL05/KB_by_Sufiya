import { Check, CheckCircle2, Heart, Ruler, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  formatCAD,
  SIZE_CHART,
  validateCustomSizeRequest,
  type BespokeInquiryInput,
  type BespokeInquiryRecord,
  type CustomMeasurements,
  type CustomSizeRequestInput,
  type Product,
} from '../lib/catalog';
import { AtelierPlate } from './AtelierPlate';

interface ProductDetailModalProps {
  product: Product | null;
  isWishlisted: boolean;
  onClose: () => void;
  onToggleWishlist: (productId: string) => void;
  onAddToBag: (payload: {
    productId: string;
    size: string;
    quantity: number;
    customMeasurements?: CustomMeasurements;
  }) => Promise<void>;
  onSubmitSizeRequest: (payload: BespokeInquiryInput) => Promise<BespokeInquiryRecord>;
}

const EMPTY_SIZE_REQ: CustomSizeRequestInput = {
  fullName: '',
  email: '',
  phone: '',
  sizeRequired: '4XL',
  bust: '',
  waist: '',
  hip: '',
  shoulder: '',
  sleeve: '',
  length: '',
  notes: '',
};

export function ProductDetailModal({
  product,
  isWishlisted,
  onClose,
  onToggleWishlist,
  onAddToBag,
  onSubmitSizeRequest,
}: ProductDetailModalProps) {
  const [selectedSize, setSelectedSize] = useState('M');
  const [quantity, setQuantity] = useState(1);
  const [imgFailed, setImgFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [showChart, setShowChart] = useState(false);
  const [showExtendedForm, setShowExtendedForm] = useState(false);

  const [measurements, setMeasurements] = useState<CustomMeasurements>({
    sizeRequired: '',
    bust: '',
    waist: '',
    hip: '',
    shoulder: '',
    sleeve: '',
    length: '',
    notes: '',
  });
  const [measurementError, setMeasurementError] = useState('');

  const [reqForm, setReqForm] = useState<CustomSizeRequestInput>(EMPTY_SIZE_REQ);
  const [reqErrors, setReqErrors] = useState<Partial<Record<keyof CustomSizeRequestInput, string>>>({});
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqSubmitError, setReqSubmitError] = useState('');
  const [reqConfirmation, setReqConfirmation] = useState<BespokeInquiryRecord | null>(null);

  useEffect(() => {
    if (product) {
      setSelectedSize(product.sizes.includes('M') ? 'M' : product.sizes[0]);
      setQuantity(1);
      setImgFailed(false);
      setAddedFeedback(false);
      setMeasurementError('');
      setShowChart(false);
      setShowExtendedForm(false);
      setReqErrors({});
      setReqSubmitError('');
      setReqConfirmation(null);
      setReqForm(EMPTY_SIZE_REQ);
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const isCustom = selectedSize === 'Custom';
  const showImage = Boolean(product.image) && !imgFailed;

  const handleSubmit = async () => {
    if (isCustom && (!measurements.bust.trim() || !measurements.waist.trim())) {
      setMeasurementError('Enter at least your bust and waist measurements (in inches) for custom tailoring.');
      return;
    }
    setMeasurementError('');
    setSubmitting(true);
    try {
      await onAddToBag({
        productId: product.id,
        size: selectedSize,
        quantity,
        customMeasurements: isCustom ? measurements : undefined,
      });
      setAddedFeedback(true);
      setTimeout(() => {
        setAddedFeedback(false);
      }, 1400);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExtendedSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateCustomSizeRequest(reqForm);
    if (!check.valid) {
      setReqErrors(check.errors);
      return;
    }
    setReqErrors({});
    setReqSubmitError('');
    setReqSubmitting(true);
    try {
      const created = await onSubmitSizeRequest({
        fullName: reqForm.fullName.trim(),
        email: reqForm.email.trim(),
        phone: reqForm.phone.trim(),
        garmentType: `${product.name} (Extended Size)`,
        fabricPreference: product.fabric,
        preferredPalette: product.colorName,
        eventDate: 'Flexible / Standard',
        budgetRange: formatCAD(product.price),
        sizeRequired: reqForm.sizeRequired.trim(),
        measurements: {
          sizeRequired: reqForm.sizeRequired.trim(),
          bust: reqForm.bust.trim(),
          waist: reqForm.waist.trim(),
          hip: reqForm.hip.trim(),
          shoulder: reqForm.shoulder?.trim() || '',
          sleeve: reqForm.sleeve?.trim() || '',
          length: reqForm.length?.trim() || '',
        },
        notes:
          reqForm.notes?.trim() ||
          `Custom size request (${reqForm.sizeRequired.trim()}) for ${product.name}. Bust ${reqForm.bust.trim()}, Waist ${reqForm.waist.trim()}, Hip ${reqForm.hip.trim()}.`,
      });
      setReqConfirmation(created);
    } catch (err) {
      setReqSubmitError(err instanceof Error ? err.message : 'Unable to send size request.');
    } finally {
      setReqSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div
        className="absolute inset-0 bg-[#231914]/55 animate-overlay-fade"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-5xl max-h-[92vh] bg-[#FAF7F2] border border-[#2E221B]/15 overflow-y-auto md:overflow-hidden grid grid-cols-1 md:grid-cols-2 animate-modal-pop shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-3 right-3 z-20 w-10 h-10 flex items-center justify-center bg-[#FAF7F2]/92 border border-[#2E221B]/18 text-[#2E221B] hover:text-[#8B5A2B] hover:border-[#8B5A2B] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" strokeWidth={1.6} />
        </button>

        {/* Left Gallery */}
        <div className="relative aspect-[3/4] md:aspect-auto md:h-full md:min-h-[540px] bg-[#EFE7DC] overflow-hidden">
          {showImage ? (
            <img
              src={product.image}
              alt={product.name}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover ${product.imagePosition ?? 'object-center'}`}
            />
          ) : (
            <AtelierPlate
              motif={product.motif}
              colorName={product.colorName}
              colorHex={product.colorHex}
              subcategory={product.subcategory}
              title={product.name}
            />
          )}
        </div>

        {/* Right Purchase Module */}
        <div className="flex flex-col p-6 md:p-8 lg:p-10 md:max-h-[90vh] md:overflow-y-auto">
          <div className="flex items-center gap-2 text-xs text-[#8B5A2B] tracking-[0.12em]">
            <span>{product.subcategory}</span>
            <span aria-hidden="true">·</span>
            <span>{product.occasion}</span>
          </div>

          <h2 className="mt-2 font-display text-3xl lg:text-[2.1rem] leading-tight font-normal text-[#2E221B]">
            {product.name}
          </h2>

          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-2xl font-medium text-[#2E221B] tabular-nums">
              {formatCAD(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="text-sm text-[#847366] line-through tabular-nums">
                {formatCAD(product.compareAtPrice)}
              </span>
            )}
            <span className="text-xs text-[#847366]">Incl. taxes</span>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#6A5A4E]">
            {product.description}
          </p>

          {/* Size Selector: S–XXXL + Custom */}
          <div className="mt-6 pt-5 border-t border-[#2E221B]/12">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs tracking-[0.14em] text-[#2E221B] font-medium">
                Select Size (S – XXXL)
              </span>
              <button
                type="button"
                onClick={() => setShowChart((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-[11px] text-[#8B5A2B] hover:text-[#2E221B] underline underline-offset-4 transition-colors cursor-pointer"
              >
                <Ruler className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>{showChart ? 'Hide Measurement Chart' : 'Measurement Chart'}</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {product.sizes.map((size) => {
                const active = selectedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      setSelectedSize(size);
                      setMeasurementError('');
                      if (size === 'Custom') {
                        setShowChart(true);
                      }
                    }}
                    className={`min-w-[54px] px-3.5 py-2.5 text-xs transition-colors cursor-pointer border whitespace-nowrap ${
                      active
                        ? 'bg-[#2E221B] text-[#FAF7F2] border-[#2E221B] font-medium'
                        : 'bg-white text-[#2E221B] border-[#2E221B]/20 hover:border-[#8B5A2B]'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>

            {/* S–XXXL Measurement Chart */}
            {(showChart || isCustom) && (
              <div className="mt-4 bg-white border border-[#2E221B]/14 overflow-x-auto">
                <div className="px-3.5 py-2 bg-[#F2ECE3] border-b border-[#2E221B]/10 flex items-center justify-between gap-2">
                  <span className="text-[11px] tracking-[0.12em] text-[#2E221B] font-medium">
                    Size &amp; Measurement Chart (Inches)
                  </span>
                  <span className="text-[10px] text-[#6A5A4E]">Body / Garment guide</span>
                </div>
                <table className="w-full text-[11px] text-left border-collapse tabular-nums">
                  <thead>
                    <tr className="border-b border-[#2E221B]/10 text-[#8B5A2B]">
                      <th className="py-2 px-2.5 font-medium">Size</th>
                      <th className="py-2 px-2 font-medium">Bust</th>
                      <th className="py-2 px-2 font-medium">Waist</th>
                      <th className="py-2 px-2 font-medium">Hip</th>
                      <th className="py-2 px-2 font-medium">Shoulder</th>
                      <th className="py-2 px-2 font-medium">Length</th>
                      <th className="py-2 px-2 font-medium">Sleeve</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SIZE_CHART.map((row) => {
                      const isRowActive = selectedSize === row.size;
                      return (
                        <tr
                          style={{opacity:product.sizes.includes(row.size)?1:0.4}}
                          key={row.size}
                          aria-disabled={!product.sizes.includes(row.size)}
                          onClick={() => product.sizes.includes(row.size) && setSelectedSize(row.size)}
                          className={`border-b last:border-b-0 border-[#2E221B]/8 cursor-pointer transition-colors ${
                            isRowActive ? 'bg-[#F2ECE3] font-medium text-[#2E221B]' : 'text-[#6A5A4E] hover:bg-[#FAF7F2]'
                          }`}
                        >
                          <td className="py-1.5 px-2.5 text-[#2E221B]">{row.size}</td>
                          <td className="py-1.5 px-2">{row.bust}</td>
                          <td className="py-1.5 px-2">{row.waist}</td>
                          <td className="py-1.5 px-2">{row.hip}</td>
                          <td className="py-1.5 px-2">{row.shoulder}</td>
                          <td className="py-1.5 px-2">{row.length}</td>
                          <td className="py-1.5 px-2">{row.sleeve}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Custom Tailoring Fields when Custom size is chosen */}
            {isCustom && (
              <div className="mt-4 p-4 bg-[#F2ECE3] border border-[#2E221B]/14 space-y-3">
                <p className="text-xs text-[#8B5A2B] font-medium">
                  Custom Tailoring Measurements (in inches)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="m-size-req" className="block text-[11px] text-[#6A5A4E] mb-1">
                      Size Required
                    </label>
                    <input
                      id="m-size-req"
                      type="text"
                      value={measurements.sizeRequired ?? ''}
                      onChange={(e) => setMeasurements((p) => ({ ...p, sizeRequired: e.target.value }))}
                      placeholder="e.g. 4XL / Fit"
                      className="w-full px-3 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="m-bust" className="block text-[11px] text-[#6A5A4E] mb-1">
                      Bust *
                    </label>
                    <input
                      id="m-bust"
                      type="text"
                      value={measurements.bust}
                      onChange={(e) => setMeasurements((p) => ({ ...p, bust: e.target.value }))}
                      placeholder='e.g. 38"'
                      className="w-full px-3 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="m-waist" className="block text-[11px] text-[#6A5A4E] mb-1">
                      Waist *
                    </label>
                    <input
                      id="m-waist"
                      type="text"
                      value={measurements.waist}
                      onChange={(e) => setMeasurements((p) => ({ ...p, waist: e.target.value }))}
                      placeholder='e.g. 32"'
                      className="w-full px-3 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="m-hip" className="block text-[11px] text-[#6A5A4E] mb-1">
                      Hip
                    </label>
                    <input
                      id="m-hip"
                      type="text"
                      value={measurements.hip}
                      onChange={(e) => setMeasurements((p) => ({ ...p, hip: e.target.value }))}
                      placeholder='e.g. 42"'
                      className="w-full px-3 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="m-shoulder" className="block text-[11px] text-[#6A5A4E] mb-1">
                      Shoulder
                    </label>
                    <input
                      id="m-shoulder"
                      type="text"
                      value={measurements.shoulder ?? ''}
                      onChange={(e) => setMeasurements((p) => ({ ...p, shoulder: e.target.value }))}
                      placeholder='e.g. 15.5"'
                      className="w-full px-3 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="m-length" className="block text-[11px] text-[#6A5A4E] mb-1">
                      Length
                    </label>
                    <input
                      id="m-length"
                      type="text"
                      value={measurements.length}
                      onChange={(e) => setMeasurements((p) => ({ ...p, length: e.target.value }))}
                      placeholder='e.g. 45"'
                      className="w-full px-3 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                    />
                  </div>
                </div>
                {measurementError && (
                  <p className="text-xs text-red-700" role="alert">
                    {measurementError}
                  </p>
                )}
              </div>
            )}

            {/* Above XXXL Custom Request Trigger & Inline Form */}
            <div className="mt-4 pt-3 border-t border-[#2E221B]/10">
              <button
                type="button"
                onClick={() => {
                  setShowExtendedForm((prev) => !prev);
                  setShowChart(true);
                  setReqConfirmation(null);
                }}
                className="text-xs text-[#8B5A2B] hover:text-[#2E221B] font-medium underline underline-offset-4 transition-colors cursor-pointer"
              >
                {showExtendedForm
                  ? 'Close extended size request'
                  : 'Need larger than XXXL? Send a size request with measurements'}
              </button>

              {showExtendedForm && (
                <div className="mt-3 p-4 bg-[#F2ECE3]/85 border border-[#8B5A2B]/35">
                  {reqConfirmation ? (
                    <div className="py-3 text-center space-y-2">
                      <CheckCircle2 className="w-7 h-7 text-[#8B5A2B] mx-auto" strokeWidth={1.5} />
                      <p className="text-xs tracking-[0.14em] text-[#8B5A2B] font-medium">
                        Request {reqConfirmation.id} Sent
                      </p>
                      <p className="text-xs text-[#6A5A4E] leading-relaxed">
                        We received your <strong className="text-[#2E221B]">{reqConfirmation.sizeRequired}</strong>{' '}
                        measurement request for {product.name}. Sufiya&apos;s atelier will confirm timing and fit shortly.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleExtendedSubmit} className="space-y-3">
                      <p className="text-xs font-medium text-[#2E221B]">
                        Request Size Above XXXL — {product.name}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label htmlFor="ext-size" className="block text-[11px] text-[#6A5A4E] mb-1">
                            Size Required *
                          </label>
                          <input
                            id="ext-size"
                            type="text"
                            value={reqForm.sizeRequired}
                            onChange={(e) => setReqForm((p) => ({ ...p, sizeRequired: e.target.value }))}
                            placeholder="e.g. 4XL, 5XL, 6XL"
                            className="w-full px-3 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                          />
                          {reqErrors.sizeRequired && <p className="mt-0.5 text-[10px] text-red-700">{reqErrors.sizeRequired}</p>}
                        </div>
                        <div>
                          <label htmlFor="ext-name" className="block text-[11px] text-[#6A5A4E] mb-1">
                            Full Name *
                          </label>
                          <input
                            id="ext-name"
                            type="text"
                            value={reqForm.fullName}
                            onChange={(e) => setReqForm((p) => ({ ...p, fullName: e.target.value }))}
                            className="w-full px-3 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                          />
                          {reqErrors.fullName && <p className="mt-0.5 text-[10px] text-red-700">{reqErrors.fullName}</p>}
                        </div>
                        <div>
                          <label htmlFor="ext-email" className="block text-[11px] text-[#6A5A4E] mb-1">
                            Email *
                          </label>
                          <input
                            id="ext-email"
                            type="email"
                            value={reqForm.email}
                            onChange={(e) => setReqForm((p) => ({ ...p, email: e.target.value }))}
                            className="w-full px-3 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                          />
                          {reqErrors.email && <p className="mt-0.5 text-[10px] text-red-700">{reqErrors.email}</p>}
                        </div>
                        <div>
                          <label htmlFor="ext-phone" className="block text-[11px] text-[#6A5A4E] mb-1">
                            Phone / WhatsApp *
                          </label>
                          <input
                            id="ext-phone"
                            type="tel"
                            value={reqForm.phone}
                            onChange={(e) => setReqForm((p) => ({ ...p, phone: e.target.value }))}
                            className="w-full px-3 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                          />
                          {reqErrors.phone && <p className="mt-0.5 text-[10px] text-red-700">{reqErrors.phone}</p>}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label htmlFor="ext-bust" className="block text-[11px] text-[#6A5A4E] mb-1">
                            Bust (in) *
                          </label>
                          <input
                            id="ext-bust"
                            type="text"
                            value={reqForm.bust}
                            onChange={(e) => setReqForm((p) => ({ ...p, bust: e.target.value }))}
                            placeholder='e.g. 48"'
                            className="w-full px-2.5 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                          />
                          {reqErrors.bust && <p className="mt-0.5 text-[10px] text-red-700">{reqErrors.bust}</p>}
                        </div>
                        <div>
                          <label htmlFor="ext-waist" className="block text-[11px] text-[#6A5A4E] mb-1">
                            Waist (in) *
                          </label>
                          <input
                            id="ext-waist"
                            type="text"
                            value={reqForm.waist}
                            onChange={(e) => setReqForm((p) => ({ ...p, waist: e.target.value }))}
                            placeholder='e.g. 42"'
                            className="w-full px-2.5 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                          />
                          {reqErrors.waist && <p className="mt-0.5 text-[10px] text-red-700">{reqErrors.waist}</p>}
                        </div>
                        <div>
                          <label htmlFor="ext-hip" className="block text-[11px] text-[#6A5A4E] mb-1">
                            Hip (in) *
                          </label>
                          <input
                            id="ext-hip"
                            type="text"
                            value={reqForm.hip}
                            onChange={(e) => setReqForm((p) => ({ ...p, hip: e.target.value }))}
                            placeholder='e.g. 52"'
                            className="w-full px-2.5 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                          />
                          {reqErrors.hip && <p className="mt-0.5 text-[10px] text-red-700">{reqErrors.hip}</p>}
                        </div>
                        <div>
                          <label htmlFor="ext-shoulder" className="block text-[11px] text-[#6A5A4E] mb-1">
                            Shoulder
                          </label>
                          <input
                            id="ext-shoulder"
                            type="text"
                            value={reqForm.shoulder ?? ''}
                            onChange={(e) => setReqForm((p) => ({ ...p, shoulder: e.target.value }))}
                            placeholder='17.5"'
                            className="w-full px-2.5 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="ext-sleeve" className="block text-[11px] text-[#6A5A4E] mb-1">
                            Sleeve
                          </label>
                          <input
                            id="ext-sleeve"
                            type="text"
                            value={reqForm.sleeve ?? ''}
                            onChange={(e) => setReqForm((p) => ({ ...p, sleeve: e.target.value }))}
                            placeholder='21"'
                            className="w-full px-2.5 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="ext-length" className="block text-[11px] text-[#6A5A4E] mb-1">
                            Length
                          </label>
                          <input
                            id="ext-length"
                            type="text"
                            value={reqForm.length ?? ''}
                            onChange={(e) => setReqForm((p) => ({ ...p, length: e.target.value }))}
                            placeholder='47"'
                            className="w-full px-2.5 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="ext-notes" className="block text-[11px] text-[#6A5A4E] mb-1">
                          Fit or Styling Notes
                        </label>
                        <input
                          id="ext-notes"
                          type="text"
                          value={reqForm.notes ?? ''}
                          onChange={(e) => setReqForm((p) => ({ ...p, notes: e.target.value }))}
                          placeholder="Preferred neckline, sleeve style, or occasion date..."
                          className="w-full px-3 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                        />
                      </div>

                      {reqSubmitError && (
                        <p className="text-xs text-red-700" role="alert">
                          {reqSubmitError}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={reqSubmitting}
                        className="w-full py-2.5 text-xs font-medium tracking-[0.06em] bg-[#2E221B] text-[#FAF7F2] hover:bg-[#47342A] transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {reqSubmitting ? 'Sending Request...' : 'Send Extended Size Request'}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Quantity + Actions */}
          {product.stockCount <= 0 && (
            <div className="mt-6 px-4 py-3 bg-[#F2ECE3] border border-[#8B5A2B]/35 text-xs text-[#2E221B]">
              <strong>Currently Out of Stock.</strong> You can still send a custom size or restock
              request above and Sufiya&apos;s atelier will reach out with availability.
            </div>
          )}

          <div className="mt-6 flex items-stretch gap-3">
            <div className="flex items-center border border-[#2E221B]/20 bg-white">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={product.stockCount <= 0}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-10 h-11 text-[#2E221B] hover:text-[#8B5A2B] disabled:opacity-40 cursor-pointer"
              >
                −
              </button>
              <span className="w-8 text-center text-sm tabular-nums text-[#2E221B]">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={product.stockCount <= 0}
                onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stockCount), 10, q + 1))}
                className="w-10 h-11 text-[#2E221B] hover:text-[#8B5A2B] disabled:opacity-40 cursor-pointer"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || product.stockCount <= 0}
              className="flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-medium tracking-[0.05em] text-[#FAF7F2] bg-[#2E221B] hover:bg-[#47342A] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {product.stockCount <= 0 ? (
                <span>Out of Stock</span>
              ) : addedFeedback ? (
                <>
                  <Check className="w-4 h-4" strokeWidth={2} />
                  <span>Added to Bag</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
                  <span>{submitting ? 'Adding...' : 'Add to Bag'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={isWishlisted ? 'Remove from saved pieces' : 'Save piece'}
              className={`w-12 flex items-center justify-center border transition-colors cursor-pointer ${
                isWishlisted
                  ? 'border-[#8B5A2B] bg-[#8B5A2B]/10 text-[#8B5A2B]'
                  : 'border-[#2E221B]/20 bg-white text-[#2E221B] hover:border-[#8B5A2B]'
              }`}
            >
              <Heart className="w-4 h-4" strokeWidth={1.6} fill={isWishlisted ? 'currentColor' : 'none'} />
            </button>
          </div>

          {/* Craftsmanship Details */}
          <dl className="mt-8 pt-6 border-t border-[#2E221B]/12 space-y-3.5 text-xs">
            <div className="flex justify-between gap-4">
              <dt className="text-[#847366]">Colorway</dt>
              <dd className="text-[#2E221B] flex items-center gap-2 text-right">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full border border-[#2E221B]/25"
                  style={{ backgroundColor: product.colorHex }}
                  aria-hidden="true"
                />
                {product.colorName}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#847366]">Material</dt>
              <dd className="text-[#2E221B] text-right">{product.fabric}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#847366]">Dispatch</dt>
              <dd className="text-[#2E221B] text-right">{product.deliveryEstimate}</dd>
            </div>
            <div className="pt-2 border-t border-[#2E221B]/10">
              <dt className="text-[#847366] mb-1">Craftsmanship</dt>
              <dd className="text-[#6A5A4E] leading-relaxed">{product.craftsmanship}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
