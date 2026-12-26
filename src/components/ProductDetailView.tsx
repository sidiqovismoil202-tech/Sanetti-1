import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, ShoppingBag } from 'lucide-react';
import { CATEGORY_LABELS, SIZES, type Product, type SizeKey } from '../types';
import { formatUzs, getColorTotalStock, getStockForSize } from '../utils/format';
import { SafeImage } from './SafeImage';

interface ProductDetailViewProps {
  product: Product;
  onBack: () => void;
  onAddToCart: (payload: {
    product: Product;
    colorId: string;
    size: SizeKey;
  }) => void;
}

export function ProductDetailView({ product, onBack, onAddToCart }: ProductDetailViewProps) {
  const firstAvailableColor = useMemo(
    () => product.colors.find((c) => getColorTotalStock(c) > 0) || product.colors[0],
    [product],
  );

  const [selectedColorId, setSelectedColorId] = useState<string>(firstAvailableColor?.id || '');
  const [selectedSize, setSelectedSize] = useState<SizeKey | null>(null);
  const [addedFlash, setAddedFlash] = useState(false);

  useEffect(() => {
    setSelectedColorId(firstAvailableColor?.id || '');
    setSelectedSize(null);
  }, [product.id, firstAvailableColor?.id]);

  const activeColor = useMemo(
    () => product.colors.find((c) => c.id === selectedColorId) || firstAvailableColor,
    [product.colors, selectedColorId, firstAvailableColor],
  );

  const selectedStock = useMemo(() => {
    if (!activeColor || !selectedSize) return 0;
    return getStockForSize(activeColor, selectedSize);
  }, [activeColor, selectedSize]);

  const handleSelectColor = (colorId: string) => {
    const target = product.colors.find((c) => c.id === colorId);
    if (!target || getColorTotalStock(target) <= 0) return;
    setSelectedColorId(colorId);
    // Reset size if current size is out of stock in the newly selected color
    if (selectedSize && getStockForSize(target, selectedSize) <= 0) {
      setSelectedSize(null);
    }
  };

  const handleAdd = () => {
    if (!activeColor || !selectedSize || selectedStock <= 0) return;
    onAddToCart({ product, colorId: activeColor.id, size: selectedSize });
    setAddedFlash(true);
    window.setTimeout(() => setAddedFlash(false), 1600);
  };

  if (!activeColor) return null;

  const totalColorStock = getColorTotalStock(activeColor);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-900 mb-6 min-h-[40px] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Katalogga qaytish</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Studio Image Gallery */}
        <div className="lg:col-span-7">
          <div className="aspect-[3/4] sm:aspect-[4/4] lg:aspect-[3/4] max-h-[760px] w-full bg-[#F2F2F0] overflow-hidden">
            <SafeImage
              imageUrl={activeColor.imageUrl}
              imageRef={activeColor.imageRef}
              alt={`${product.name} — ${activeColor.name}`}
              className="w-full h-full object-cover transition-opacity duration-200"
            />
          </div>

          {product.colors.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-3 mt-3">
              {product.colors.map((color) => {
                const cStock = getColorTotalStock(color);
                const isSelected = color.id === activeColor.id;
                return (
                  <button
                    key={color.id}
                    type="button"
                    disabled={cStock <= 0}
                    onClick={() => handleSelectColor(color.id)}
                    className={`aspect-[3/4] bg-[#F2F2F0] overflow-hidden border transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      isSelected ? 'border-zinc-900 ring-1 ring-zinc-900' : 'border-transparent hover:border-zinc-300'
                    }`}
                    title={cStock <= 0 ? `${color.name} (tugagan)` : color.name}
                  >
                    <SafeImage
                      imageUrl={color.imageUrl}
                      imageRef={color.imageRef}
                      alt={color.name}
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <p className="text-xs text-zinc-500 tracking-wide mb-2">
            {CATEGORY_LABELS[product.category]}
            {product.isDemo ? ' · Namunaviy katalog' : ''}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-zinc-900 leading-tight mb-3">
            {product.name}
          </h1>
          <p className="text-xl sm:text-2xl font-semibold text-zinc-900 tabular-nums mb-6">
            {formatUzs(product.price)}
          </p>

          <p className="text-sm sm:text-[15px] text-zinc-600 leading-relaxed mb-8 max-w-prose">
            {product.description || "Sifatli matodan tayyorlangan zamonaviy erkaklar kiyimi."}
          </p>

          <div className="border-t border-zinc-200 pt-6 mb-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-zinc-900">Rang</span>
              <span className="text-sm text-zinc-600">{activeColor.name}</span>
            </div>
            <div className="flex flex-wrap gap-3">
              {product.colors.map((color) => {
                const cStock = getColorTotalStock(color);
                const isSelected = color.id === activeColor.id;
                const isOut = cStock <= 0;
                return (
                  <button
                    key={color.id}
                    type="button"
                    disabled={isOut}
                    onClick={() => handleSelectColor(color.id)}
                    className={`inline-flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] border text-sm transition-colors ${
                      isOut
                        ? 'border-zinc-200 text-zinc-400 bg-zinc-50 line-through cursor-not-allowed opacity-60'
                        : isSelected
                          ? 'border-zinc-900 bg-zinc-900 text-white cursor-pointer'
                          : 'border-zinc-300 bg-white text-zinc-800 hover:border-zinc-900 cursor-pointer'
                    }`}
                  >
                    <span
                      className="w-4 h-4 border border-zinc-300 shrink-0"
                      style={{ backgroundColor: color.hex }}
                    />
                    <span className="whitespace-nowrap">{color.name}</span>
                    {isOut && <span className="text-xs no-underline">(tugagan)</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mb-8">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-zinc-900">Razmer</span>
              <span className="text-xs text-zinc-500 tabular-nums">
                {selectedSize
                  ? `Omborda: ${selectedStock} dona`
                  : totalColorStock > 0
                    ? `Jami mavjud: ${totalColorStock} dona`
                    : 'Ushbu rang tugagan'}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {SIZES.map((size) => {
                const qty = getStockForSize(activeColor, size);
                const isOut = qty <= 0;
                const isSelected = selectedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={isOut}
                    onClick={() => setSelectedSize(size)}
                    className={`h-12 border text-sm font-medium transition-colors flex flex-col items-center justify-center ${
                      isOut
                        ? 'border-zinc-200 bg-zinc-50 text-zinc-300 line-through cursor-not-allowed'
                        : isSelected
                          ? 'border-zinc-900 bg-zinc-900 text-white cursor-pointer'
                          : 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-900 cursor-pointer'
                    }`}
                  >
                    <span>{size}</span>
                  </button>
                );
              })}
            </div>
            {!selectedSize && totalColorStock > 0 && (
              <p className="text-xs text-zinc-500 mt-2.5">
                Savatga qo'shish uchun razmerni tanlang.
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={!selectedSize || selectedStock <= 0}
            onClick={handleAdd}
            className={`w-full h-13 flex items-center justify-center gap-2 text-sm font-medium transition-colors ${
              addedFlash
                ? 'bg-emerald-700 text-white cursor-pointer'
                : !selectedSize || selectedStock <= 0
                  ? 'bg-zinc-200 text-zinc-500 cursor-not-allowed'
                  : 'bg-zinc-900 text-white hover:bg-zinc-800 cursor-pointer'
            }`}
          >
            {addedFlash ? (
              <>
                <Check className="w-4 h-4" />
                <span>Savatga qo'shildi</span>
              </>
            ) : totalColorStock <= 0 ? (
              <span>Tugagan</span>
            ) : (
              <>
                <ShoppingBag className="w-4 h-4" />
                <span>Savatga qo'shish</span>
              </>
            )}
          </button>

          <div className="mt-8 pt-6 border-t border-zinc-200 space-y-2 text-xs text-zinc-500 leading-relaxed">
            <p>To'lov: kartadan kartaga o'tkazma va chek skrinshotini yuklash orqali.</p>
            <p>Yetkazib berish: Toshkent bo'ylab 1 kun, viloyatlarga 2–4 kun.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
