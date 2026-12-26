import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArrowRight } from 'lucide-react';
import { auth } from './firebase';
import { DEFAULT_STORE_SETTINGS, HERO_IMAGE_URL, STARTER_PRODUCTS } from './data/starterCatalog';
import { fetchProducts, fetchStoreSettings } from './services/firestoreService';
import {
  CATEGORY_LABELS,
  type AppView,
  type CartItem,
  type CategoryKey,
  type LocalOrderSummary,
  type Product,
  type SizeKey,
  type StoreSettings,
} from './types';
import { formatUzs, getColorTotalStock, getProductTotalStock, getStockForSize } from './utils/format';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { SafeImage } from './components/SafeImage';
import { CartDrawer } from './components/CartDrawer';
import { ProductDetailView } from './components/ProductDetailView';
import { CheckoutView } from './components/CheckoutView';
import { MyOrdersView } from './components/MyOrdersView';
import { AdminPanel } from './components/AdminPanel';

const CART_STORAGE_KEY = 'sanetti_cart_v1';
const LOCAL_ORDERS_KEY = 'sanetti_local_orders_v1';

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function buildDemoProducts(): Product[] {
  return STARTER_PRODUCTS.map((p, idx) => ({
    ...p,
    id: `sanetti_starter_${idx + 1}`,
    isDemo: true,
  }));
}

function SanettiApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [view, setView] = useState<AppView>({ page: 'home' });
  const [cartOpen, setCartOpen] = useState(false);

  const [cloudProducts, setCloudProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);

  const [cart, setCart] = useState<CartItem[]>(() => readStoredJson<CartItem[]>(CART_STORAGE_KEY, []));
  const [localOrders, setLocalOrders] = useState<LocalOrderSummary[]>(() =>
    readStoredJson<LocalOrderSummary[]>(LOCAL_ORDERS_KEY, []),
  );
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const list = await fetchProducts();
      setCloudProducts(list);
    } catch {
      // Keep current list on transient network error
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const settings = await fetchStoreSettings();
      setStoreSettings(settings);
    } catch {
      // Keep default fallback
    }
  }, []);

  useEffect(() => {
    void refreshProducts();
    void refreshSettings();
  }, [refreshProducts, refreshSettings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(localOrders.slice(0, 25)));
    } catch {
      // Ignore storage quota errors
    }
  }, [localOrders]);

  const isCatalogDemo = !loadingProducts && cloudProducts.length === 0;
  const catalogProducts = useMemo(() => {
    if (cloudProducts.length > 0) {
      return cloudProducts.filter((p) => p.active);
    }
    return buildDemoProducts();
  }, [cloudProducts]);

  const navigate = (next: AppView) => {
    setView(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = ({
    product,
    colorId,
    size,
  }: {
    product: Product;
    colorId: string;
    size: SizeKey;
  }) => {
    const color = product.colors.find((c) => c.id === colorId);
    if (!color) return;
    const maxStock = getStockForSize(color, size);
    if (maxStock <= 0) return;

    const key = `${product.id}__${color.id}__${size}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        const nextQty = Math.min(maxStock, existing.quantity + 1);
        return prev.map((i) => (i.key === key ? { ...i, quantity: nextQty, maxStock } : i));
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          productName: product.name,
          category: product.category,
          colorId: color.id,
          colorName: color.name,
          colorHex: color.hex,
          size,
          unitPrice: product.price,
          quantity: 1,
          maxStock,
          imageUrl: color.imageUrl,
          imageRef: color.imageRef,
        },
      ];
    });
    showToast(`${product.name} (${color.name}, ${size}) savatga qo'shildi`);
  };

  const handleUpdateCartQty = (key: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => i.key !== key));
      return;
    }
    setCart((prev) =>
      prev.map((i) => (i.key === key ? { ...i, quantity: Math.min(i.maxStock, nextQty) } : i)),
    );
  };

  const handleRemoveCartItem = (key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  };

  const handleOrderSuccess = (summary: LocalOrderSummary) => {
    setCart([]);
    setLocalOrders((prev) => [summary, ...prev]);
    void refreshProducts();
  };

  const totalCartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  const activeProduct =
    view.page === 'product'
      ? catalogProducts.find((p) => p.id === view.productId) ||
        cloudProducts.find((p) => p.id === view.productId)
      : undefined;

  const renderProductGrid = (items: Product[]) => (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10">
      {items.map((product) => {
        const primaryColor =
          product.colors.find((c) => getColorTotalStock(c) > 0) || product.colors[0];
        const totalStock = getProductTotalStock(product);
        return (
          <button
            key={product.id}
            type="button"
            onClick={() => navigate({ page: 'product', productId: product.id })}
            className="group text-left flex flex-col cursor-pointer"
          >
            <div className="aspect-[3/4] w-full bg-[#F2F2F0] overflow-hidden mb-3 relative">
              <SafeImage
                imageUrl={primaryColor?.imageUrl}
                imageRef={primaryColor?.imageRef}
                alt={product.name}
                className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
              />
            </div>

            <div className="flex flex-col gap-1 flex-1">
              <p className="text-[11px] text-zinc-500 tracking-wide">
                {CATEGORY_LABELS[product.category]}
                {totalStock <= 0 ? ' · Tugagan' : ''}
              </p>
              <h3 className="text-sm sm:text-[15px] font-medium text-zinc-900 leading-snug line-clamp-2 group-hover:underline underline-offset-4">
                {product.name}
              </h3>
              <p className="text-sm font-semibold text-zinc-900 tabular-nums mt-0.5">
                {formatUzs(product.price)}
              </p>

              {product.colors.length > 0 && (
                <div className="flex items-center gap-1.5 mt-1.5">
                  {product.colors.slice(0, 5).map((color) => {
                    const out = getColorTotalStock(color) <= 0;
                    return (
                      <span
                        key={color.id}
                        title={out ? `${color.name} (tugagan)` : color.name}
                        className={`w-3.5 h-3.5 border border-zinc-300 ${out ? 'opacity-30' : ''}`}
                        style={{ backgroundColor: color.hex }}
                      />
                    );
                  })}
                  {product.colors.length > 5 && (
                    <span className="text-[11px] text-zinc-400">+{product.colors.length - 5}</span>
                  )}
                </div>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );

  const renderCategoryView = (category: CategoryKey) => {
    const items = catalogProducts.filter((p) => p.category === category);
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 pb-5 border-b border-zinc-200">
          <div>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-zinc-900">
              {CATEGORY_LABELS[category]}
            </h1>
            <p className="text-sm text-zinc-500 mt-1 tabular-nums">
              {items.length} ta model mavjud
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-zinc-100 self-start">
            <button
              type="button"
              onClick={() => navigate({ page: 'category', category: 'koylaklar' })}
              className={`px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                category === 'koylaklar' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
              }`}
            >
              Ko'ylaklar
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'category', category: 'kurtkalar' })}
              className={`px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                category === 'kurtkalar' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
              }`}
            >
              Kurtkalar
            </button>
          </div>
        </div>

        {loadingProducts ? (
          <div className="py-16 text-center text-sm text-zinc-500">Yuklanmoqda...</div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center text-sm text-zinc-500">
            Ushbu bo'limda hozircha mahsulotlar mavjud emas.
          </div>
        ) : (
          renderProductGrid(items)
        )}
      </section>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111111]">
      <Header
        view={view}
        cartCount={totalCartCount}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1 pb-20 md:pb-8">
        {view.page === 'home' && (
          <>
            {/* Editorial Split / Full Hero */}
            <section className="relative w-full bg-[#1C1C1B] text-white overflow-hidden">
              <div className="relative h-[52vh] sm:h-[62vh] min-h-[380px] max-h-[620px] w-full">
                <img
                  src={HERO_IMAGE_URL}
                  alt="Sanetti erkaklar ko'ylak va kurtkalar kolleksiyasi"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/10" />
                <div className="absolute inset-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col justify-end pb-10 sm:pb-14">
                  <p className="text-xs sm:text-sm text-white/80 tracking-wide mb-2">
                    Erkaklar kolleksiyasi · Ko'ylaklar va kurtkalar
                  </p>
                  <h1 className="font-display text-4xl sm:text-6xl font-semibold leading-[1.05] max-w-2xl mb-5">
                    Sodda bichim, benuqson uslub
                  </h1>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'category', category: 'koylaklar' })}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-white text-zinc-900 text-sm font-medium hover:bg-zinc-100 transition-colors min-h-[44px] cursor-pointer"
                    >
                      <span>Ko'ylaklar</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'category', category: 'kurtkalar' })}
                      className="inline-flex items-center gap-2 px-6 py-3 border border-white/70 text-white text-sm font-medium hover:bg-white/10 transition-colors min-h-[44px] cursor-pointer"
                    >
                      <span>Kurtkalar</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Full Collection Grid */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
              <div className="flex items-end justify-between gap-4 mb-8">
                <div>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-zinc-900">
                    Barcha mahsulotlar
                  </h2>
                  <p className="text-sm text-zinc-500 mt-1">
                    Rangni tanlang, mos razmerni belgilang va tezkor buyurtma bering.
                  </p>
                </div>
              </div>

              {loadingProducts ? (
                <div className="py-16 text-center text-sm text-zinc-500">Katalog yuklanmoqda...</div>
              ) : (
                renderProductGrid(catalogProducts)
              )}
            </section>
          </>
        )}

        {view.page === 'category' && renderCategoryView(view.category)}

        {view.page === 'product' &&
          (activeProduct ? (
            <ProductDetailView
              product={activeProduct}
              onBack={() => navigate({ page: 'category', category: activeProduct.category })}
              onAddToCart={handleAddToCart}
            />
          ) : (
            <div className="max-w-md mx-auto px-4 py-20 text-center">
              <p className="text-sm text-zinc-600 mb-4">Mahsulot topilmadi.</p>
              <button
                type="button"
                onClick={() => navigate({ page: 'home' })}
                className="px-6 py-3 bg-zinc-900 text-white text-sm cursor-pointer"
              >
                Bosh sahifaga qaytish
              </button>
            </div>
          ))}

        {view.page === 'checkout' && (
          <CheckoutView
            items={cart}
            storeSettings={storeSettings}
            isCatalogDemo={isCatalogDemo}
            onBack={() => navigate({ page: 'home' })}
            onOrderSuccess={handleOrderSuccess}
            onGoToOrders={() => navigate({ page: 'my-orders' })}
          />
        )}

        {view.page === 'my-orders' && (
          <MyOrdersView user={user} authReady={authReady} localOrders={localOrders} />
        )}

        {view.page === 'admin' && (
          <AdminPanel
            user={user}
            authReady={authReady}
            products={cloudProducts}
            isCatalogDemo={isCatalogDemo}
            storeSettings={storeSettings}
            onProductsChanged={refreshProducts}
            onSettingsChanged={refreshSettings}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-zinc-200 bg-white pb-16 md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-4">
            <span className="font-display text-lg font-semibold text-zinc-900">Sanetti</span>
            <span>Erkaklar ko'ylak va kurtkalari</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigate({ page: 'category', category: 'koylaklar' })}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Ko'ylaklar
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'category', category: 'kurtkalar' })}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Kurtkalar
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'admin' })}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Admin
            </button>
          </div>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemove={handleRemoveCartItem}
        onCheckout={() => {
          setCartOpen(false);
          navigate({ page: 'checkout' });
        }}
      />

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-zinc-900 text-white px-5 py-3 text-xs sm:text-sm font-medium shadow-lg whitespace-nowrap max-w-[92vw] truncate">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SanettiApp />
    </ErrorBoundary>
  );
}
