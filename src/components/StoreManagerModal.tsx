import {useActionDialog,productAction} from './ActionDialog';
import {
  Check,
  FileText,
  Film,
  Image as ImageIcon,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  createProduct,
  deleteProduct,
  updateProduct,
  uploadProductImage,
} from '../lib/api';
import {
  formatCAD,
  STANDARD_SIZES,
  validateProductInput,
  type DepartmentId,
  type Occasion,
  type Product,
  type ProductInput,
} from '../lib/catalog';
import { DEPARTMENTS } from '../lib/seedData';

interface StoreManagerModalProps {
  open: boolean;
  initialProduct?: Product | 'new';
  products: Product[];
  onClose: () => void;
  onCatalogChanged: () => Promise<void>;
  onOpenHeroVideo: () => void;
}

const OCCASIONS: Occasion[] = ['Bridal', 'Festive', 'Reception', 'Sangeet', 'Evening'];

const EMPTY_FORM: ProductInput = {
  name: '',
  department: 'salwar-suits',
  subcategory: 'Banarasi Silk',
  occasion: 'Festive',
  price: 0,
  sizes: [...STANDARD_SIZES],
  compareAtPrice: undefined,
  image: '',
  colorName: 'Warm Saffron & Ivory',
  colorHex: '#C96F3B',
  fabric: 'Handwoven Silk',
  craftsmanship: 'Hand-finished zari and antique bronze detailing.',
  description: '',
  deliveryEstimate: 'Ships in 5–7 business days',
  stockCount: 5,
  featured: false,
  isNew: true,
};

export function StoreManagerModal({
  open,
  initialProduct,
  products,
  onClose,
  onCatalogChanged,
  onOpenHeroVideo,
}: StoreManagerModalProps) {
  const {ask,dialog}=useActionDialog();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<'list' | 'form'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof ProductInput, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open) return;
    setTab('list');
    setEditingId(null);
    setConfirmDeleteId(null);
    setSubmitError('');
    setNotice('');
    setErrors({});
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);



  const currentDept = DEPARTMENTS.find((d) => d.id === form.department) ?? DEPARTMENTS[0];

  const openAddForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setSubmitError('');
    setNotice('');
    setTab('form');
  };

  const openEditForm = (product: Product) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      department: product.department,
      subcategory: product.subcategory,
      occasion: product.occasion,
      price: product.price,
      sizes: [...product.sizes],
      compareAtPrice: product.compareAtPrice,
      image: product.image ?? '',
      colorName: product.colorName,
      colorHex: product.colorHex,
      fabric: product.fabric,
      craftsmanship: product.craftsmanship,
      description: product.description,
      deliveryEstimate: product.deliveryEstimate,
      stockCount: product.stockCount,
      featured: product.featured,
      isNew: product.isNew,
    });
    setErrors({});
    setSubmitError('');
    setNotice('');
    setTab('form');
  };

  useEffect(()=>{
    if(!open || !initialProduct)return;
    if(initialProduct==='new')openAddForm();
    else openEditForm(initialProduct);
  },[open,initialProduct]);

  if(!open)return null;

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setSubmitError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
      setSubmitError('Please choose a JPG, PNG, or WebP image file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setSubmitError('Product image must be under 10 MB.');
      return;
    }

    setUploading(true);
    try {
      const res = await uploadProductImage(file);
      setForm((prev) => ({ ...prev, image: res.imageUrl }));
      setNotice('Image uploaded and ready to save.');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateProductInput(form);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    setSubmitError('');
    setSaving(true);
    try {
      if (editingId) {
        await updateProduct(editingId, form);
        setNotice(`Updated "${form.name}".`);
      } else {
        await createProduct(form);
        setNotice(`Added "${form.name}" to your storefront.`);
      }
      await onCatalogChanged();
      if(initialProduct)onClose();
      setTab('list');
      setEditingId(null);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStock = async (product: Product) => {
    setBusyId(product.id);
    setSubmitError('');
    try {
      const raw=await ask(productAction(product));
      if(raw===null)return;
      const nextStock=Number(raw);
      if(!Number.isInteger(nextStock)||nextStock<(product.stockCount>0?0:1))throw new Error('Enter a valid quantity.');
      await updateProduct(product.id, { stockCount: nextStock });
      await onCatalogChanged();
      setNotice(
        nextStock === 0
          ? `"${product.name}" marked Out of Stock.`
          : `"${product.name}" restored to In Stock (${nextStock} pcs).`,
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to update stock status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (product: Product) => {
    setBusyId(product.id);
    setSubmitError('');
    try {
      await deleteProduct(product.id);
      setConfirmDeleteId(null);
      await onCatalogChanged();
      setNotice(`Deleted "${product.name}".`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to delete product.');
    } finally {
      setBusyId(null);
    }
  };

  const outOfStockCount = products.filter((p) => p.stockCount <= 0).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#231914]/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="store-manager-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {dialog}
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#FAF7F2] border border-[#2E221B]/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 px-6 sm:px-8 pt-6 pb-4 border-b border-[#2E221B]/12 bg-[#F4EDE4]">
          <div>
            <p className="text-[11px] tracking-[0.22em] text-[#8B5A2B] mb-1">
              KB by Sufiya · Owner Tools
            </p>
            <h2
              id="store-manager-title"
              className="font-display text-3xl font-normal text-[#2E221B] leading-tight"
            >
              Manage Store &amp; Inventory
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {!initialProduct && <><a
              href="/api/guide-pdf"
              download="KB-by-Sufiya-Store-Management-Guide.pdf"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#8B5A2B]/45 text-[#8B5A2B] bg-white hover:bg-[#8B5A2B] hover:text-[#FAF7F2] transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>PDF Guide</span>
            </a>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenHeroVideo();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#2E221B]/20 text-[#2E221B] bg-white hover:border-[#8B5A2B] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Film className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Hero Video</span>
            </button></>}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close store manager"
              className="p-2 text-[#6A5A4E] hover:text-[#2E221B] cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* Sub-nav bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 sm:px-8 py-3 border-b border-[#2E221B]/10 bg-[#FAF7F2]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('list')}
              className={`px-3.5 py-2 text-xs border transition-colors cursor-pointer ${
                tab === 'list'
                  ? 'bg-[#2E221B] text-[#FAF7F2] border-[#2E221B]'
                  : 'bg-white text-[#6A5A4E] border-[#2E221B]/18 hover:border-[#2E221B]/40'
              }`}
            >
              All Products ({products.length})
            </button>
            <button
              type="button"
              onClick={openAddForm}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border transition-colors cursor-pointer ${
                tab === 'form' && !editingId
                  ? 'bg-[#2E221B] text-[#FAF7F2] border-[#2E221B]'
                  : 'bg-white text-[#6A5A4E] border-[#2E221B]/18 hover:border-[#8B5A2B]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.7} />
              <span>Add Product</span>
            </button>
          </div>
          <p className="text-[11px] text-[#847366] tabular-nums">
            {products.length - outOfStockCount} in stock · {outOfStockCount} out of stock
          </p>
        </div>

        {/* Feedback */}
        {(notice || submitError) && (
          <div className="px-6 sm:px-8 pt-3">
            {notice && (
              <p role="status" className="px-4 py-2 text-xs text-[#2E221B] bg-[#F2ECE3] border border-[#8B5A2B]/30">
                {notice}
              </p>
            )}
            {submitError && (
              <p role="alert" className="px-4 py-2 text-xs text-red-800 bg-red-50 border border-red-200 mt-2">
                {submitError}
              </p>
            )}
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-5">
          {tab === 'list' ? (
            <div className="space-y-3">
              {products.map((product) => {
                const isOos = product.stockCount <= 0;
                const busy = busyId === product.id;
                return (
                  <div
                    key={product.id}
                    className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 bg-white border border-[#2E221B]/12"
                  >
                    <div className="flex items-center gap-3.5 flex-1 min-w-0">
                      <div className="w-12 h-16 shrink-0 bg-[#EFE7DC] overflow-hidden flex items-center justify-center">
                        {product.image ? (
                          <img
                            src={product.image}
                            alt={product.name}
                            className={`w-full h-full object-cover ${isOos ? 'opacity-55 grayscale' : ''}`}
                          />
                        ) : (
                          <ImageIcon className="w-4 h-4 text-[#847366]" strokeWidth={1.5} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-lg text-[#2E221B] truncate leading-snug">
                          {product.name}
                        </p>
                        <p className="text-[11px] text-[#847366] truncate">
                          {product.subcategory} · {formatCAD(product.price)} ·{' '}
                          <span className={isOos ? 'text-red-700 font-medium' : 'text-[#2E221B]'}>
                            {isOos ? 'Out of Stock' : `${product.stockCount} in stock`}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleStock(product)}
                        className={`px-3 py-1.5 text-[11px] border transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                          isOos
                            ? 'border-[#8B5A2B] text-[#8B5A2B] bg-[#FAF7F2] hover:bg-[#8B5A2B] hover:text-[#FAF7F2]'
                            : 'border-[#2E221B]/20 text-[#2E221B] bg-[#F2ECE3] hover:bg-[#2E221B] hover:text-[#FAF7F2]'
                        }`}
                      >
                        {isOos ? 'Mark In Stock' : 'Mark Out of Stock'}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditForm(product)}
                        aria-label={`Edit ${product.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] border border-[#2E221B]/20 text-[#2E221B] hover:border-[#8B5A2B] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" strokeWidth={1.6} />
                        <span>Edit</span>
                      </button>

                      {confirmDeleteId === product.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDelete(product)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] bg-red-700 text-white hover:bg-red-800 cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            <span>Confirm</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 text-[11px] text-[#6A5A4E] border border-[#2E221B]/18 cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(product.id)}
                          aria-label={`Delete ${product.name}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" strokeWidth={1.6} />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <p className="text-xs text-[#6A5A4E]">
                {editingId
                  ? 'Update the garment details, photo, or stock count (set stock to 0 to mark Out of Stock).'
                  : 'Choose the sizes available for this garment. Enter zero stock to mark it sold out.'}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pm-name" className="block text-xs text-[#2E221B] font-medium mb-1">
                    Product Name *
                  </label>
                  <input
                    id="pm-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Saffron Wedding Zari Suit"
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  />
                  {errors.name && <p className="mt-0.5 text-[11px] text-red-700">{errors.name}</p>}
                </div>

                <div>
                  <label htmlFor="pm-dept" className="block text-xs text-[#2E221B] font-medium mb-1">
                    Category *
                  </label>
                  <select
                    id="pm-dept"
                    value={form.department}
                    onChange={(e) => {
                      const dept = e.target.value as DepartmentId;
                      const meta = DEPARTMENTS.find((d) => d.id === dept);
                      setForm((p) => ({
                        ...p,
                        department: dept,
                        subcategory: meta?.subcategories[0] ?? p.subcategory,
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pm-sub" className="block text-xs text-[#2E221B] font-medium mb-1">
                    Subcategory *
                  </label>
                  <select
                    id="pm-sub"
                    value={form.subcategory}
                    onChange={(e) => setForm((p) => ({ ...p, subcategory: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  >
                    {currentDept.subcategories.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pm-occ" className="block text-xs text-[#2E221B] font-medium mb-1">
                    Occasion *
                  </label>
                  <select
                    id="pm-occ"
                    value={form.occasion}
                    onChange={(e) => setForm((p) => ({ ...p, occasion: e.target.value as Occasion }))}
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  >
                    {OCCASIONS.map((occ) => (
                      <option key={occ} value={occ}>
                        {occ}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pm-price" className="block text-xs text-[#2E221B] font-medium mb-1">
                    Price (CAD) *
                  </label>
                  <input
                    id="pm-price"
                    type="number"
                    min="0.01" step="0.01"
                    value={form.price}
                    onChange={(e) => setForm((p) => ({ ...p, price: Number(e.target.value) }))}
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none tabular-nums"
                  />
                  {errors.price && <p className="mt-0.5 text-[11px] text-red-700">{errors.price}</p>}
                </div>

                <div>
                  <label htmlFor="pm-stock" className="block text-xs text-[#2E221B] font-medium mb-1">
                    Stock Count (0 = Out of Stock) *
                  </label>
                  <input
                    id="pm-stock"
                    type="number"
                    min={0}
                    value={form.stockCount}
                    onChange={(e) => setForm((p) => ({ ...p, stockCount: Number(e.target.value) }))}
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none tabular-nums"
                  />
                  {errors.stockCount && <p className="mt-0.5 text-[11px] text-red-700">{errors.stockCount}</p>}
                </div>

                <div>
                  <label htmlFor="pm-fabric" className="block text-xs text-[#2E221B] font-medium mb-1">
                    Fabric / Material *
                  </label>
                  <input
                    id="pm-fabric"
                    type="text"
                    value={form.fabric}
                    onChange={(e) => setForm((p) => ({ ...p, fabric: e.target.value }))}
                    placeholder="e.g. Pure Organza & Silk"
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  />
                  {errors.fabric && <p className="mt-0.5 text-[11px] text-red-700">{errors.fabric}</p>}
                </div>

                <div>
                  <label htmlFor="pm-color" className="block text-xs text-[#2E221B] font-medium mb-1">
                    Colorway Name
                  </label>
                  <input
                    id="pm-color"
                    type="text"
                    value={form.colorName}
                    onChange={(e) => setForm((p) => ({ ...p, colorName: e.target.value }))}
                    placeholder="e.g. Saffron & Ivory"
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                  />
                </div>
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Available sizes *</legend>
                <div className="flex flex-wrap gap-2">
                  {STANDARD_SIZES.map(size=>{
                    const selected=form.sizes?.includes(size)??false;
                    return <button key={size} type="button" aria-pressed={selected}
                      className={'px-4 py-2 rounded border text-xs '+(selected?'bg-[#38261b] text-white':'bg-white text-[#38261b]')}
                      onClick={()=>setForm(prev=>({...prev,sizes: selected ? prev.sizes?.filter(s=>s!==size) : [...(prev.sizes??[]),size]}))}>
                      {size}
                    </button>
                  })}
                </div>
                <p className="text-xs text-[#746555]">Stock is shared across selected sizes.</p>
                {errors.sizes && <p role="alert" className="text-xs text-red-800">{errors.sizes}</p>}
              </fieldset>
              {form.image && <div className="flex items-center gap-4">
                <img src={form.image} alt="Product preview" className="h-28 w-20 object-cover rounded"/>
                <button type="button" className="text-xs underline" onClick={()=>setForm(prev=>({...prev,image:''}))}>Remove photo</button>
              </div>}
              {/* Image Upload or URL */}
              <div className="p-4 bg-[#F2ECE3]/75 border border-[#2E221B]/12 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#2E221B]">Product Image</p>
                    <p className="text-[11px] text-[#6A5A4E]">
                      Upload JPG, PNG or WebP (10 MB max) to the database. HTTPS links store the URL only.
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                    onChange={handleImageFile}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs bg-[#2E221B] text-[#FAF7F2] hover:bg-[#47342A] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>{uploading ? 'Uploading...' : 'Upload Photo'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={form.image ?? ''}
                  onChange={(e) => setForm((p) => ({ ...p, image: e.target.value }))}
                  placeholder="https://example.com/product.jpg (or leave blank for atelier plate)"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                />
                {errors.image && <p className="text-[11px] text-red-700">{errors.image}</p>}
              </div>

              <div>
                <label htmlFor="pm-desc" className="block text-xs text-[#2E221B] font-medium mb-1">
                  Description *
                </label>
                <textarea
                  id="pm-desc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Describe the silhouette, embroidery, dupatta, and styling notes..."
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
                />
                {errors.description && <p className="mt-0.5 text-[11px] text-red-700">{errors.description}</p>}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#2E221B]/10">
                <button
                  type="button"
                  onClick={() => setTab('list')}
                  className="px-4 py-2.5 text-xs text-[#6A5A4E] border border-[#2E221B]/18 hover:border-[#2E221B]/40 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="px-6 py-2.5 text-xs font-medium tracking-[0.06em] bg-[#2E221B] text-[#FAF7F2] hover:bg-[#47342A] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Product'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
