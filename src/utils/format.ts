import { SIZES, type Product, type ProductColorVariant, type SizeKey, type SizeStockMap } from '../types';

export function formatUzs(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so'm`;
}

export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

export function formatUzPhone(input: string): string {
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('998')) {
    digits = digits.slice(3);
  }
  digits = digits.slice(0, 9);
  return `+998${digits}`;
}

export function isValidUzPhone(phone: string): boolean {
  return /^\+998\d{9}$/.test(phone);
}

export function displayUzPhone(phone: string): string {
  const m = phone.match(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/);
  if (!m) return phone;
  return `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}`;
}

export function generateDocId(prefix = 'id'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
  return `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateOrderCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const letter = chars[Math.floor(Math.random() * chars.length)];
  return `SNT-${letter}${num}`;
}

export function isSafeImageSrc(src: string | undefined | null): boolean {
  if (!src || typeof src !== 'string') return false;
  if (src.startsWith('/src/assets/')) return true;
  if (
    src.startsWith('data:image/jpeg;base64,') ||
    src.startsWith('data:image/jpg;base64,') ||
    src.startsWith('data:image/png;base64,') ||
    src.startsWith('data:image/webp;base64,')
  ) {
    return true;
  }
  return false;
}

export function emptySizeStock(): SizeStockMap {
  return { S: 0, M: 0, L: 0, XL: 0, XXL: 0 };
}

export function getStockForSize(color: ProductColorVariant, size: SizeKey): number {
  const val = Number(color.sizes?.[size] ?? 0);
  return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
}

export function getColorTotalStock(color: ProductColorVariant): number {
  return SIZES.reduce((sum, s) => sum + getStockForSize(color, s), 0);
}

export function getProductTotalStock(product: Product): number {
  return product.colors.reduce((sum, c) => sum + getColorTotalStock(c), 0);
}

export function formatShortDate(value: unknown): string {
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    date = (value as { toDate: () => Date }).toDate();
  } else if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date) return '—';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} ${hh}:${min}`;
}
