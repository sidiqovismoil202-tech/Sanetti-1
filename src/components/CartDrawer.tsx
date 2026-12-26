import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem } from '../types';
import { formatUzs } from '../utils/format';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (key: string, nextQty: number) => void;
  onRemove: (key: string) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemove,
  onCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        <div className="px-5 h-16 border-b border-zinc-200 flex items-center justify-between shrink-0">
          <h2 className="text-base font-semibold text-zinc-900">
            Savat <span className="text-zinc-400 font-normal tabular-nums">({items.reduce((s, i) => s + i.quantity, 0)})</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Savatni yopish"
            className="w-11 h-11 -mr-2 flex items-center justify-center text-zinc-500 hover:text-zinc-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
            <ShoppingBag className="w-10 h-10 text-zinc-300 stroke-[1.25] mb-3" />
            <p className="text-sm font-medium text-zinc-900 mb-1">Savatingiz bo'sh</p>
            <p className="text-sm text-zinc-500 mb-6">
              Yoqtirgan ko'ylak yoki kurtkangizni tanlang.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800 cursor-pointer"
            >
              Xaridni davom ettirish
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 px-5">
              {items.map((item) => (
                <div key={item.key} className="py-4 flex gap-4">
                  <div className="w-20 h-24 shrink-0 bg-[#F2F2F0] overflow-hidden">
                    <SafeImage
                      imageUrl={item.imageUrl}
                      imageRef={item.imageRef}
                      alt={item.productName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-zinc-900 leading-snug line-clamp-2">
                          {item.productName}
                        </p>
                        <button
                          type="button"
                          onClick={() => onRemove(item.key)}
                          aria-label="O'chirish"
                          className="p-1 text-zinc-400 hover:text-red-600 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-zinc-500 mt-1 flex items-center gap-1.5">
                        <span
                          className="inline-block w-2.5 h-2.5 border border-zinc-300 shrink-0"
                          style={{ backgroundColor: item.colorHex }}
                        />
                        <span>{item.colorName}</span>
                        <span aria-hidden="true">·</span>
                        <span>Razmer: {item.size}</span>
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center border border-zinc-200">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, item.quantity - 1)}
                          aria-label="Kamaytirish"
                          className="w-9 h-9 flex items-center justify-center text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, item.quantity + 1)}
                          disabled={item.quantity >= item.maxStock}
                          aria-label="Ko'paytirish"
                          className="w-9 h-9 flex items-center justify-center text-zinc-600 hover:bg-zinc-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-sm font-semibold text-zinc-900 tabular-nums">
                        {formatUzs(item.unitPrice * item.quantity)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-5 border-t border-zinc-200 bg-[#FAFAFA] shrink-0 pb-safe">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm text-zinc-600">Jami summa</span>
                <span className="text-lg font-semibold text-zinc-900 tabular-nums">
                  {formatUzs(subtotal)}
                </span>
              </div>
              <button
                type="button"
                onClick={onCheckout}
                className="w-full py-3.5 bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Buyurtma berish
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
