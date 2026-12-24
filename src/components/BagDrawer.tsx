import { ArrowLeft, CheckCircle2, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  formatCAD,
  validateCheckoutForm,
  type BagSummary,
  type CheckoutFormInput,
  type OrderRecord,
} from '../lib/catalog';
import { AtelierPlate } from './AtelierPlate';

interface BagDrawerProps {
  open: boolean;
  bag: BagSummary;
  orders: OrderRecord[];
  onClose: () => void;
  onUpdateQty: (lineId: string, quantity: number) => Promise<void>;
  onRemoveItem: (lineId: string) => Promise<void>;
  onPlaceOrder: (payload: CheckoutFormInput) => Promise<OrderRecord>;
}

const EMPTY_FORM: CheckoutFormInput = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  postalCode: '',
  paymentMethod: 'COD',
  giftNote: '',
};

export function BagDrawer({
  open,
  bag,
  orders,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder,
}: BagDrawerProps) {
  const [view, setView] = useState<'bag' | 'checkout' | 'receipt' | 'orders'>('bag');
  const [form, setForm] = useState<CheckoutFormInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof CheckoutFormInput, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [latestOrder, setLatestOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open && view === 'checkout' && bag.items.length === 0) {
      setView('bag');
    }
  }, [open, view, bag.items.length]);

  if (!open) return null;

  const remainingForFree = Math.max(0, bag.freeShippingThreshold - bag.subtotal);

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateCheckoutForm(form);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    setSubmitError('');
    setSubmitting(true);
    try {
      const order = await onPlaceOrder(form);
      setLatestOrder(order);
      setForm(EMPTY_FORM);
      setView('receipt');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
    >
      <div
        className="absolute inset-0 bg-[#231914]/55 animate-overlay-fade"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md h-full bg-[#FAF7F2] border-l border-[#2E221B]/14 flex flex-col animate-drawer-right shadow-2xl">
        <div className="px-6 py-5 border-b border-[#2E221B]/12 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {view !== 'bag' && (
              <button
                type="button"
                onClick={() => setView('bag')}
                aria-label="Back to shopping bag"
                className="w-8 h-8 flex items-center justify-center text-[#6A5A4E] hover:text-[#2E221B] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={1.7} />
              </button>
            )}
            <h2 className="font-display text-2xl font-normal text-[#2E221B]">
              {view === 'bag' && `Shopping Bag (${bag.itemCount})`}
              {view === 'checkout' && 'Delivery Details'}
              {view === 'receipt' && 'Order Confirmed'}
              {view === 'orders' && `Order History (${orders.length})`}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="w-10 h-10 -mr-2 flex items-center justify-center text-[#6A5A4E] hover:text-[#2E221B] cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.6} />
          </button>
        </div>

        {(view === 'bag' || view === 'orders') && orders.length > 0 && (
          <div className="px-6 pt-3 flex gap-5 border-b border-[#2E221B]/10 text-xs">
            <button
              type="button"
              onClick={() => setView('bag')}
              className={`pb-3 border-b transition-colors cursor-pointer ${
                view === 'bag'
                  ? 'border-[#8B5A2B] text-[#2E221B] font-medium'
                  : 'border-transparent text-[#847366] hover:text-[#2E221B]'
              }`}
            >
              Bag ({bag.itemCount})
            </button>
            <button
              type="button"
              onClick={() => setView('orders')}
              className={`pb-3 border-b transition-colors cursor-pointer ${
                view === 'orders'
                  ? 'border-[#8B5A2B] text-[#2E221B] font-medium'
                  : 'border-transparent text-[#847366] hover:text-[#2E221B]'
              }`}
            >
              Orders ({orders.length})
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {view === 'bag' && (
            <>
              {bag.items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16">
                  <ShoppingBag className="w-10 h-10 text-[#8B5A2B]/55 mb-4" strokeWidth={1.25} />
                  <p className="font-display text-2xl text-[#2E221B]">Your bag is empty</p>
                  <p className="mt-2 text-xs text-[#6A5A4E] max-w-xs leading-relaxed">
                    Explore our bridal lehengas, silk salwar suits, palazzo sets, and Anarkali
                    gowns tailored in sizes S–XXXL and custom fits.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-6 px-6 py-2.5 text-xs tracking-[0.08em] text-[#FAF7F2] bg-[#2E221B] hover:bg-[#47342A] transition-colors cursor-pointer"
                  >
                    Continue Browsing
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  <p className="text-xs text-[#6A5A4E] pb-3 border-b border-[#2E221B]/10">
                    {remainingForFree > 0
                      ? `Add ${formatCAD(remainingForFree)} more for complimentary insured shipping.`
                      : 'Complimentary insured shipping unlocked for this order.'}
                  </p>

                  {bag.items.map((item) => (
                    <div
                      key={item.lineId}
                      className="flex gap-4 pb-5 border-b border-[#2E221B]/10"
                    >
                      <div className="w-20 h-24 shrink-0 overflow-hidden bg-[#EFE7DC]">
                        {item.product.image ? (
                          <img
                            src={item.product.image}
                            alt={item.product.name}
                            referrerPolicy="no-referrer"
                            className={`w-full h-full object-cover ${
                              item.product.imagePosition ?? 'object-center'
                            }`}
                          />
                        ) : (
                          <AtelierPlate
                            motif={item.product.motif}
                            colorName={item.product.colorName}
                            colorHex={item.product.colorHex}
                            subcategory={item.product.subcategory}
                            title={item.product.name}
                            className="p-1"
                          />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display text-lg leading-snug text-[#2E221B] line-clamp-2">
                            {item.product.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.lineId)}
                            aria-label={`Remove ${item.product.name} from bag`}
                            className="p-1 text-[#847366] hover:text-red-700 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                          </button>
                        </div>

                        <p className="mt-1 text-[11px] text-[#847366]">
                          Size: {item.size}
                          {item.size === 'Custom' && item.customMeasurements?.sizeRequired
                            ? ` (${item.customMeasurements.sizeRequired})`
                            : ''}
                          {item.size === 'Custom' && item.customMeasurements?.bust
                            ? ` · Bust ${item.customMeasurements.bust} / Waist ${item.customMeasurements.waist}`
                            : ''}
                        </p>

                        <div className="mt-auto pt-3 flex items-center justify-between">
                          <div className="flex items-center border border-[#2E221B]/20 bg-white">
                            <button
                              type="button"
                              aria-label={`Decrease quantity for ${item.product.name}`}
                              onClick={() => onUpdateQty(item.lineId, item.quantity - 1)}
                              className="w-8 h-8 text-xs text-[#2E221B] hover:text-[#8B5A2B] cursor-pointer"
                            >
                              −
                            </button>
                            <span className="w-7 text-center text-xs tabular-nums text-[#2E221B]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity for ${item.product.name}`}
                              onClick={() => onUpdateQty(item.lineId, item.quantity + 1)}
                              className="w-8 h-8 text-xs text-[#2E221B] hover:text-[#8B5A2B] cursor-pointer"
                            >
                              +
                            </button>
                          </div>

                          <span className="text-sm font-medium text-[#2E221B] tabular-nums">
                            {formatCAD(item.product.price * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {view === 'checkout' && (
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              <div>
                <label htmlFor="co-name" className="block text-xs text-[#6A5A4E] mb-1.5">
                  Full Name *
                </label>
                <input
                  id="co-name"
                  type="text"
                  value={form.fullName}
                  onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                />
                {errors.fullName && <p className="mt-1 text-xs text-red-700">{errors.fullName}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="co-email" className="block text-xs text-[#6A5A4E] mb-1.5">
                    Email *
                  </label>
                  <input
                    id="co-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  />
                  {errors.email && <p className="mt-1 text-xs text-red-700">{errors.email}</p>}
                </div>
                <div>
                  <label htmlFor="co-phone" className="block text-xs text-[#6A5A4E] mb-1.5">
                    Phone *
                  </label>
                  <input
                    id="co-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  />
                  {errors.phone && <p className="mt-1 text-xs text-red-700">{errors.phone}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="co-address" className="block text-xs text-[#6A5A4E] mb-1.5">
                  Delivery Address *
                </label>
                <textarea
                  id="co-address"
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                />
                {errors.address && <p className="mt-1 text-xs text-red-700">{errors.address}</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="co-city" className="block text-xs text-[#6A5A4E] mb-1.5">
                    City *
                  </label>
                  <input
                    id="co-city"
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  />
                  {errors.city && <p className="mt-1 text-xs text-red-700">{errors.city}</p>}
                </div>
                <div>
                  <label htmlFor="co-postal" className="block text-xs text-[#6A5A4E] mb-1.5">
                    Postal Code *
                  </label>
                  <input
                    id="co-postal"
                    type="text"
                    value={form.postalCode}
                    onChange={(e) => setForm((p) => ({ ...p, postalCode: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  />
                  {errors.postalCode && (
                    <p className="mt-1 text-xs text-red-700">{errors.postalCode}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="co-payment" className="block text-xs text-[#6A5A4E] mb-1.5">
                  Payment Method
                </label>
                <select
                  id="co-payment"
                  value={form.paymentMethod}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      paymentMethod: e.target.value as CheckoutFormInput['paymentMethod'],
                    }))
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                >
                  <option value="COD">Cash on Delivery</option>
                  <option value="Card on Delivery">Card on Delivery</option>
                  <option value="Bank Transfer">Private Bank Transfer</option>
                </select>
              </div>

              <div>
                <label htmlFor="co-note" className="block text-xs text-[#6A5A4E] mb-1.5">
                  Gift Box Message (Optional)
                </label>
                <input
                  id="co-note"
                  type="text"
                  value={form.giftNote ?? ''}
                  onChange={(e) => setForm((p) => ({ ...p, giftNote: e.target.value }))}
                  placeholder="Complimentary calligraphic card included"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                />
              </div>

              {submitError && (
                <p className="text-xs text-red-700" role="alert">
                  {submitError}
                </p>
              )}
            </form>
          )}

          {view === 'receipt' && latestOrder && (
            <div className="space-y-6 py-4">
              <div className="flex flex-col items-center text-center pb-6 border-b border-[#2E221B]/12">
                <CheckCircle2 className="w-11 h-11 text-[#8B5A2B] mb-3" strokeWidth={1.4} />
                <p className="text-xs tracking-[0.18em] text-[#8B5A2B]">
                  Order {latestOrder.id} Confirmed
                </p>
                <h3 className="mt-2 font-display text-3xl text-[#2E221B]">
                  Thank you, {latestOrder.customer.fullName.split(' ')[0]}
                </h3>
                <p className="mt-2 text-xs text-[#6A5A4E] leading-relaxed max-w-xs">
                  Status: {latestOrder.status}. A confirmation has been prepared for{' '}
                  {latestOrder.customer.email}.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                {latestOrder.items.map((item, idx) => (
                  <div
                    key={`${item.productId}-${idx}`}
                    className="flex justify-between gap-3 pb-2.5 border-b border-[#2E221B]/10"
                  >
                    <div>
                      <p className="text-[#2E221B]">{item.name}</p>
                      <p className="text-[#847366]">
                        {item.size} · Qty {item.quantity}
                      </p>
                    </div>
                    <span className="text-[#2E221B] tabular-nums">
                      {formatCAD(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 space-y-2 text-xs">
                <div className="flex justify-between text-[#6A5A4E]">
                  <span>Payment</span>
                  <span>{latestOrder.customer.paymentMethod}</span>
                </div>
                <div className="flex justify-between text-sm font-medium text-[#2E221B] pt-2 border-t border-[#2E221B]/14">
                  <span>Total</span>
                  <span className="text-[#8B5A2B] tabular-nums">{formatCAD(latestOrder.total)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setView('orders')}
                className="w-full py-3 text-xs tracking-[0.08em] text-[#2E221B] border border-[#2E221B]/25 hover:bg-[#F2ECE3] transition-colors cursor-pointer"
              >
                View Order History
              </button>
            </div>
          )}

          {view === 'orders' && (
            <div className="space-y-4">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="p-4 bg-[#F2ECE3]/75 border border-[#2E221B]/12 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#8B5A2B] font-medium tabular-nums">{order.id}</span>
                    <span className="text-[#6A5A4E]">{order.status}</span>
                  </div>
                  <p className="text-xs text-[#847366]">
                    {order.items.length} piece{order.items.length > 1 ? 's' : ''} ·{' '}
                    {order.customer.city} · {order.customer.paymentMethod}
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-[#2E221B]/10 text-xs">
                    <span className="text-[#847366]">
                      {new Date(order.createdAt).toLocaleDateString('en-CA', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    <span className="text-[#2E221B] font-medium tabular-nums">
                      {formatCAD(order.total,order.currency ?? 'INR')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {(view === 'bag' || view === 'checkout') && bag.items.length > 0 && (
          <div className="px-6 py-5 bg-[#F2ECE3] border-t border-[#2E221B]/12 space-y-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#6A5A4E]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCAD(bag.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#6A5A4E]">
                <span>Shipping</span>
                <span className="tabular-nums">
                  {bag.shippingFee === 0 ? 'Complimentary' : formatCAD(bag.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-medium text-[#2E221B] pt-2 border-t border-[#2E221B]/12">
                <span>Total</span>
                <span className="text-[#2E221B] tabular-nums">{formatCAD(bag.total)}</span>
              </div>
            </div>

            {view === 'bag' ? (
              <button
                type="button"
                onClick={() => setView('checkout')}
                className="w-full py-3.5 text-sm font-medium tracking-[0.06em] text-[#FAF7F2] bg-[#2E221B] hover:bg-[#47342A] transition-colors cursor-pointer"
              >
                Proceed to Checkout
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="w-full py-3.5 text-sm font-medium tracking-[0.06em] text-[#FAF7F2] bg-[#2E221B] hover:bg-[#47342A] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? 'Confirming Order...' : `Place Order · ${formatCAD(bag.total)}`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
