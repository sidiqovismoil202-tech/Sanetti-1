import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  Edit3,
  Eye,
  LogOut,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ADMIN_EMAIL, auth, googleProvider, isAdminUser } from '../firebase';
import {
  deleteProduct,
  fetchAdminOrders,
  fetchOrderReceipt,
  fetchSmsConfigStatus,
  saveProduct,
  saveProductImage,
  saveStoreSettings,
  seedStarterCatalog,
  updateOrderWithStockTransaction,
  updateProductPrice,
} from '../services/firestoreService';
import {
  CATEGORY_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  SIZES,
  SMS_STATUS_LABELS,
  type CategoryKey,
  type OrderReceipt,
  type OrderRecord,
  type OrderStatus,
  type Product,
  type ProductColorVariant,
  type SizeKey,
  type SmsLog,
  type StoreSettings,
} from '../types';
import {
  displayUzPhone,
  emptySizeStock,
  formatCardNumber,
  formatShortDate,
  formatUzs,
  generateDocId,
  getProductTotalStock,
} from '../utils/format';
import { compressImageFile } from '../utils/imageCompress';
import { SafeImage } from './SafeImage';

interface AdminPanelProps {
  user: User | null;
  authReady: boolean;
  products: Product[];
  isCatalogDemo: boolean;
  storeSettings: StoreSettings;
  onProductsChanged: () => Promise<void>;
  onSettingsChanged: () => Promise<void>;
}

type AdminTab = 'products' | 'orders' | 'settings';

function createEmptyColor(): ProductColorVariant {
  return {
    id: generateDocId('clr'),
    name: '',
    hex: '#18181B',
    imageUrl: '',
    imageRef: '',
    sizes: emptySizeStock(),
  };
}

export function AdminPanel({
  user,
  authReady,
  products,
  isCatalogDemo,
  storeSettings,
  onProductsChanged,
  onSettingsChanged,
}: AdminPanelProps) {
  const isAdmin = isAdminUser(user);
  const [tab, setTab] = useState<AdminTab>('products');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Global status toast inside admin
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const flash = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 4500);
  };

  // ---- Products state ----
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState<CategoryKey>('koylaklar');
  const [pDesc, setPDesc] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pActive, setPActive] = useState(true);
  const [pColors, setPColors] = useState<ProductColorVariant[]>([createEmptyColor()]);
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingColorIdx, setUploadingColorIdx] = useState<number | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [quickPriceId, setQuickPriceId] = useState<string | null>(null);
  const [quickPriceValue, setQuickPriceValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const colorFileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // ---- Orders state ----
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [smsLogs, setSmsLogs] = useState<Record<string, SmsLog>>({});
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<OrderReceipt | null>(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null);

  // ---- Store Settings & SMS status ----
  const [cardNumber, setCardNumber] = useState(storeSettings.cardNumber);
  const [cardHolder, setCardHolder] = useState(storeSettings.cardHolder);
  const [bankName, setBankName] = useState(storeSettings.bankName);
  const [deliveryNote, setDeliveryNote] = useState(storeSettings.deliveryNote);
  const [savingSettings, setSavingSettings] = useState(false);
  const [smsConfig, setSmsConfig] = useState<{ configured: boolean; missing: string[] } | null>(null);

  useEffect(() => {
    setCardNumber(storeSettings.cardNumber);
    setCardHolder(storeSettings.cardHolder);
    setBankName(storeSettings.bankName);
    setDeliveryNote(storeSettings.deliveryNote);
  }, [storeSettings]);

  const loadOrders = async () => {
    setLoadingOrders(true);
    try {
      const data = await fetchAdminOrders();
      setOrders(data.orders);
      setSmsLogs(data.smsLogs);
    } catch {
      flash('err', "Buyurtmalarni yuklashda xatolik yuz berdi.");
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    if (!authReady || !isAdmin) return;
    if (tab === 'orders') {
      void loadOrders();
    } else if (tab === 'settings') {
      void fetchSmsConfigStatus().then(setSmsConfig);
    }
  }, [authReady, isAdmin, tab]);

  const filteredOrders = useMemo(
    () => (orderFilter === 'all' ? orders : orders.filter((o) => o.orderStatus === orderFilter)),
    [orders, orderFilter],
  );

  // ---- Auth Handlers ----
  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setAuthError("Google orqali kirish amalga oshmadi. Qayta urinib ko'ring.");
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  // ---- Product Handlers ----
  const openNewProduct = () => {
    setEditingId(undefined);
    setPName('');
    setPCategory('koylaklar');
    setPDesc('');
    setPPrice('');
    setPActive(true);
    setPColors([createEmptyColor()]);
    setEditorOpen(true);
  };

  const openEditProduct = (product: Product) => {
    setEditingId(product.id);
    setPName(product.name);
    setPCategory(product.category);
    setPDesc(product.description);
    setPPrice(String(product.price));
    setPActive(product.active);
    setPColors(
      product.colors.map((c) => ({
        ...c,
        sizes: { ...c.sizes },
      })),
    );
    setEditorOpen(true);
  };

  const handleColorImageUpload = async (idx: number, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingColorIdx(idx);
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 900,
        maxChars: 240_000,
        initialQuality: 0.78,
      });
      const imageRef = await saveProductImage(compressed.dataUrl, compressed.mimeType);
      setPColors((prev) =>
        prev.map((c, i) => (i === idx ? { ...c, imageRef, imageUrl: '' } : c)),
      );
      flash('ok', `Rasm siqildi (${compressed.sizeKB} KB) va yuklandi.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : "Rasm yuklashda xatolik.");
    } finally {
      setUploadingColorIdx(null);
      e.target.value = '';
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    const numericPrice = Math.round(Number(pPrice.replace(/\D/g, '')));
    if (pName.trim().length < 2) {
      flash('err', "Mahsulot nomini kiriting.");
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice < 1000) {
      flash('err', "Narx kamida 1 000 so'm bo'lishi kerak.");
      return;
    }
    const validColors = pColors.filter((c) => c.name.trim().length > 0);
    if (validColors.length === 0) {
      flash('err', "Kamida bitta rang qo'shing va nomini yozing.");
      return;
    }

    setSavingProduct(true);
    try {
      await saveProduct({
        id: editingId,
        name: pName,
        category: pCategory,
        description: pDesc,
        price: numericPrice,
        colors: validColors,
        active: pActive,
      });
      await onProductsChanged();
      setEditorOpen(false);
      flash('ok', editingId ? "Mahsulot yangilandi." : "Yangi mahsulot qo'shildi.");
    } catch {
      flash('err', "Mahsulotni saqlashda xatolik yuz berdi.");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleQuickPriceSave = async (productId: string) => {
    const val = Math.round(Number(quickPriceValue.replace(/\D/g, '')));
    if (!Number.isFinite(val) || val < 1000) {
      flash('err', "To'g'ri narx kiriting.");
      return;
    }
    try {
      await updateProductPrice(productId, val);
      setQuickPriceId(null);
      await onProductsChanged();
      flash('ok', "Narx yangilandi.");
    } catch {
      flash('err', "Narxni yangilashda xatolik.");
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await deleteProduct(productId);
      setConfirmDeleteId(null);
      await onProductsChanged();
      flash('ok', "Mahsulot o'chirildi.");
    } catch {
      flash('err', "Mahsulotni o'chirishda xatolik.");
    }
  };

  const handleSeedStarter = async () => {
    setSeeding(true);
    try {
      await seedStarterCatalog();
      await onProductsChanged();
      flash('ok', "5 ta namunaviy mahsulot Firestore bazasiga saqlandi.");
    } catch {
      flash('err', "Mahsulotlarni saqlashda xatolik.");
    } finally {
      setSeeding(false);
    }
  };

  // ---- Order Handlers ----
  const handleOrderTransition = async (
    order: OrderRecord,
    nextPayment: OrderRecord['paymentStatus'],
    nextStatus: OrderStatus,
  ) => {
    setBusyOrderId(order.id);
    try {
      const { stockAction } = await updateOrderWithStockTransaction(order.id, nextPayment, nextStatus);
      await Promise.all([loadOrders(), onProductsChanged()]);
      if (stockAction === 'deducted') {
        flash('ok', `#${order.orderCode} tasdiqlandi — ombordagi son kamaytirildi.`);
      } else if (stockAction === 'restored') {
        flash('ok', `#${order.orderCode} bekor qilindi — ombordagi son qaytarildi.`);
      } else {
        flash('ok', `#${order.orderCode} holati yangilandi.`);
      }
    } catch (err) {
      flash('err', err instanceof Error ? err.message : "Buyurtmani yangilashda xatolik.");
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleViewReceipt = async (receiptId: string) => {
    setLoadingReceiptId(receiptId);
    try {
      const rcp = await fetchOrderReceipt(receiptId);
      if (rcp) {
        setReceiptPreview(rcp);
      } else {
        flash('err', "To'lov cheki topilmadi.");
      }
    } catch {
      flash('err', "Chekni yuklashda xatolik.");
    } finally {
      setLoadingReceiptId(null);
    }
  };

  // ---- Settings Handlers ----
  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    const digitsOnly = cardNumber.replace(/\D/g, '');
    if (digitsOnly.length < 16) {
      flash('err', "Karta raqami 16 ta raqamdan iborat bo'lishi kerak.");
      return;
    }
    if (cardHolder.trim().length < 2) {
      flash('err', "Karta egasining ismini kiriting.");
      return;
    }
    setSavingSettings(true);
    try {
      await saveStoreSettings({
        cardNumber: formatCardNumber(digitsOnly),
        cardHolder: cardHolder.trim(),
        bankName: bankName.trim(),
        deliveryNote: deliveryNote.trim(),
      });
      await onSettingsChanged();
      flash('ok', "Karta ma'lumotlari saqlandi.");
    } catch {
      flash('err', "Sozlamalarni saqlashda xatolik.");
    } finally {
      setSavingSettings(false);
    }
  };

  // ---- Access Gates ----
  if (!authReady) {
    return <div className="py-20 text-center text-sm text-zinc-500">Tekshirilmoqda...</div>;
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-zinc-200 p-8">
          <h1 className="font-display text-3xl font-semibold text-zinc-900 mb-2">
            Boshqaruv paneli
          </h1>
          <p className="text-sm text-zinc-500 mb-6 leading-relaxed">
            Bu bo'lim faqat Sanetti do'koni boshqaruvchisi uchun. Google hisobingiz orqali kiring.
          </p>
          {authError && (
            <p className="mb-4 text-xs text-red-700 bg-red-50 border border-red-200 p-3">
              {authError}
            </p>
          )}
          <button
            type="button"
            disabled={signingIn}
            onClick={handleSignIn}
            className="w-full h-12 bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            {signingIn ? 'Kirilmoqda...' : 'Google bilan kirish'}
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-zinc-200 p-8">
          <ShieldAlert className="w-10 h-10 text-red-600 mx-auto mb-3 stroke-[1.5]" />
          <h1 className="font-display text-3xl font-semibold text-zinc-900 mb-2">
            Ruxsat berilmadi
          </h1>
          <p className="text-sm text-zinc-600 mb-2 leading-relaxed">
            Siz <strong>{user.email}</strong> hisobi bilan kirgansiz.
          </p>
          <p className="text-xs text-zinc-500 mb-6">
            Boshqaruv paneliga faqat <strong>{ADMIN_EMAIL}</strong> hisobi kira oladi.
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 border border-zinc-900 text-zinc-900 text-sm font-medium hover:bg-zinc-900 hover:text-white cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Boshqa hisob bilan kirish</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-zinc-900">
            Admin paneli
          </h1>
          <p className="text-xs text-zinc-500 mt-1">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-2 px-4 py-2.5 border border-zinc-300 text-xs font-medium text-zinc-700 hover:border-zinc-900 self-start sm:self-auto cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Chiqish</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-zinc-100 mt-6 mb-6 overflow-x-auto">
        {(
          [
            ['products', 'Mahsulotlar'],
            ['orders', 'Buyurtmalar'],
            ['settings', "To'lov va SMS"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex-1 min-w-[110px] py-2.5 px-4 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
              tab === id ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`mb-6 p-3.5 text-sm border flex items-center gap-2.5 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'ok' ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* ---------------- TAB 1: PRODUCTS ---------------- */}
      {tab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-zinc-900">
              Katalog ({isCatalogDemo ? 0 : products.length} ta bazada)
            </h2>
            <button
              type="button"
              onClick={openNewProduct}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-zinc-900 text-white text-xs sm:text-sm font-medium hover:bg-zinc-800 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Yangi mahsulot</span>
            </button>
          </div>

          {isCatalogDemo && (
            <div className="bg-white border border-zinc-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-zinc-900">
                  Baza hozircha bo'sh (namunaviy katalog ko'rsatilmoqda)
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  Tayyor 5 ta Sanetti ko'ylak va kurtkasini bitta tugma bilan Firestore bazasiga saqlashingiz yoki o'zingizning mahsulotlaringizni qo'shishingiz mumkin.
                </p>
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedStarter}
                className="px-4 py-2.5 bg-zinc-900 text-white text-xs font-medium hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {seeding ? 'Saqlanmoqda...' : '5 ta mahsulotni bazaga saqlash'}
              </button>
            </div>
          )}

          {!isCatalogDemo && (
            <div className="divide-y divide-zinc-200 bg-white border border-zinc-200">
              {products.map((product) => {
                const firstColor = product.colors[0];
                const totalStock = getProductTotalStock(product);
                return (
                  <div key={product.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="w-16 h-20 bg-[#F2F2F0] shrink-0 overflow-hidden">
                        <SafeImage
                          imageUrl={firstColor?.imageUrl}
                          imageRef={firstColor?.imageRef}
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-zinc-900 truncate">{product.name}</p>
                        <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                          {CATEGORY_LABELS[product.category]} · {product.colors.length} rang · Ombor: {totalStock} dona
                        </p>

                        {quickPriceId === product.id ? (
                          <div className="flex items-center gap-2 mt-2">
                            <input
                              type="number"
                              min={1000}
                              value={quickPriceValue}
                              onChange={(e) => setQuickPriceValue(e.target.value)}
                              className="w-32 h-9 px-2.5 border border-zinc-300 text-xs tabular-nums"
                              placeholder="Narx (so'm)"
                            />
                            <button
                              type="button"
                              onClick={() => handleQuickPriceSave(product.id)}
                              className="px-3 h-9 bg-zinc-900 text-white text-xs font-medium cursor-pointer"
                            >
                              Saqlash
                            </button>
                            <button
                              type="button"
                              onClick={() => setQuickPriceId(null)}
                              className="px-2 h-9 text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer"
                            >
                              Bekor
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3 mt-1.5">
                            <span className="text-sm font-semibold text-zinc-900 tabular-nums">
                              {formatUzs(product.price)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setQuickPriceId(product.id);
                                setQuickPriceValue(String(product.price));
                              }}
                              className="text-xs text-zinc-500 hover:text-zinc-900 underline underline-offset-4 cursor-pointer"
                            >
                              Narxni o'zgartirish
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditProduct(product)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-zinc-300 text-xs font-medium text-zinc-800 hover:border-zinc-900 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Tahrirlash</span>
                      </button>

                      {confirmDeleteId === product.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(product.id)}
                            className="px-3 py-2 bg-red-600 text-white text-xs font-medium cursor-pointer"
                          >
                            O'chirish
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-2 text-xs text-zinc-500 cursor-pointer"
                          >
                            Yo'q
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(product.id)}
                          aria-label="Mahsulotni o'chirish"
                          className="p-2 border border-zinc-200 text-zinc-500 hover:text-red-600 hover:border-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Product Create/Edit Modal */}
          {editorOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/50">
              <form
                onSubmit={handleSaveProduct}
                className="bg-white w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl"
              >
                <div className="px-5 h-14 border-b border-zinc-200 flex items-center justify-between shrink-0">
                  <h3 className="text-base font-semibold text-zinc-900">
                    {editingId ? 'Mahsulotni tahrirlash' : "Yangi mahsulot qo'shish"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="p-2 text-zinc-500 hover:text-zinc-900 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-5 overflow-y-auto space-y-5 flex-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1">Nomi</label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={pName}
                        onChange={(e) => setPName(e.target.value)}
                        placeholder="Masalan: Milano Klassik Ko'ylak"
                        className="w-full h-11 px-3 border border-zinc-300 text-sm focus:outline-none focus:border-zinc-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1">Bo'lim</label>
                      <select
                        value={pCategory}
                        onChange={(e) => setPCategory(e.target.value as CategoryKey)}
                        className="w-full h-11 px-3 border border-zinc-300 text-sm bg-white focus:outline-none focus:border-zinc-900"
                      >
                        <option value="koylaklar">Ko'ylaklar</option>
                        <option value="kurtkalar">Kurtkalar</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1">Narxi (so'm)</label>
                      <input
                        type="number"
                        required
                        min={1000}
                        value={pPrice}
                        onChange={(e) => setPPrice(e.target.value)}
                        placeholder="295000"
                        className="w-full h-11 px-3 border border-zinc-300 text-sm tabular-nums focus:outline-none focus:border-zinc-900"
                      />
                    </div>
                    <div className="flex items-end">
                      <label className="inline-flex items-center gap-2.5 h-11 text-sm text-zinc-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pActive}
                          onChange={(e) => setPActive(e.target.checked)}
                          className="w-4 h-4 accent-zinc-900"
                        />
                        <span>Sotuvda faol</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-600 mb-1">Tavsifi</label>
                    <textarea
                      rows={3}
                      maxLength={1500}
                      value={pDesc}
                      onChange={(e) => setPDesc(e.target.value)}
                      placeholder="Mato tarkibi, bichimi va parvarish bo'yicha qisqa ma'lumot"
                      className="w-full p-3 border border-zinc-300 text-sm focus:outline-none focus:border-zinc-900 resize-none"
                    />
                  </div>

                  {/* Color Variants */}
                  <div className="pt-4 border-t border-zinc-200 space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-zinc-900">
                        Ranglar va razmerlar soni
                      </h4>
                      {pColors.length < 10 && (
                        <button
                          type="button"
                          onClick={() => setPColors((prev) => [...prev, createEmptyColor()])}
                          className="inline-flex items-center gap-1 text-xs font-medium text-zinc-900 underline underline-offset-4 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Rang qo'shish</span>
                        </button>
                      )}
                    </div>

                    {pColors.map((color, idx) => (
                      <div key={color.id} className="border border-zinc-200 p-4 space-y-4 bg-[#FAFAFA]">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-semibold text-zinc-600">
                            {idx + 1}-rang
                          </span>
                          {pColors.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setPColors((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-xs text-red-600 hover:underline cursor-pointer"
                            >
                              O'chirish
                            </button>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row gap-4">
                          <div className="w-24 h-28 bg-[#F2F2F0] border border-zinc-200 shrink-0 overflow-hidden">
                            <SafeImage
                              imageUrl={color.imageUrl}
                              imageRef={color.imageRef}
                              alt={color.name || 'Rang rasmi'}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div className="sm:col-span-2">
                                <label className="block text-[11px] text-zinc-500 mb-1">
                                  Rang nomi
                                </label>
                                <input
                                  type="text"
                                  required
                                  maxLength={40}
                                  value={color.name}
                                  onChange={(e) =>
                                    setPColors((prev) =>
                                      prev.map((c, i) =>
                                        i === idx ? { ...c, name: e.target.value } : c,
                                      ),
                                    )
                                  }
                                  placeholder="Masalan: Qora"
                                  className="w-full h-10 px-3 border border-zinc-300 bg-white text-sm"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-zinc-500 mb-1">
                                  Rang kodi
                                </label>
                                <input
                                  type="color"
                                  value={color.hex}
                                  onChange={(e) =>
                                    setPColors((prev) =>
                                      prev.map((c, i) =>
                                        i === idx ? { ...c, hex: e.target.value } : c,
                                      ),
                                    )
                                  }
                                  className="w-full h-10 border border-zinc-300 bg-white p-1 cursor-pointer"
                                />
                              </div>
                            </div>

                            <div>
                              <input
                                ref={(el) => {
                                  colorFileInputRefs.current[color.id] = el;
                                }}
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/*"
                                onChange={(e) => handleColorImageUpload(idx, e)}
                                className="hidden"
                              />
                              <button
                                type="button"
                                disabled={uploadingColorIdx === idx}
                                onClick={() => colorFileInputRefs.current[color.id]?.click()}
                                className="inline-flex items-center gap-2 px-3.5 py-2 border border-zinc-300 bg-white text-xs font-medium text-zinc-800 hover:border-zinc-900 cursor-pointer"
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>
                                  {uploadingColorIdx === idx
                                    ? 'Siqilib yuklanmoqda...'
                                    : color.imageRef || color.imageUrl
                                      ? "Rasmni almashtirish"
                                      : 'Telefondan rasm yuklash'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>

                        <div>
                          <p className="text-[11px] text-zinc-500 mb-2">
                            Ombordagi son (har bir razmer uchun)
                          </p>
                          <div className="grid grid-cols-5 gap-2">
                            {SIZES.map((size: SizeKey) => (
                              <div key={size}>
                                <label className="block text-[11px] font-medium text-zinc-700 text-center mb-1">
                                  {size}
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={9999}
                                  value={color.sizes[size]}
                                  onChange={(e) => {
                                    const num = Math.max(0, Math.floor(Number(e.target.value) || 0));
                                    setPColors((prev) =>
                                      prev.map((c, i) =>
                                        i === idx
                                          ? { ...c, sizes: { ...c.sizes, [size]: num } }
                                          : c,
                                      ),
                                    );
                                  }}
                                  className="w-full h-10 text-center border border-zinc-300 bg-white text-sm tabular-nums"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="px-5 py-4 border-t border-zinc-200 flex items-center justify-end gap-3 shrink-0 bg-white">
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="px-5 py-2.5 border border-zinc-300 text-sm text-zinc-700 hover:border-zinc-900 cursor-pointer"
                  >
                    Bekor qilish
                  </button>
                  <button
                    type="submit"
                    disabled={savingProduct || uploadingColorIdx !== null}
                    className="px-6 py-2.5 bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800 disabled:bg-zinc-400 cursor-pointer"
                  >
                    {savingProduct ? 'Saqlanmoqda...' : 'Saqlash'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ---------------- TAB 2: ORDERS ---------------- */}
      {tab === 'orders' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', 'Barchasi'],
                  ['yangi', 'Yangi'],
                  ['tasdiqlandi', 'Tasdiqlandi'],
                  ['yetkazildi', 'Yetkazildi'],
                  ['bekor qilindi', 'Bekor qilindi'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setOrderFilter(key)}
                  className={`px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                    orderFilter === key
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={loadOrders}
              disabled={loadingOrders}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-zinc-300 text-xs font-medium text-zinc-700 hover:border-zinc-900 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
              <span>Yangilash</span>
            </button>
          </div>

          {loadingOrders ? (
            <div className="py-12 text-center text-sm text-zinc-500">Buyurtmalar yuklanmoqda...</div>
          ) : filteredOrders.length === 0 ? (
            <div className="bg-white border border-zinc-200 p-10 text-center text-sm text-zinc-500">
              Bu bo'limda buyurtmalar yo'q.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => {
                const smsLog = smsLogs[order.id];
                const isBusy = busyOrderId === order.id;

                return (
                  <div key={order.id} className="bg-white border border-zinc-200 p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-zinc-100">
                      <div>
                        <p className="text-sm font-semibold text-zinc-900 tabular-nums">
                          #{order.orderCode} · {order.customerName}
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                          <a href={`tel:${order.customerPhone}`} className="underline underline-offset-2 text-zinc-800">
                            {displayUzPhone(order.customerPhone)}
                          </a>
                          {' · '}
                          {formatShortDate(order.createdAt)}
                        </p>
                        <p className="text-xs text-zinc-600 mt-1">{order.customerAddress}</p>
                      </div>

                      <div className="text-xs space-y-1 sm:text-right shrink-0">
                        <p>
                          To'lov:{' '}
                          <span className="font-semibold text-zinc-900">
                            {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                          </span>
                        </p>
                        <p>
                          Buyurtma:{' '}
                          <span className="font-semibold text-zinc-900">
                            {ORDER_STATUS_LABELS[order.orderStatus]}
                          </span>
                        </p>
                        <p className="text-zinc-500">
                          Ombor: {order.stockDeducted ? 'ayrilgan' : 'ayrilmagan'}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-sm">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between gap-3 text-zinc-800">
                          <span>
                            {item.productName}{' '}
                            <span className="text-zinc-500">
                              ({item.colorName}, {item.size}) × {item.quantity}
                            </span>
                          </span>
                          <span className="tabular-nums shrink-0">{formatUzs(item.lineTotal)}</span>
                        </div>
                      ))}
                      <div className="pt-2 border-t border-zinc-100 flex justify-between font-semibold text-zinc-900">
                        <span>Jami summa</span>
                        <span className="tabular-nums">{formatUzs(order.totalAmount)}</span>
                      </div>
                    </div>

                    {/* SMS Delivery Status */}
                    {smsLog && (
                      <div
                        className={`p-2.5 text-xs border ${
                          smsLog.status === 'yuborildi'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}
                      >
                        <span className="font-semibold">
                          SMS holati: {SMS_STATUS_LABELS[smsLog.status]}
                        </span>
                        {smsLog.errorMessage ? ` — ${smsLog.errorMessage}` : ''}
                      </div>
                    )}

                    {/* Action Controls */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {order.receiptId && (
                        <button
                          type="button"
                          disabled={loadingReceiptId === order.receiptId}
                          onClick={() => handleViewReceipt(order.receiptId)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-zinc-900 text-xs font-medium text-zinc-900 hover:bg-zinc-900 hover:text-white cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>
                            {loadingReceiptId === order.receiptId ? 'Yuklanmoqda...' : 'Chekni ko‘rish'}
                          </span>
                        </button>
                      )}

                      {order.orderStatus !== 'tasdiqlandi' && order.orderStatus !== 'yetkazildi' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOrderTransition(order, 'tasdiqlandi', 'tasdiqlandi')}
                          className="px-3.5 py-2 bg-zinc-900 text-white text-xs font-medium hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
                        >
                          To'lovni tasdiqlash
                        </button>
                      )}

                      {order.paymentStatus === 'tekshirilmoqda' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOrderTransition(order, 'rad etildi', order.orderStatus)}
                          className="px-3.5 py-2 border border-red-300 text-red-700 text-xs font-medium hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                        >
                          To'lovni rad etish
                        </button>
                      )}

                      {order.orderStatus === 'tasdiqlandi' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOrderTransition(order, 'tasdiqlandi', 'yetkazildi')}
                          className="px-3.5 py-2 bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 disabled:opacity-40 cursor-pointer"
                        >
                          Yetkazildi
                        </button>
                      )}

                      {order.orderStatus !== 'bekor qilindi' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleOrderTransition(
                              order,
                              order.paymentStatus === 'tasdiqlandi' ? 'rad etildi' : order.paymentStatus,
                              'bekor qilindi',
                            )
                          }
                          className="px-3.5 py-2 border border-zinc-300 text-zinc-700 text-xs font-medium hover:border-red-500 hover:text-red-700 disabled:opacity-40 cursor-pointer"
                        >
                          Bekor qilish
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- TAB 3: SETTINGS ---------------- */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-7 bg-white border border-zinc-200 p-5 sm:p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-zinc-900">
              Do'kon kartasi ma'lumotlari
            </h2>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Buyurtma berish sahifasida xaridorlarga ushbu karta raqami va egasining ismi ko'rsatiladi.
            </p>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Karta raqami (16 raqam)
              </label>
              <input
                type="text"
                required
                value={cardNumber}
                onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                placeholder="8600 0000 0000 0000"
                className="w-full h-12 px-3.5 border border-zinc-300 text-sm tabular-nums tracking-wider focus:outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Karta egasining ismi
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={cardHolder}
                onChange={(e) => setCardHolder(e.target.value)}
                placeholder="ISMOIL SIDIQOV"
                className="w-full h-12 px-3.5 border border-zinc-300 text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Bank / karta turi
              </label>
              <input
                type="text"
                maxLength={60}
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="Uzcard / Humo / Ipak Yo'li"
                className="w-full h-12 px-3.5 border border-zinc-300 text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Yetkazib berish izohi
              </label>
              <textarea
                rows={3}
                maxLength={300}
                value={deliveryNote}
                onChange={(e) => setDeliveryNote(e.target.value)}
                className="w-full p-3.5 border border-zinc-300 text-sm focus:outline-none focus:border-zinc-900 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 py-3 bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
            >
              {savingSettings ? 'Saqlanmoqda...' : "O'zgarishlarni saqlash"}
            </button>
          </form>

          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white border border-zinc-200 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-zinc-900">Eskiz.uz SMS holati</h3>
              {smsConfig === null ? (
                <p className="text-xs text-zinc-500">Tekshirilmoqda...</p>
              ) : smsConfig.configured ? (
                <p className="text-xs text-emerald-700 leading-relaxed">
                  Barcha Eskiz.uz sozlamalari serverda kiritilgan. Buyurtmalar do'kon raqamiga SMS orqali yuboriladi.
                </p>
              ) : (
                <div className="space-y-2 text-xs text-amber-800 leading-relaxed">
                  <p>SMS yuborish uchun AI Studio Secrets bo'limiga quyidagi o'zgaruvchilarni kiriting:</p>
                  <p className="font-mono text-[11px] bg-amber-50 p-2.5 border border-amber-200">
                    {smsConfig.missing.join(', ')}
                  </p>
                  <p className="text-zinc-500">
                    Bu ma'lumotlar faqat serverda saqlanadi va brauzerga chiqmaydi.
                  </p>
                </div>
              )}
            </div>

            <div className="bg-white border border-zinc-200 p-5 space-y-2">
              <h3 className="text-sm font-semibold text-zinc-900">
                Click va Payme keyinroq ulash
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Hozircha Click/Payme ulanmagan — kartadan kartaga o'tkazma ishlaydi. Keyinchalik ulash uchun:
              </p>
              <ol className="text-xs text-zinc-600 list-decimal pl-4 space-y-1 leading-relaxed">
                <li>Click yoki Payme Merchant kabinetida yuridik shaxs / YaTT sifatida ro'yxatdan o'tish.</li>
                <li>Merchant ID, Service ID va Secret Key olish (ularni server Secrets ichiga qo'yish).</li>
                <li>Serverda to'lovni tasdiqlovchi webhook (callback) API manzillarini ochish.</li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Preview Modal */}
      {receiptPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65">
          <div className="bg-white max-w-xl w-full p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium text-zinc-900 truncate">{receiptPreview.fileName}</p>
              <button
                type="button"
                onClick={() => setReceiptPreview(null)}
                aria-label="Yopish"
                className="p-2 text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={receiptPreview.imageDataUrl}
              alt="To'lov cheki skrinshoti"
              className="w-full max-h-[76vh] object-contain bg-[#F4F4F2]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
