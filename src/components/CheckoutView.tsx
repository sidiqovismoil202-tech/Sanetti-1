import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowLeft, Check, Copy, ShieldCheck, Upload, X } from 'lucide-react';
import type { CartItem, LocalOrderSummary, StoreSettings } from '../types';
import { placeOrderWithReceipt, type PlaceOrderResult } from '../services/firestoreService';
import { formatCardNumber, formatUzPhone, formatUzs, isValidUzPhone } from '../utils/format';
import { compressImageFile } from '../utils/imageCompress';
import { SafeImage } from './SafeImage';

interface CheckoutViewProps {
  items: CartItem[];
  storeSettings: StoreSettings;
  isCatalogDemo: boolean;
  onBack: () => void;
  onOrderSuccess: (summary: LocalOrderSummary) => void;
  onGoToOrders: () => void;
}

export function CheckoutView({
  items,
  storeSettings,
  isCatalogDemo,
  onBack,
  onOrderSuccess,
  onGoToOrders,
}: CheckoutViewProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('+998');
  const [customerAddress, setCustomerAddress] = useState('');
  const [copied, setCopied] = useState(false);

  const [receiptDataUrl, setReceiptDataUrl] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [receiptSizeKB, setReceiptSizeKB] = useState(0);
  const [compressing, setCompressing] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<PlaceOrderResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const totalAmount = items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);

  const handleCopyCard = async () => {
    const cleanCard = storeSettings.cardNumber.replace(/\s+/g, '');
    try {
      await navigator.clipboard.writeText(cleanCard);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback
      const el = document.createElement('textarea');
      el.value = cleanCard;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 1000,
        maxChars: 255_000,
        initialQuality: 0.78,
      });
      setReceiptDataUrl(compressed.dataUrl);
      setReceiptFileName(file.name.replace(/\.[^.]+$/, '') + '.jpg');
      setReceiptSizeKB(compressed.sizeKB);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Chek rasmini yuklashda xato.");
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = customerName.trim();
    const cleanPhone = formatUzPhone(customerPhone);
    const cleanAddress = customerAddress.trim();

    if (cleanName.length < 2) {
      setErrorMsg("Iltimos, ismingizni kiriting.");
      return;
    }
    if (!isValidUzPhone(cleanPhone)) {
      setErrorMsg("Telefon raqamini to'liq kiriting: +998 va 9 ta raqam.");
      return;
    }
    if (cleanAddress.length < 5) {
      setErrorMsg("Iltimos, yetkazib berish manzilini to'liqroq yozing.");
      return;
    }
    if (!receiptDataUrl) {
      setErrorMsg("Iltimos, to'lov cheki skrinshotini yuklang.");
      return;
    }
    if (items.length === 0) {
      setErrorMsg("Savat bo'sh.");
      return;
    }

    setSubmitting(true);
    try {
      const orderResult = await placeOrderWithReceipt({
        customerName: cleanName,
        customerPhone: cleanPhone,
        customerAddress: cleanAddress,
        cartItems: items,
        receiptDataUrl,
        receiptFileName: receiptFileName || 'chek.jpg',
      });

      setResult(orderResult);
      onOrderSuccess({
        id: orderResult.orderId,
        orderCode: orderResult.orderCode,
        totalAmount: orderResult.totalAmount,
        paymentStatus: 'tekshirilmoqda',
        orderStatus: 'yangi',
        createdAtIso: new Date().toISOString(),
        itemCount: items.reduce((s, i) => s + i.quantity, 0),
        itemsPreview: items.map((i) => `${i.productName} (${i.colorName}, ${i.size}) x${i.quantity}`),
        smsStatus: orderResult.smsStatus,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('Quota exceeded')) {
        setErrorMsg("Bugungi bepul baza limiti tugadi. Ertangi kunda qayta urinib ko'ring.");
      } else {
        setErrorMsg("Buyurtmani saqlashda xatolik yuz berdi. Internet aloqasini tekshirib qayta urinib ko'ring.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 sm:py-16">
        <div className="bg-white border border-zinc-200 p-6 sm:p-10 text-center">
          <div className="w-14 h-14 bg-zinc-900 text-white flex items-center justify-center mx-auto mb-5">
            <Check className="w-7 h-7" />
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-zinc-900 mb-2">
            Buyurtma qabul qilindi
          </h1>
          <p className="text-sm text-zinc-600 mb-6">
            To'lov chekingiz tekshirish uchun yuborildi. Admin bank ilovasidan pul tushganini tasdiqlagach siz bilan bog'lanamiz.
          </p>

          <div className="border-y border-zinc-200 py-5 mb-6 text-left space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-500">Buyurtma raqami</span>
              <span className="font-semibold text-zinc-900 tabular-nums">#{result.orderCode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Jami summa</span>
              <span className="font-semibold text-zinc-900 tabular-nums">{formatUzs(result.totalAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">To'lov holati</span>
              <span className="font-medium text-amber-700">Tekshirilmoqda</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Buyurtma holati</span>
              <span className="font-medium text-zinc-900">Yangi</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onGoToOrders}
              className="flex-1 py-3 bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800 cursor-pointer"
            >
              Buyurtmalarimni ko'rish
            </button>
            <button
              type="button"
              onClick={onBack}
              className="flex-1 py-3 border border-zinc-300 text-zinc-900 text-sm font-medium hover:border-zinc-900 cursor-pointer"
            >
              Bosh sahifaga
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-900 mb-6 min-h-[40px] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Orqaga</span>
      </button>

      <h1 className="font-display text-3xl sm:text-4xl font-semibold text-zinc-900 mb-2">
        Buyurtmani rasmiylashtirish
      </h1>
      <p className="text-sm text-zinc-500 mb-8">
        Ma'lumotlaringizni kiriting, do'kon kartasiga o'tkazma qiling va chek skrinshotini yuklang.
      </p>

      {isCatalogDemo && (
        <div className="mb-6 p-4 bg-zinc-100 border border-zinc-200 text-sm text-zinc-700">
          Eslatma: hozir namunaviy mahsulotlar ko'rsatilmoqda. Haqiqiy buyurtmalarda ombor soni avtomatik kamayishi uchun admin panelida mahsulotlarni bazaga saqlang.
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
        <div className="lg:col-span-7 space-y-8">
          {/* Customer Details */}
          <section className="bg-white border border-zinc-200 p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-zinc-900">1. Qabul qiluvchi ma'lumotlari</h2>
            <div>
              <label htmlFor="customerName" className="block text-xs font-medium text-zinc-600 mb-1.5">
                Ismingiz
              </label>
              <input
                id="customerName"
                type="text"
                required
                maxLength={80}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Masalan: Jasur Karimov"
                className="w-full h-12 px-3.5 border border-zinc-300 bg-white text-sm text-zinc-900 focus:outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label htmlFor="customerPhone" className="block text-xs font-medium text-zinc-600 mb-1.5">
                Telefon raqami (+998)
              </label>
              <input
                id="customerPhone"
                type="tel"
                required
                inputMode="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(formatUzPhone(e.target.value))}
                placeholder="+998901234567"
                className="w-full h-12 px-3.5 border border-zinc-300 bg-white text-sm text-zinc-900 tabular-nums focus:outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label htmlFor="customerAddress" className="block text-xs font-medium text-zinc-600 mb-1.5">
                Yetkazib berish manzili
              </label>
              <textarea
                id="customerAddress"
                required
                rows={3}
                maxLength={300}
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                placeholder="Shahar/tuman, ko'cha, uy raqami"
                className="w-full p-3.5 border border-zinc-300 bg-white text-sm text-zinc-900 focus:outline-none focus:border-zinc-900 resize-none"
              />
            </div>
          </section>

          {/* Card-to-Card Payment Instructions */}
          <section className="bg-white border border-zinc-200 p-5 sm:p-6 space-y-5">
            <h2 className="text-base font-semibold text-zinc-900">2. Karta orqali to'lov</h2>

            <div className="bg-[#F4F4F2] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-zinc-500">
                  {storeSettings.bankName || 'Do‘kon kartasi'}
                </span>
                <span className="text-sm font-semibold text-zinc-900 tabular-nums">
                  {formatUzs(totalAmount)}
                </span>
              </div>

              <div>
                <p className="text-xs text-zinc-500 mb-1">Karta raqami</p>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xl sm:text-2xl font-semibold tracking-wider text-zinc-900 tabular-nums select-all">
                    {formatCardNumber(storeSettings.cardNumber)}
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyCard}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-zinc-900 text-white text-xs font-medium hover:bg-zinc-800 whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Nusxalandi' : 'Raqamni nusxalash'}</span>
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs text-zinc-500 mb-0.5">Karta egasi</p>
                <p className="text-sm font-medium text-zinc-900">{storeSettings.cardHolder}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs text-zinc-600 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-zinc-700 shrink-0 mt-0.5" />
              <p>
                Xavfsizlik eslatmasi: Sanetti hech qachon sizning karta raqamingizni, amal muddatini yoki SMS kodingizni so'ramaydi. To'lovni o'z bank ilovangizda o'tkazing va chek skrinshotini yuklang.
              </p>
            </div>

            {/* Receipt Uploader */}
            <div>
              <p className="text-sm font-medium text-zinc-900 mb-2">3. To'lov cheki skrinshoti</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              {receiptDataUrl ? (
                <div className="border border-zinc-200 p-3 flex items-center gap-4 bg-[#FAFAFA]">
                  <img
                    src={receiptDataUrl}
                    alt="Yuklangan to'lov cheki"
                    className="w-20 h-24 object-cover border border-zinc-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-zinc-900 truncate">{receiptFileName}</p>
                    <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                      Siqilgan hajm: {receiptSizeKB} KB
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-2 text-xs font-medium text-zinc-900 underline underline-offset-4 cursor-pointer"
                    >
                      Boshqa rasm tanlash
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReceiptDataUrl('');
                      setReceiptFileName('');
                      setReceiptSizeKB(0);
                    }}
                    aria-label="Chekni olib tashlash"
                    className="p-2 text-zinc-400 hover:text-red-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={compressing}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-7 px-4 border border-dashed border-zinc-300 hover:border-zinc-900 bg-[#FAFAFA] transition-colors flex flex-col items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload className="w-5 h-5 text-zinc-500" />
                  <span className="text-sm font-medium text-zinc-900">
                    {compressing ? 'Rasm siqilmoqda...' : 'Chek skrinshotini yuklash'}
                  </span>
                  <span className="text-xs text-zinc-500">
                    JPG, PNG yoki WebP · avtomatik siqiladi
                  </span>
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Order Summary Column */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-zinc-200 p-5 sm:p-6 lg:sticky lg:top-24">
            <h2 className="text-base font-semibold text-zinc-900 mb-4">Buyurtma tarkibi</h2>
            <div className="divide-y divide-zinc-100 mb-5">
              {items.map((item) => (
                <div key={item.key} className="py-3 flex gap-3">
                  <div className="w-14 h-18 bg-[#F2F2F0] shrink-0 overflow-hidden">
                    <SafeImage
                      imageUrl={item.imageUrl}
                      imageRef={item.imageRef}
                      alt={item.productName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-zinc-900 truncate">{item.productName}</p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {item.colorName} · {item.size} · {item.quantity} dona
                    </p>
                    <p className="text-sm font-medium text-zinc-900 tabular-nums mt-1">
                      {formatUzs(item.unitPrice * item.quantity)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-zinc-200 pt-4 space-y-2 text-sm mb-6">
              <div className="flex justify-between text-zinc-500">
                <span>Yetkazib berish</span>
                <span>Kelishiladi</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-zinc-900">
                <span>Jami to'lov</span>
                <span className="tabular-nums">{formatUzs(totalAmount)}</span>
              </div>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || compressing || items.length === 0}
              className="w-full h-13 bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800 disabled:bg-zinc-300 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {submitting ? 'Yuborilmoqda...' : 'Buyurtmani tasdiqlash'}
            </button>

            <p className="text-xs text-zinc-500 mt-4 leading-relaxed">
              {storeSettings.deliveryNote}
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
