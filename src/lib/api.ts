import {apiFetch} from './session';
import type {
  BagSummary,
  BespokeInquiryInput,
  BespokeInquiryRecord,
  CheckoutFormInput,
  CustomMeasurements,
  DepartmentId,
  DepartmentMeta,
  HeroMediaConfig,
  Occasion,
  OrderRecord,
  Product,
  ProductInput,
  SortOption,
} from './catalog';

const SESSION_KEY = 'kb_guest_v2';
let temporarySession: string | undefined;
function getClientSessionId(): string {
  try {
    const existing = window.localStorage.getItem(SESSION_KEY);
    if (existing && /^[a-f0-9-]{36}$/i.test(existing)) return existing;
    const generated = crypto.randomUUID();
    window.localStorage.setItem(SESSION_KEY, generated);
    return generated;
  } catch {
    return temporarySession ??= crypto.randomUUID();
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('x-client-session', getClientSessionId());
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await apiFetch(path, { ...init, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = typeof data?.error === 'string' ? data.error : 'Unable to complete request.';
    const error = new Error(message) as Error & { fieldErrors?: Record<string, string> };
    if (data?.errors && typeof data.errors === 'object') {
      error.fieldErrors = data.errors as Record<string, string>;
    }
    throw error;
  }

  return data as T;
}

export interface CategoryWithCounts extends DepartmentMeta {
  count: number;
  subcategoryCounts: Array<{ name: string; count: number }>;
}

export function fetchCategories() {
  return apiRequest<{ totalCount: number; categories: CategoryWithCounts[] }>('/api/categories');
}

export function fetchProducts(params: {
  category?: DepartmentId | 'all';
  subcategory?: string;
  occasion?: Occasion | 'all';
  maxPrice?: number | null;
  search?: string;
  sort?: SortOption;
  featured?: boolean;
}) {
  const qs = new URLSearchParams();
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.subcategory) qs.set('subcategory', params.subcategory);
  if (params.occasion && params.occasion !== 'all') qs.set('occasion', params.occasion);
  if (params.maxPrice && params.maxPrice > 0) qs.set('maxPrice', String(params.maxPrice));
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.sort) qs.set('sort', params.sort);
  if (params.featured) qs.set('featured', 'true');
  const query = qs.toString();
  return apiRequest<{ count: number; products: Product[] }>(`/api/products${query ? `?${query}` : ''}`);
}

export function fetchBag() {
  return apiRequest<BagSummary>('/api/bag');
}

export function addItemToBag(payload: {
  productId: string;
  size: string;
  quantity: number;
  customMeasurements?: CustomMeasurements;
}) {
  return apiRequest<BagSummary>('/api/bag', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateBagQuantity(lineId: string, quantity: number) {
  return apiRequest<BagSummary>(`/api/bag/${encodeURIComponent(lineId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
}

export function removeBagItem(lineId: string) {
  return apiRequest<BagSummary>(`/api/bag/${encodeURIComponent(lineId)}`, {
    method: 'DELETE',
  });
}

export function fetchWishlist() {
  return apiRequest<{ productIds: string[] }>('/api/wishlist');
}

export function toggleWishlistItem(productId: string) {
  return apiRequest<{ productIds: string[] }>('/api/wishlist/toggle', {
    method: 'POST',
    body: JSON.stringify({ productId }),
  });
}

export function fetchOrders() {
  return apiRequest<{ orders: OrderRecord[] }>('/api/orders');
}

export function createOrder(payload: CheckoutFormInput) {
  return apiRequest<{ order: OrderRecord; bag: BagSummary }>('/api/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchInquiries() {
  return apiRequest<{ inquiries: BespokeInquiryRecord[] }>('/api/inquiries');
}

export function submitBespokeInquiry(payload: BespokeInquiryInput) {
  return apiRequest<{ inquiry: BespokeInquiryRecord }>('/api/inquiries', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function subscribeNewsletter(email: string) {
  return apiRequest<{ subscribed: boolean; message: string }>('/api/newsletter', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function fetchHeroMedia() {
  return apiRequest<{ heroMedia: HeroMediaConfig }>('/api/hero-media');
}

export function updateHeroMedia(payload: Partial<HeroMediaConfig>) {
  return apiRequest<{ heroMedia: HeroMediaConfig }>('/api/hero-media', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function uploadHeroVideo(file: File): Promise<{ heroMedia: HeroMediaConfig }> {
  const mimeType =
    file.type && ['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)
      ? file.type
      : /\.webm$/i.test(file.name)
      ? 'video/webm'
      : /\.mov$/i.test(file.name)
      ? 'video/quicktime'
      : 'video/mp4';

  const response = await apiFetch('/api/hero-media/upload', {
    method: 'POST',
    headers: {
      'x-client-session': getClientSessionId(),
      'Content-Type': mimeType,
      'x-file-name-encoded': encodeURIComponent(Array.from(file.name).slice(0, 255).join('')),
    },
    body: file,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Unable to upload video.');
  }
  return data as { heroMedia: HeroMediaConfig };
}

export function createProduct(payload: ProductInput) {
  return apiRequest<{ product: Product }>('/api/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateProduct(id: string, payload: Partial<ProductInput>) {
  return apiRequest<{ product: Product }>(`/api/products/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteProduct(id: string) {
  return apiRequest<{ deleted: boolean; id: string }>(`/api/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function uploadProductImage(file: File): Promise<{ imageUrl: string; filename: string }> {
  if(import.meta.env.PROD && file.size>4194304)throw Error('Choose a product photo up to 4 MB.');
  const mimeType =
    file.type && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
      ? file.type
      : /\.png$/i.test(file.name)
      ? 'image/png'
      : /\.webp$/i.test(file.name)
      ? 'image/webp'
      : 'image/jpeg';

  const response = await apiFetch('/api/products/upload-image', {
    method: 'POST',
    headers: {
      'x-client-session': getClientSessionId(),
      'Content-Type': mimeType,
    },
    body: file,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Unable to upload image.');
  }
  return data as { imageUrl: string; filename: string };
}
