import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BagDrawer } from './components/BagDrawer';
import { BespokeAtelierSection } from './components/BespokeAtelierSection';
import { CategorySidebar } from './components/CategorySidebar';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { HeroVideoModal } from './components/HeroVideoModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { StoreManagerModal } from './components/StoreManagerModal';
import { WishlistDrawer } from './components/WishlistDrawer';
import {
  addItemToBag,
  createOrder,
  fetchBag,
  fetchHeroMedia,
  fetchInquiries,
  fetchOrders,
  fetchProducts,
  fetchWishlist,
  removeBagItem,
  submitBespokeInquiry,
  toggleWishlistItem,
  updateBagQuantity,
  updateHeroMedia,
} from './lib/api';
import {
  FREE_SHIPPING_THRESHOLD,
  type BagSummary,
  type BespokeInquiryInput,
  type BespokeInquiryRecord,
  type CheckoutFormInput,
  type CustomMeasurements,
  type HeroMediaConfig,
  type OrderRecord,
  type Product,
  type SortOption,
} from './lib/catalog';

const EMPTY_BAG: BagSummary = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  shippingFee: 0,
  freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
  total: 0,
};

const DEFAULT_HERO_MEDIA: HeroMediaConfig = {
  mode: 'video',
  videoUrl:
    '/assets/aistudio/Wedding_outfit_of_the_day__trending__trendingreels____fyp__reelkarofeelkaro__suit_349267bb.mp4',
  videoLabel: 'Wedding Suit Campaign Reel',
  posterUrl: '',
  mobilePosterUrl: '',
  eyebrow: 'Chapter I · Bridal Edit',
  headline: 'KB by Sufiya',
  subtitle: 'a beginning shaped by artistry, detail, and timeless craft.',
  scrimOpacity: 0.14,
  updatedAt: new Date(0).toISOString(),
};

export default function App({collections=false}:{collections?:boolean}) {
  const catalogSectionRef = useRef<HTMLElement | null>(null);

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [bag, setBag] = useState<BagSummary>(EMPTY_BAG);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [inquiries, setInquiries] = useState<BespokeInquiryRecord[]>([]);
  const [heroMedia, setHeroMedia] = useState<HeroMediaConfig>(DEFAULT_HERO_MEDIA);

  const [selectedMaxPrice, setSelectedMaxPrice] = useState<number | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('featured');

  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [heroVideoOpen, setHeroVideoOpen] = useState(false);
  const [storeManagerOpen, setStoreManagerOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((current) => (current === msg ? '' : current));
    }, 2800);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchProducts({}),
      fetchBag(),
      fetchWishlist(),
      fetchOrders().catch(()=>({orders:[]})),
      fetchInquiries().catch(()=>({inquiries:[]})),
      fetchHeroMedia().catch(() => ({ heroMedia: DEFAULT_HERO_MEDIA })),
    ])
      .then(([prodRes, bagRes, wishRes, orderRes, inqRes, heroRes]) => {
        if (!active) return;
        setAllProducts(prodRes.products);
        setProducts(prodRes.products);
        setBag(bagRes);
        setWishlistIds(wishRes.productIds);
        setOrders(orderRes.orders);
        setInquiries(inqRes.inquiries);
        setHeroMedia(heroRes.heroMedia);
        setLoadingCatalog(false);
      })
      .catch(() => {
        if (!active) return;
        setCatalogError('Unable to reach the boutique catalog right now. Please try refreshing.');
        setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchProducts({
      maxPrice: selectedMaxPrice,
      search: debouncedSearch,
      sort: sortOption,
    })
      .then((res) => {
        if (!active) return;
        setProducts(res.products);
        setCatalogError('');
      })
      .catch(() => {
        if (!active) return;
        setCatalogError('Failed to filter collection.');
      });
    return () => {
      active = false;
    };
  }, [selectedMaxPrice, debouncedSearch, sortOption]);

  const scrollToCatalog = useCallback(() => {
    catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleResetFilters = useCallback(() => {
    setSelectedMaxPrice(null);
    setSearchInput('');
    setDebouncedSearch('');
    setSortOption('featured');
  }, []);

  const handleAddToBag = useCallback(
    async (payload: {
      productId: string;
      size: string;
      quantity: number;
      customMeasurements?: CustomMeasurements;
    }) => {
      const updated = await addItemToBag(payload);
      setBag(updated);
      showToast('Added to your shopping bag');
    },
    [showToast],
  );

  const handleQuickAdd = useCallback(
    async (product: Product) => {
      if(product.sizes.every(size=>size==='Custom')){
        setActiveProduct(product);
        return;
      }
      const defaultSize =
        product.sizes.find((s) => s === 'M') ??
        product.sizes.find((s) => s !== 'Custom') ??
        product.sizes[0] ??
        'M';
      try {
        const updated = await addItemToBag({
          productId: product.id,
          size: defaultSize,
          quantity: 1,
        });
        setBag(updated);
        showToast(`${product.name} (${defaultSize}) added to bag`);
      } catch {
        showToast('Could not add piece to bag');
      }
    },
    [showToast],
  );

  const handleUpdateQty = useCallback(async (lineId: string, quantity: number) => {
    const updated = await updateBagQuantity(lineId, quantity);
    setBag(updated);
  }, []);

  const handleRemoveBagItem = useCallback(async (lineId: string) => {
    const updated = await removeBagItem(lineId);
    setBag(updated);
  }, []);

  const handleToggleWishlist = useCallback(
    async (productId: string) => {
      const res = await toggleWishlistItem(productId);
      setWishlistIds(res.productIds);
      const saved = res.productIds.includes(productId);
      showToast(saved ? 'Saved to your wishlist' : 'Removed from wishlist');
    },
    [showToast],
  );

  const handlePlaceOrder = useCallback(async (payload: CheckoutFormInput) => {
    const res = await createOrder(payload);
    setBag(res.bag);
    setOrders((prev) => [res.order, ...prev]);
    return res.order;
  }, []);

  const handleSubmitBespoke = useCallback(async (payload: BespokeInquiryInput) => {
    const res = await submitBespokeInquiry(payload);
    setInquiries((prev) => [res.inquiry, ...prev]);
    showToast('Request received by KB by Sufiya');
    return res.inquiry;
  }, [showToast]);

  const handleSaveHeroMedia = useCallback(
    async (partial: Partial<HeroMediaConfig>) => {
      const res = await updateHeroMedia(partial);
      setHeroMedia(res.heroMedia);
      showToast('Hero backdrop updated');
    },
    [showToast],
  );

  const handleHeroVideoUploaded = useCallback(
    (updated: HeroMediaConfig) => {
      setHeroMedia(updated);
      showToast('Background video uploaded');
    },
    [showToast],
  );

  const handleRefreshCatalog = useCallback(async () => {
    const [allRes, filteredRes, bagRes] = await Promise.all([
      fetchProducts({}),
      fetchProducts({
        maxPrice: selectedMaxPrice,
        search: debouncedSearch,
        sort: sortOption,
      }),
      fetchBag(),
    ]);
    setAllProducts(allRes.products);
    setProducts(filteredRes.products);
    setBag(bagRes);
  }, [selectedMaxPrice, debouncedSearch, sortOption]);

  const wishlistProducts = useMemo(
    () => allProducts.filter((p) => wishlistIds.includes(p.id)),
    [allProducts, wishlistIds],
  );


  useEffect(()=>{
    if(!collections)return;
    const title=document.title;
    document.title='Collections · KB by Sufiya';
    return ()=>{document.title=title};
  },[collections]);
  const goHome=()=>{
    if(collections){location.assign('/?store=1');return}
    handleResetFilters();
    window.scrollTo({top:0,behavior:'smooth'});
  };
  const shopAll=()=>{
    if(!collections){location.assign('/collections');return}
    handleResetFilters();
    scrollToCatalog();
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#2E221B] flex flex-col">
      <Header
        bagCount={bag.itemCount}
        activeNav={collections?'collections':'home'}
        onNavigateHome={goHome}
        onOpenBag={() => setBagOpen(true)}
        onOpenMobileMenu={() => setMobileSidebarOpen(true)}
        onOpenHeroMedia={() => setHeroVideoOpen(true)}
        onOpenStoreManager={() => setStoreManagerOpen(true)}
      />

      <main className="flex-1">
        {collections ? (
          <div className="mt-14 md:mt-[72px] bg-[#f1e8db] border-b border-[#dac9b5]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-8 lg:px-12 py-9 md:py-14">
              <a className="text-xs text-[#74502d] hover:underline" href="/?store=1">← Back to store</a>
              <h1 className="font-display text-5xl md:text-7xl mt-4">Collections</h1>
              <a href="/bespoke" className="inline-block mt-5 text-sm underline underline-offset-4">Request a bespoke design ↗</a>
            </div>
          </div>
        ) : <HeroSection
          config={heroMedia}
          onExploreCatalog={shopAll}
          onOpenBespoke={() => location.assign('/bespoke')}
          onOpenVideoSettings={() => setHeroVideoOpen(true)}
          onOpenStoreManager={() => setStoreManagerOpen(true)}
        />}

        <section
          ref={catalogSectionRef}
          id="catalog"
          aria-labelledby="catalog-heading"
          className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-8 lg:px-12 pt-12 pb-16 md:pb-24 scroll-mt-20"
        >
          <div className="lg:hidden -mx-4 px-4 mb-5 flex items-center gap-2 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs text-[#2E221B] border border-[#2E221B]/25 bg-[#F2ECE3] whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.7} />
              <span>Filters</span>
            </button>
          </div>

          <div className="flex flex-col lg:flex-row gap-8 lg:gap-10 lg:items-stretch">
            <CategorySidebar
              selectedMaxPrice={selectedMaxPrice}
              onSelectMaxPrice={setSelectedMaxPrice}
              onResetFilters={handleResetFilters}
              mobileOpen={mobileSidebarOpen}
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />

            <div className="flex-1 min-w-0 w-full">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-[#2E221B]/12">
                <div>
                  <p className="text-xs tracking-[0.18em] text-[#8B5A2B] mb-1.5">
                    KB by Sufiya
                  </p>
                  <div className="flex items-baseline gap-3">
                    <h2
                      id="catalog-heading"
                      className="font-display text-3xl md:text-[2.4rem] font-normal leading-none text-[#2E221B]"
                    >
                      All Designs
                    </h2>
                    <span className="text-xs text-[#847366] tabular-nums">
                      {products.length} piece{products.length === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-56">
                    <Search
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#847366] pointer-events-none"
                      strokeWidth={1.6}
                    />
                    <label htmlFor="catalog-search" className="sr-only">
                      Search collection
                    </label>
                    <input
                      id="catalog-search"
                      type="search"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search silk, lehenga..."
                      className="w-full pl-9 pr-8 py-2.5 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] placeholder:text-[#847366] focus:border-[#8B5A2B] focus:outline-none"
                    />
                    {searchInput && (
                      <button
                        type="button"
                        onClick={() => setSearchInput('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#847366] hover:text-[#2E221B] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <label htmlFor="catalog-sort" className="sr-only">
                    Sort pieces
                  </label>
                  <select
                    id="catalog-sort"
                    value={sortOption}
                    onChange={(e) => setSortOption(e.target.value as SortOption)}
                    className="py-2.5 px-3 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none cursor-pointer"
                  >
                    <option value="featured">Featured</option>
                    <option value="newest">Newest</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                  </select>
                </div>
              </div>

              {catalogError && (
                <div className="p-6 bg-red-50 border border-red-200 text-sm text-red-800 mb-6">
                  {catalogError}
                </div>
              )}

              {loadingCatalog ? (
                <div className="grid grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6 md:gap-7">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="aspect-[3/4] bg-[#EFE7DC] animate-pulse"
                    />
                  ))}
                </div>
              ) : products.length === 0 ? (
                <div className="py-20 text-center bg-[#F2ECE3]/65 border border-[#2E221B]/10 px-6">
                  <h3 className="font-display text-2xl text-[#2E221B]">
                    No matching pieces found
                  </h3>
                  <p className="mt-2 text-xs text-[#6A5A4E]">
                    Try adjusting your search or price filter.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-6 px-6 py-2.5 text-xs tracking-[0.06em] text-[#FAF7F2] bg-[#2E221B] hover:bg-[#47342A] transition-colors cursor-pointer"
                  >
                    Reset All Filters
                  </button>
                </div>
              ) : (
                <div
                  data-testid="product-grid"
                  className="grid grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6 md:gap-8"
                >
                  {products.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      isWishlisted={wishlistIds.includes(product.id)}
                      onSelect={setActiveProduct}
                      onToggleWishlist={handleToggleWishlist}
                      onQuickAdd={handleQuickAdd}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {!collections && <BespokeAtelierSection
          inquiryCount={inquiries.length}
          onOpenBespoke={() => location.assign('/bespoke')}
        />}
      </main>

      <Footer
        onShop={shopAll}
        onOpenBespoke={() => location.assign('/bespoke')}
        onOpenStoreManager={() => setStoreManagerOpen(true)}
      />

      <MobileBottomNav
        activeSection={
            wishlistOpen
            ? 'wishlist'
            : collections || mobileSidebarOpen
            ? 'catalog'
            : 'home'
        }
        wishlistCount={wishlistIds.length}
        onHome={goHome}
        onOpenCategories={shopAll}
        onOpenBespoke={() => location.assign('/bespoke')}
        onOpenWishlist={() => setWishlistOpen(true)}
      />

      <ProductDetailModal
        product={activeProduct}
        isWishlisted={activeProduct ? wishlistIds.includes(activeProduct.id) : false}
        onClose={() => setActiveProduct(null)}
        onToggleWishlist={handleToggleWishlist}
        onAddToBag={handleAddToBag}
        onSubmitSizeRequest={handleSubmitBespoke}
      />

      <BagDrawer
        open={bagOpen}
        bag={bag}
        orders={orders}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveBagItem}
        onPlaceOrder={handlePlaceOrder}
      />

      <WishlistDrawer
        open={wishlistOpen}
        products={wishlistProducts}
        onClose={() => setWishlistOpen(false)}
        onRemove={handleToggleWishlist}
        onMoveToBag={(product) => {
          handleQuickAdd(product);
          setWishlistOpen(false);
          setBagOpen(true);
        }}
      />


      <HeroVideoModal
        open={heroVideoOpen}
        config={heroMedia}
        onClose={() => setHeroVideoOpen(false)}
        onSave={handleSaveHeroMedia}
        onUploaded={handleHeroVideoUploaded}
      />

      <StoreManagerModal
        open={storeManagerOpen}
        products={allProducts}
        onClose={() => setStoreManagerOpen(false)}
        onCatalogChanged={handleRefreshCatalog}
        onOpenHeroVideo={() => setHeroVideoOpen(true)}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 px-5 py-3 bg-[#2E221B] text-xs text-[#FAF7F2] shadow-xl animate-royal-fade"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
