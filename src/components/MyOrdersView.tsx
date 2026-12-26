import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { fetchMyOrders, fetchOrderReceipt } from '../services/firestoreService';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type LocalOrderSummary,
  type OrderReceipt,
  type OrderRecord,
} from '../types';
import { formatShortDate, formatUzs } from '../utils/format';
import { Eye, X } from 'lucide-react';

interface MyOrdersViewProps {
  user: User | null;
  authReady: boolean;
  localOrders: LocalOrderSummary[];
}

export function MyOrdersView({ user, authReady, localOrders }: MyOrdersViewProps) {
  const [cloudOrders, setCloudOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [receiptPreview, setReceiptPreview] = useState<OrderReceipt | null>(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);

  useEffect(() => {
    if (!authReady || !user) {
      setCloudOrders([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchMyOrders(user.uid)
      .then((rows) => {
        if (!cancelled) setCloudOrders(rows);
      })
      .catch(() => {
        if (!cancelled) setError("Buyurtmalarni yuklashda xatolik yuz berdi.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setError("Kirish amalga oshmadi. Qayta urinib ko'ring.");
    } finally {
      setSigningIn(false);
    }
  };

  const handleViewReceipt = async (receiptId: string) => {
    setLoadingReceipt(true);
    try {
      const rcp = await fetchOrderReceipt(receiptId);
      if (rcp) setReceiptPreview(rcp);
    } catch {
      setError("Chekni ochishda xatolik yuz berdi.");
    } finally {
      setLoadingReceipt(false);
    }
  };

  const statusTone = (status: string) => {
    if (status === 'tasdiqlandi' || status === 'yetkazildi') return 'text-emerald-700';
    if (status === 'rad etildi' || status === 'bekor qilindi') return 'text-red-700';
    return 'text-amber-700';
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-zinc-900">
            Buyurtmalarim
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Faqat o'zingizning buyurtmalaringiz ko'rinadi — boshqalarning ma'lumotlari maxfiy saqlanadi.
          </p>
        </div>

        {!user && (
          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleSignIn}
            className="px-5 py-2.5 border border-zinc-900 text-zinc-900 text-xs sm:text-sm font-medium hover:bg-zinc-900 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {signingIn ? 'Kirilmoqda...' : 'Google bilan kirish'}
          </button>
        )}
      </div>

      {error && (
        <div className="mb-6 p-3.5 bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {user ? (
        loading ? (
          <div className="py-12 text-center text-sm text-zinc-500">Yuklanmoqda...</div>
        ) : cloudOrders.length === 0 ? (
          <div className="bg-white border border-zinc-200 p-10 text-center text-sm text-zinc-500">
            Hisobingizda hali buyurtmalar mavjud emas.
          </div>
        ) : (
          <div className="space-y-4">
            {cloudOrders.map((order) => (
              <div key={order.id} className="bg-white border border-zinc-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100">
                  <div>
                    <p className="text-sm font-semibold text-zinc-900 tabular-nums">
                      #{order.orderCode}
                    </p>
                    <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                      {formatShortDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="text-right text-xs space-y-0.5">
                    <p>
                      To'lov:{' '}
                      <span className={`font-semibold ${statusTone(order.paymentStatus)}`}>
                        {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                      </span>
                    </p>
                    <p>
                      Holat:{' '}
                      <span className={`font-semibold ${statusTone(order.orderStatus)}`}>
                        {ORDER_STATUS_LABELS[order.orderStatus]}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 text-sm text-zinc-700">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between gap-4">
                      <span>
                        {item.productName}{' '}
                        <span className="text-zinc-500">
                          ({item.colorName}, {item.size}) × {item.quantity}
                        </span>
                      </span>
                      <span className="tabular-nums shrink-0">{formatUzs(item.lineTotal)}</span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-zinc-900 tabular-nums">
                    Jami: {formatUzs(order.totalAmount)}
                  </p>
                  {order.receiptId && (
                    <button
                      type="button"
                      disabled={loadingReceipt}
                      onClick={() => handleViewReceipt(order.receiptId)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-900 underline underline-offset-4 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Yuklangan chek</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-4">
          {localOrders.length === 0 ? (
            <div className="bg-white border border-zinc-200 p-10 text-center">
              <p className="text-sm text-zinc-600 mb-2">
                Hali ushbu qurilmada buyurtma berilmagan.
              </p>
              <p className="text-xs text-zinc-500">
                Buyurtmalarni barcha qurilmalarda kuzatish uchun Google bilan kiring.
              </p>
            </div>
          ) : (
            localOrders.map((order) => (
              <div key={order.id} className="bg-white border border-zinc-200 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-zinc-900 tabular-nums">
                      #{order.orderCode}
                    </p>
                    <p className="text-xs text-zinc-500 tabular-nums">
                      {formatShortDate(order.createdAtIso)}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="text-amber-700 font-medium">
                      To'lov: {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                    </p>
                    <p className="text-zinc-600">
                      Holat: {ORDER_STATUS_LABELS[order.orderStatus]}
                    </p>
                  </div>
                </div>
                <div className="text-xs text-zinc-600 space-y-1">
                  {order.itemsPreview.map((line, idx) => (
                    <p key={idx}>{line}</p>
                  ))}
                </div>
                <p className="text-sm font-semibold text-zinc-900 tabular-nums pt-2 border-t border-zinc-100">
                  Jami: {formatUzs(order.totalAmount)}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {receiptPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="bg-white max-w-lg w-full p-4 relative">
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
              alt="To'lov cheki"
              className="w-full max-h-[75vh] object-contain bg-[#F4F4F2]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
