export type DepartmentId = 'lehengas' | 'salwar-suits' | 'palazzo-sets' | 'anarkalis';

export type Occasion = 'Bridal' | 'Festive' | 'Reception' | 'Sangeet' | 'Evening';

export type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'newest';

export const STANDARD_SIZES = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'Custom'] as const;

export interface SizeChartRow {
  size: 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'XXXL';
  bust: string;
  waist: string;
  hip: string;
  shoulder: string;
  length: string;
  sleeve: string;
}

export const SIZE_CHART: SizeChartRow[] = [
  { size: 'S', bust: '34"', waist: '28"', hip: '37"', shoulder: '14"', length: '42"', sleeve: '18"' },
  { size: 'M', bust: '36"', waist: '30"', hip: '39"', shoulder: '14.5"', length: '43"', sleeve: '18.5"' },
  { size: 'L', bust: '38"', waist: '32"', hip: '41"', shoulder: '15"', length: '44"', sleeve: '19"' },
  { size: 'XL', bust: '40"', waist: '34"', hip: '43"', shoulder: '15.5"', length: '45"', sleeve: '19.5"' },
  { size: 'XXL', bust: '42"', waist: '36"', hip: '45"', shoulder: '16"', length: '46"', sleeve: '20"' },
  { size: 'XXXL', bust: '44"', waist: '38"', hip: '47"', shoulder: '16.5"', length: '46.5"', sleeve: '20.5"' },
];

export interface DepartmentMeta {
  id: DepartmentId;
  name: string;
  tagline: string;
  description: string;
  heroImage: string;
  subcategories: string[];
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  department: DepartmentId;
  subcategory: string;
  occasion?: Occasion;
  price: number;
  compareAtPrice?: number;
  image?: string;
  imagePosition?: string;
  motif: 'lehenga' | 'salwar' | 'anarkali';
  colorName: string;
  colorHex: string;
  fabric: string;
  craftsmanship: string;
  description: string;
  deliveryEstimate: string;
  sizes: string[];
  allowCustomMeasurements: boolean;
  featured: boolean;
  isNew?: boolean;
  tag?: string;
  stockCount: number;
}

export interface CustomMeasurements {
  sizeRequired?: string;
  bust: string;
  waist: string;
  hip: string;
  shoulder?: string;
  sleeve?: string;
  length: string;
  notes?: string;
}

export interface BagItem {
  lineId: string;
  productId: string;
  size: string;
  quantity: number;
  customMeasurements?: CustomMeasurements;
  product: Product;
}

export interface BagSummary {
  items: BagItem[];
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  freeShippingThreshold: number;
  total: number;
}

export interface CheckoutFormInput {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  paymentMethod: 'COD' | 'Card on Delivery' | 'Bank Transfer';
  giftNote?: string;
}

export interface OrderRecord {
  id: string;
  createdAt: string;
  currency?: 'CAD' | 'INR';
  archivedAt?: string;
  archivedBy?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  status: 'Confirmed' | 'In Atelier Tailoring' | 'Dispatched' | 'Cancelled';
  customer: CheckoutFormInput;
  items: Array<{
    productId: string;
    name: string;
    department: DepartmentId;
    size: string;
    quantity: number;
    unitPrice: number;
    image?: string;
    motif: Product['motif'];
    customMeasurements?: CustomMeasurements;
  }>;
  subtotal: number;
  shippingFee: number;
  total: number;
}

export interface BespokeInquiryInput {
  designImage?: string;
  fullName: string;
  email: string;
  phone: string;
  garmentType: string;
  fabricPreference: string;
  preferredPalette: string;
  eventDate?: string;
  budgetRange: string;
  sizeRequired?: string;
  measurements?: CustomMeasurements;
  notes: string;
}

export interface BespokeInquiryRecord extends BespokeInquiryInput {
  hasPhoto?: boolean;
  id: string;
  createdAt: string;
  status: 'Consultation Scheduled' | 'Received' | 'Cancelled';
  cancelledAt?: string;
}

export interface FilterCriteria {
  category: DepartmentId | 'all';
  subcategory: string;
  occasion: Occasion | 'all';
  maxPrice: number | null;
  search: string;
  sort: SortOption;
}

export interface HeroMediaConfig {
  mode: 'image' | 'video';
  videoUrl: string;
  videoLabel: string;
  posterUrl: string;
  mobilePosterUrl: string;
  eyebrow: string;
  headline: string;
  subtitle: string;
  scrimOpacity: number;
  updatedAt: string;
}

export const FREE_SHIPPING_THRESHOLD = 250;
export const STANDARD_SHIPPING_FEE = 7.5;

export function formatCAD(amount:number, currency:'CAD'|'INR'='CAD'){
  return new Intl.NumberFormat('en-CA',{style:'currency',currency,currencyDisplay:'code'}).format(amount);
}

export function filterAndSortProducts(
  products: Product[],
  criteria: Partial<FilterCriteria>,
): Product[] {
  const category = criteria.category ?? 'all';
  const subcategory = (criteria.subcategory ?? '').trim().toLowerCase();
  const occasion = criteria.occasion ?? 'all';
  const maxPrice = typeof criteria.maxPrice === 'number' && criteria.maxPrice > 0 ? criteria.maxPrice : null;
  const search = (criteria.search ?? '').trim().toLowerCase();
  const sort = criteria.sort ?? 'featured';

  const filtered = products.filter((product) => {
    if (category !== 'all' && product.department !== category) return false;
    if (subcategory && product.subcategory.toLowerCase() !== subcategory) return false;
    if (occasion !== 'all' && product.occasion !== occasion) return false;
    if (maxPrice !== null && product.price > maxPrice) return false;
    if (search) {
      const haystack = `${product.name} ${product.department} ${product.subcategory} ${product.fabric} ${product.craftsmanship} ${product.colorName}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  if (sort === 'price_asc') {
    sorted.sort((a, b) => a.price - b.price);
  } else if (sort === 'price_desc') {
    sorted.sort((a, b) => b.price - a.price);
  } else if (sort === 'newest') {
    sorted.sort((a, b) => Number(Boolean(b.isNew)) - Number(Boolean(a.isNew)) || b.price - a.price);
  } else {
    sorted.sort((a, b) => Number(b.featured) - Number(a.featured) || Number(Boolean(b.image)) - Number(Boolean(a.image)));
  }

  return sorted;
}

export function calculateBagTotals(
  items: Array<{ price: number; quantity: number }>,
  freeThreshold = FREE_SHIPPING_THRESHOLD,
  flatShipping = STANDARD_SHIPPING_FEE,
): { itemCount: number; subtotal: number; shippingFee: number; total: number } {
  let itemCount = 0;
  let subtotal = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    const unit = Math.max(0, Number(item.price) || 0);
    itemCount += qty;
    subtotal += Math.round(unit * 100) * qty;
  }

  subtotal /= 100;
  const shippingFee = subtotal === 0 || subtotal >= freeThreshold ? 0 : flatShipping;
  return {
    itemCount,
    subtotal,
    shippingFee,
    total: (Math.round(subtotal*100)+Math.round(shippingFee*100))/100,
  };
}

export function getSubcategoriesForDepartment(
  departments: DepartmentMeta[],
  category: DepartmentId | 'all',
): string[] {
  if (category === 'all') {
    return departments.flatMap((d) => d.subcategories);
  }
  const found = departments.find((d) => d.id === category);
  return found ? found.subcategories : [];
}

export function validateCheckoutForm(input: Partial<CheckoutFormInput>): {
  valid: boolean;
  errors: Partial<Record<keyof CheckoutFormInput, string>>;
} {
  const errors: Partial<Record<keyof CheckoutFormInput, string>> = {};
  const fullName = (input.fullName ?? '').trim();
  const email = (input.email ?? '').trim();
  const phone = (input.phone ?? '').trim();
  const address = (input.address ?? '').trim();
  const city = (input.city ?? '').trim();
  const postalCode = (input.postalCode ?? '').trim();

  if (fullName.length < 2) errors.fullName = 'Enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.';
  if (phone.replace(/\D/g, '').length < 8) errors.phone = 'Enter a valid phone number.';
  if (address.length < 6) errors.address = 'Enter your complete delivery address.';
  if (city.length < 2) errors.city = 'Enter your city.';
  if (postalCode.length < 4) errors.postalCode = 'Enter a valid postal code.';

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateBespokeForm(input: Partial<BespokeInquiryInput>): {
  valid: boolean;
  errors: Partial<Record<keyof BespokeInquiryInput, string>>;
} {
  const errors: Partial<Record<keyof BespokeInquiryInput, string>> = {};
  const fullName = (input.fullName ?? '').trim();
  const email = (input.email ?? '').trim();
  const phone = (input.phone ?? '').trim();
  const garmentType = (input.garmentType ?? '').trim();
  const notes = (input.notes ?? '').trim();

  if (fullName.length < 2) errors.fullName = 'Enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.';
  if (phone.replace(/\D/g, '').length < 8) errors.phone = 'Enter a valid phone number.';
  const m=input.measurements;
  if(m && ([m.bust,m.waist,m.hip].some(v=>!v?.trim()) ||
    [m.bust,m.waist,m.hip,m.shoulder,m.sleeve,m.length].some(v=>v && (!/^\d{1,3}(?:\.\d{1,2})?$/.test(v)||Number(v)<=0||Number(v)>200)))){
    errors.measurements='Enter bust, waist and hips. Use positive inches up to 200 with at most two decimals.';
  }
  if (!garmentType) errors.garmentType = 'Select a garment silhouette.';
  if (notes.length < 10) errors.notes = 'Share a few details about embroidery, fit, or measurements.';

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface CustomSizeRequestInput {
  fullName: string;
  email: string;
  phone: string;
  sizeRequired: string;
  bust: string;
  waist: string;
  hip: string;
  shoulder?: string;
  sleeve?: string;
  length?: string;
  notes?: string;
}

export function validateCustomSizeRequest(input: Partial<CustomSizeRequestInput>): {
  valid: boolean;
  errors: Partial<Record<keyof CustomSizeRequestInput, string>>;
} {
  const errors: Partial<Record<keyof CustomSizeRequestInput, string>> = {};
  if ((input.fullName ?? '').trim().length < 2) errors.fullName = 'Enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((input.email ?? '').trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if ((input.phone ?? '').replace(/\D/g, '').length < 8) {
    errors.phone = 'Enter a valid phone number.';
  }
  if (!(input.sizeRequired ?? '').trim()) {
    errors.sizeRequired = 'Specify the size required (e.g. 4XL, 5XL, Custom).';
  }
  if (!(input.bust ?? '').trim()) errors.bust = 'Enter bust measurement.';
  if (!(input.waist ?? '').trim()) errors.waist = 'Enter waist measurement.';
  if (!(input.hip ?? '').trim()) errors.hip = 'Enter hip measurement.';

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateHeroVideoUrl(raw: string): { valid: boolean; error?: string; normalized: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }
  if (/^\/api\/media\/[a-zA-Z0-9._-]+\.(mp4|webm|mov)$/i.test(trimmed)) {
    return { valid: true, normalized: trimmed };
  }
  if (/^\/assets\/aistudio\/[a-zA-Z0-9._-]+\.(mp4|webm|mov)$/i.test(trimmed)) {
    return { valid: true, normalized: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, error: 'Video URL must use http:// or https://.', normalized: '' };
    }
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local')) {
      return {
        valid: false,
        error: 'Please enter a public video URL or upload a video file directly.',
        normalized: '',
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, error: 'Enter a valid video URL or upload an MP4/WebM file.', normalized: '' };
  }
}

export function isProductInStock(product: Pick<Product, 'stockCount'>): boolean {
  return Number.isFinite(product.stockCount) && product.stockCount > 0;
}

export function validateProductImageUrl(raw: string): { valid: boolean; error?: string; normalized: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }
  if (/^\/api\/product-media\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(trimmed)) {
    return { valid: true, normalized: trimmed };
  }
  if (/^\/assets\/[a-zA-Z0-9/_-]+\.(jpg|jpeg|png|webp)$/i.test(trimmed)) {
    return { valid: true, normalized: trimmed };
  }
  if (/^\/src\/assets\/[a-zA-Z0-9/_-]+\.(jpg|jpeg|png|webp)$/i.test(trimmed)) {
    return { valid: true, normalized: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { valid: false, error: 'Image URL must use https:// or be uploaded directly.', normalized: '' };
    }
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local')) {
      return { valid: false, error: 'Please use a public HTTPS image URL or upload an image file.', normalized: '' };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, error: 'Enter a valid image URL or upload a JPG/PNG/WebP image.', normalized: '' };
  }
}

export interface ProductInput {
  sizes?: string[];
  name: string;
  department: DepartmentId;
  subcategory: string;
  occasion?: Occasion;
  price: number;
  compareAtPrice?: number;
  image?: string;
  colorName: string;
  colorHex: string;
  fabric: string;
  craftsmanship?: string;
  description: string;
  deliveryEstimate?: string;
  stockCount: number;
  featured?: boolean;
  isNew?: boolean;
}

export function validateProductInput(input: Partial<ProductInput>): {
  valid: boolean;
  errors: Partial<Record<keyof ProductInput, string>>;
} {
  const errors: Partial<Record<keyof ProductInput, string>> = {};
  const validDepts = new Set<DepartmentId>(['lehengas', 'salwar-suits', 'palazzo-sets', 'anarkalis']);
  const validOccasions = new Set<Occasion>(['Bridal', 'Festive', 'Reception', 'Sangeet', 'Evening']);

  if (input.sizes && !input.sizes.length) errors.sizes='Select at least one available size.';
  if ((input.name ?? '').trim().length < 2) errors.name = 'Enter a product name.';
  if (!input.department || !validDepts.has(input.department)) errors.department = 'Choose a valid category.';
  if (!(input.subcategory ?? '').trim()) errors.subcategory = 'Enter a subcategory.';
  if (input.occasion && !validOccasions.has(input.occasion)) errors.occasion = 'Choose an occasion.';
  if (!Number.isFinite(input.price) || (input.price ?? 0) <= 0) errors.price = 'Enter a valid price above 0.';
  if (!Number.isFinite(input.stockCount) || (input.stockCount ?? -1) < 0) {
    errors.stockCount = 'Stock count must be 0 (out of stock) or higher.';
  }
  if ((input.fabric ?? '').trim().length < 2) errors.fabric = 'Specify the fabric.';
  if ((input.description ?? '').trim().length < 8) errors.description = 'Add a short description.';
  if (input.image) {
    const imgCheck = validateProductImageUrl(input.image);
    if (!imgCheck.valid) errors.image = imgCheck.error;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

