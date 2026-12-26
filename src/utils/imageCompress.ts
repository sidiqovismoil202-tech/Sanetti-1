export interface CompressedImageResult {
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/webp';
  sizeKB: number;
  width: number;
  height: number;
}

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Rasmni o'qib bo'lmadi. Iltimos, JPG, PNG yoki WebP formatini tanlang."));
    };
    img.src = url;
  });
}

function estimateBase64Bytes(dataUrl: string): number {
  const idx = dataUrl.indexOf(',');
  if (idx === -1) return dataUrl.length;
  return Math.ceil(((dataUrl.length - idx - 1) * 3) / 4);
}

/**
 * Compresses an uploaded photo in the browser so it stays safely under Firestore's
 * free-tier limits while remaining crisp on mobile screens.
 */
export async function compressImageFile(
  file: File,
  options: { maxDimension?: number; maxChars?: number; initialQuality?: number } = {},
): Promise<CompressedImageResult> {
  const typeLower = (file.type || '').toLowerCase();
  if (typeLower && !ALLOWED_TYPES.has(typeLower) && !typeLower.startsWith('image/')) {
    throw new Error("Faqat rasm fayllarini (JPG, PNG, WebP) yuklash mumkin.");
  }
  if (typeLower === 'image/svg+xml') {
    throw new Error("SVG fayllarga ruxsat berilmaydi. JPG, PNG yoki WebP tanlang.");
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error("Fayl hajmi juda katta (20 MB dan kichik rasm tanlang).");
  }

  const maxDimStart = options.maxDimension ?? 900;
  const maxChars = options.maxChars ?? 240_000;
  const img = await loadImage(file);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error("Brauzer rasmni qayta ishlay olmadi.");
  }

  // Prefer JPEG for maximum cross-browser compatibility and predictable compression
  const mimeType: 'image/jpeg' = 'image/jpeg';
  let maxDim = maxDimStart;
  let quality = options.initialQuality ?? 0.78;
  let dataUrl = '';
  let outW = img.naturalWidth;
  let outH = img.naturalHeight;

  for (let attempt = 0; attempt < 7; attempt++) {
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    outW = Math.max(1, Math.round(img.naturalWidth * scale));
    outH = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.width = outW;
    canvas.height = outH;

    // White background so transparent PNGs compress cleanly to JPEG
    ctx.fillStyle = '#F2F2F0';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, 0, 0, outW, outH);

    dataUrl = canvas.toDataURL(mimeType, quality);
    if (dataUrl.length <= maxChars) {
      return {
        dataUrl,
        mimeType,
        sizeKB: Math.round(estimateBase64Bytes(dataUrl) / 1024),
        width: outW,
        height: outH,
      };
    }

    if (quality > 0.52) {
      quality = Number((quality - 0.12).toFixed(2));
    } else {
      maxDim = Math.round(maxDim * 0.78);
      quality = 0.68;
    }
  }

  if (dataUrl.length > maxChars) {
    throw new Error("Rasmni kerakli hajmgacha siqib bo'lmadi. Iltimos, boshqa rasm tanlang.");
  }

  return {
    dataUrl,
    mimeType,
    sizeKB: Math.round(estimateBase64Bytes(dataUrl) / 1024),
    width: outW,
    height: outH,
  };
}
