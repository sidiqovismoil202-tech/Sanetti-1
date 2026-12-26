import type { Timestamp } from 'firebase/firestore';

export type CategoryKey = 'koylaklar' | 'kurtkalar';
export type SizeKey = 'S' | 'M' | 'L' | 'XL' | 'XXL';

export const SIZES: SizeKey[] = ['S', 'M', 'L', 'XL', 'XXL'];

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  koylaklar: "Ko'ylaklar",
  kurtkalar: 'Kurtkalar',
};

export type SizeStockMap = Record<SizeKey, number>;

export interface ProductColorVariant {
  id: string;
  name: string;
  hex: string;
  /** Static asset URL (e.g. /src/assets/images/...) when using bundled imagery */
  imageUrl: string;
  /** Firestore doc ID inside /productImages/{imageRef} for uploaded photos */
  imageRef: string;
  sizes: SizeStockMap;
}

export interface Product {
  id: string;
  name: string;
  category: CategoryKey;
  description: string;
  price: number;
  colors: ProductColorVariant[];
  active: boolean;
  isDemo?: boolean;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface CartItem {
  key: string; // `${productId}__${colorId}__${size}`
  productId: string;
  productName: string;
  category: CategoryKey;
  colorId: string;
  colorName: string;
  colorHex: string;
  size: SizeKey;
  unitPrice: number;
  quantity: number;
  maxStock: number;
  imageUrl: string;
  imageRef: string;
}

export interface StoreSettings {
  cardNumber: string;
  cardHolder: string;
  bankName: string;
  deliveryNote: string;
  updatedAt?: Timestamp | Date | null;
}

export type PaymentStatus = 'tekshirilmoqda' | 'tasdiqlandi' | 'rad etildi';
export type OrderStatus = 'yangi' | 'tasdiqlandi' | 'yetkazildi' | 'bekor qilindi';
export type SmsStatus = 'yuborildi' | 'xato' | 'sozlanmagan' | 'kutilmoqda';

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  tekshirilmoqda: 'Tekshirilmoqda',
  tasdiqlandi: 'Tasdiqlandi',
  'rad etildi': 'Rad etildi',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  yangi: 'Yangi',
  tasdiqlandi: 'Tasdiqlandi',
  yetkazildi: 'Yetkazildi',
  'bekor qilindi': 'Bekor qilindi',
};

export const SMS_STATUS_LABELS: Record<SmsStatus, string> = {
  yuborildi: 'Yuborildi',
  xato: 'Xato',
  sozlanmagan: 'Sozlanmagan',
  kutilmoqda: 'Kutilmoqda',
};

export interface OrderItem {
  productId: string;
  productName: string;
  category: CategoryKey;
  colorId: string;
  colorName: string;
  size: SizeKey;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: OrderItem[];
  totalAmount: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  stockDeducted: boolean;
  receiptId: string;
  ownerUid: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface OrderReceipt {
  id: string;
  orderId: string;
  imageDataUrl: string;
  fileName: string;
  ownerUid: string;
  createdAt?: Timestamp | Date | null;
}

export interface SmsLog {
  orderId: string;
  status: 'yuborildi' | 'xato' | 'sozlanmagan';
  errorMessage: string;
  createdAt?: Timestamp | Date | null;
}

export interface LocalOrderSummary {
  id: string;
  orderCode: string;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  createdAtIso: string;
  itemCount: number;
  itemsPreview: string[];
  smsStatus: SmsStatus;
}

export type AppView =
  | { page: 'home' }
  | { page: 'category'; category: CategoryKey }
  | { page: 'product'; productId: string }
  | { page: 'checkout' }
  | { page: 'my-orders' }
  | { page: 'admin' };
