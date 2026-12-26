import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_STORE_SETTINGS, STARTER_PRODUCTS } from '../data/starterCatalog';
import {
  SIZES,
  type CartItem,
  type OrderItem,
  type OrderReceipt,
  type OrderRecord,
  type OrderStatus,
  type PaymentStatus,
  type Product,
  type ProductColorVariant,
  type SmsLog,
  type SmsStatus,
  type StoreSettings,
} from '../types';
import { generateDocId, generateOrderCode, getStockForSize } from '../utils/format';

// In-memory cache for compressed product images so each imageId is fetched once per session
const imageCache = new Map<string, string>();

export function cacheProductImage(imageRef: string, dataUrl: string): void {
  if (imageRef && dataUrl) {
    imageCache.set(imageRef, dataUrl);
  }
}

export async function fetchProductImage(imageRef: string): Promise<string | null> {
  if (!imageRef) return null;
  const cached = imageCache.get(imageRef);
  if (cached) return cached;
  try {
    const snap = await getDoc(doc(db, 'productImages', imageRef));
    if (!snap.exists()) return null;
    const data = snap.data() as { imageDataUrl?: string };
    if (typeof data.imageDataUrl === 'string' && data.imageDataUrl.length > 0) {
      imageCache.set(imageRef, data.imageDataUrl);
      return data.imageDataUrl;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `productImages/${imageRef}`);
  }
}

export async function saveProductImage(dataUrl: string, mimeType: 'image/jpeg' | 'image/webp' | 'image/png'): Promise<string> {
  const imageId = generateDocId('pimg');
  try {
    await setDoc(doc(db, 'productImages', imageId), {
      imageDataUrl: dataUrl,
      mimeType,
      createdAt: serverTimestamp(),
    });
    cacheProductImage(imageId, dataUrl);
    return imageId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `productImages/${imageId}`);
  }
}

function normalizeProductDoc(id: string, data: Record<string, unknown>): Product {
  const rawColors = Array.isArray(data.colors) ? data.colors : [];
  const colors: ProductColorVariant[] = rawColors.map((item, idx) => {
    const c = (item || {}) as Record<string, unknown>;
    const rawSizes = (c.sizes || {}) as Record<string, unknown>;
    return {
      id: typeof c.id === 'string' && c.id ? c.id : `clr_${idx}`,
      name: typeof c.name === 'string' ? c.name : 'Standart',
      hex: typeof c.hex === 'string' ? c.hex : '#18181B',
      imageUrl: typeof c.imageUrl === 'string' ? c.imageUrl : '',
      imageRef: typeof c.imageRef === 'string' ? c.imageRef : '',
      sizes: {
        S: Math.max(0, Math.floor(Number(rawSizes.S) || 0)),
        M: Math.max(0, Math.floor(Number(rawSizes.M) || 0)),
        L: Math.max(0, Math.floor(Number(rawSizes.L) || 0)),
        XL: Math.max(0, Math.floor(Number(rawSizes.XL) || 0)),
        XXL: Math.max(0, Math.floor(Number(rawSizes.XXL) || 0)),
      },
    };
  });

  return {
    id,
    name: String(data.name || ''),
    category: data.category === 'kurtkalar' ? 'kurtkalar' : 'koylaklar',
    description: String(data.description || ''),
    price: Math.max(0, Math.floor(Number(data.price) || 0)),
    colors,
    active: data.active !== false,
    createdAt: (data.createdAt as Product['createdAt']) ?? null,
    updatedAt: (data.updatedAt as Product['updatedAt']) ?? null,
  };
}

export async function fetchProducts(): Promise<Product[]> {
  try {
    const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeProductDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    // Fallback without orderBy in case composite/single field ordering fails
    try {
      const snap = await getDocs(query(collection(db, 'products'), limit(100)));
      return snap.docs.map((d) => normalizeProductDoc(d.id, d.data() as Record<string, unknown>));
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, 'products');
    }
  }
}

export interface ProductSaveInput {
  id?: string;
  name: string;
  category: 'koylaklar' | 'kurtkalar';
  description: string;
  price: number;
  colors: ProductColorVariant[];
  active: boolean;
}

function sanitizeColors(colors: ProductColorVariant[]): ProductColorVariant[] {
  return colors.slice(0, 10).map((c) => ({
    id: (c.id || generateDocId('clr')).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48),
    name: c.name.trim().slice(0, 40),
    hex: /^#[0-9a-fA-F]{6}$/.test(c.hex) ? c.hex : '#18181B',
    imageUrl: c.imageUrl.trim().slice(0, 200),
    imageRef: c.imageRef.trim().slice(0, 128),
    sizes: SIZES.reduce(
      (acc, size) => {
        acc[size] = Math.max(0, Math.min(9999, Math.floor(Number(c.sizes?.[size]) || 0)));
        return acc;
      },
      { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
    ),
  }));
}

export async function saveProduct(input: ProductSaveInput): Promise<string> {
  const isEdit = Boolean(input.id);
  const productId = input.id || generateDocId('prd');
  const payload = {
    name: input.name.trim().slice(0, 100),
    category: input.category,
    description: input.description.trim().slice(0, 1500),
    price: Math.max(1000, Math.min(100_000_000, Math.round(Number(input.price) || 0))),
    colors: sanitizeColors(input.colors),
    active: Boolean(input.active),
  };

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'products', productId), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'products', productId), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return productId;
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, `products/${productId}`);
  }
}

export async function updateProductPrice(productId: string, newPrice: number): Promise<void> {
  try {
    await updateDoc(doc(db, 'products', productId), {
      price: Math.max(1000, Math.min(100_000_000, Math.round(newPrice))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function seedStarterCatalog(): Promise<void> {
  try {
    const batch = writeBatch(db);
    STARTER_PRODUCTS.forEach((p, idx) => {
      const id = `sanetti_starter_${idx + 1}`;
      batch.set(doc(db, 'products', id), {
        name: p.name,
        category: p.category,
        description: p.description,
        price: p.price,
        colors: sanitizeColors(p.colors),
        active: p.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

// ---- Store Card Settings ----
export async function fetchStoreSettings(): Promise<StoreSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'store'));
    if (!snap.exists()) return DEFAULT_STORE_SETTINGS;
    const data = snap.data() as Partial<StoreSettings>;
    return {
      cardNumber: data.cardNumber || DEFAULT_STORE_SETTINGS.cardNumber,
      cardHolder: data.cardHolder || DEFAULT_STORE_SETTINGS.cardHolder,
      bankName: data.bankName || '',
      deliveryNote: data.deliveryNote || DEFAULT_STORE_SETTINGS.deliveryNote,
      updatedAt: data.updatedAt ?? null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/store');
  }
}

export async function saveStoreSettings(settings: Omit<StoreSettings, 'updatedAt'>): Promise<void> {
  const cleanCard = settings.cardNumber.replace(/[^0-9 ]/g, '').trim().slice(0, 24);
  try {
    await setDoc(doc(db, 'settings', 'store'), {
      cardNumber: cleanCard,
      cardHolder: settings.cardHolder.trim().slice(0, 80),
      bankName: settings.bankName.trim().slice(0, 60),
      deliveryNote: settings.deliveryNote.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/store');
  }
}

// ---- Orders, Receipts & Eskiz SMS ----
export interface PlaceOrderInput {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  cartItems: CartItem[];
  receiptDataUrl: string;
  receiptFileName: string;
}

export interface PlaceOrderResult {
  orderId: string;
  orderCode: string;
  totalAmount: number;
  smsStatus: SmsStatus;
  smsError: string;
}

export async function placeOrderWithReceipt(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const orderId = generateDocId('ord');
  const receiptId = generateDocId('rcp');
  const orderCode = generateOrderCode();
  const ownerUid = auth.currentUser?.uid || 'guest';

  const items: OrderItem[] = input.cartItems.slice(0, 20).map((it) => ({
    productId: it.productId,
    productName: it.productName.slice(0, 100),
    category: it.category,
    colorId: it.colorId,
    colorName: it.colorName.slice(0, 40),
    size: it.size,
    quantity: Math.max(1, Math.min(99, Math.floor(it.quantity))),
    unitPrice: Math.round(it.unitPrice),
    lineTotal: Math.round(it.unitPrice * Math.max(1, Math.min(99, Math.floor(it.quantity)))),
  }));

  const totalAmount = items.reduce((sum, it) => sum + it.lineTotal, 0);

  const batch = writeBatch(db);
  batch.set(doc(db, 'orderReceipts', receiptId), {
    orderId,
    imageDataUrl: input.receiptDataUrl,
    fileName: (input.receiptFileName || 'chek.jpg').slice(0, 120),
    ownerUid,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'orders', orderId), {
    orderCode,
    customerName: input.customerName.trim().slice(0, 80),
    customerPhone: input.customerPhone.trim(),
    customerAddress: input.customerAddress.trim().slice(0, 300),
    items,
    totalAmount,
    paymentStatus: 'tekshirilmoqda',
    orderStatus: 'yangi',
    stockDeducted: false,
    receiptId,
    ownerUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
  }

  // Trigger Eskiz.uz SMS via server-side proxy (never blocks order saving)
  let smsStatus: 'yuborildi' | 'xato' | 'sozlanmagan' = 'xato';
  let smsError = '';
  try {
    const resp = await fetch('/api/send-order-sms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderCode,
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),
        customerAddress: input.customerAddress.trim(),
        items,
        totalAmount,
      }),
    });
    const json = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      status?: 'yuborildi' | 'xato' | 'sozlanmagan';
      error?: string;
    };
    smsStatus = json.status || (json.ok ? 'yuborildi' : 'xato');
    smsError = typeof json.error === 'string' ? json.error.slice(0, 500) : '';
  } catch (err) {
    smsStatus = 'xato';
    smsError = err instanceof Error ? err.message.slice(0, 480) : "Server bilan bog'lanishda xato";
  }

  // Persist SMS outcome in create-once admin-readable smsLogs collection
  try {
    await setDoc(doc(db, 'smsLogs', orderId), {
      orderId,
      status: smsStatus,
      errorMessage: smsError,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal: order is already saved safely
  }

  return {
    orderId,
    orderCode,
    totalAmount,
    smsStatus,
    smsError,
  };
}

export async function fetchAdminOrders(): Promise<{
  orders: OrderRecord[];
  smsLogs: Record<string, SmsLog>;
}> {
  try {
    const [ordersSnap, smsSnap] = await Promise.all([
      getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'smsLogs'), limit(150))),
    ]);

    const orders: OrderRecord[] = ordersSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<OrderRecord, 'id'>),
    }));

    const smsLogs: Record<string, SmsLog> = {};
    smsSnap.docs.forEach((d) => {
      smsLogs[d.id] = d.data() as SmsLog;
    });

    return { orders, smsLogs };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchMyOrders(uid: string): Promise<OrderRecord[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('ownerUid', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<OrderRecord, 'id'>),
    }));
    return rows.sort((a, b) => {
      const ta = a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
      const tb = b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchOrderReceipt(receiptId: string): Promise<OrderReceipt | null> {
  if (!receiptId) return null;
  try {
    const snap = await getDoc(doc(db, 'orderReceipts', receiptId));
    if (!snap.exists()) return null;
    return {
      id: snap.id,
      ...(snap.data() as Omit<OrderReceipt, 'id'>),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `orderReceipts/${receiptId}`);
  }
}

/**
 * Atomically updates order & payment statuses and adjusts warehouse stock counts:
 * - Confirming (`tasdiqlandi`) deducts stock once (`stockDeducted: false -> true`).
 * - Cancelling (`bekor qilindi`) restores stock once (`stockDeducted: true -> false`).
 */
export async function updateOrderWithStockTransaction(
  orderId: string,
  nextPaymentStatus: PaymentStatus,
  nextOrderStatus: OrderStatus,
): Promise<{ stockAction: 'deducted' | 'restored' | 'none' }> {
  try {
    return await runTransaction(db, async (tx) => {
      const orderRef = doc(db, 'orders', orderId);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) {
        throw new Error('Buyurtma topilmadi.');
      }

      const order = orderSnap.data() as Omit<OrderRecord, 'id'>;
      const shouldHaveStockDeducted =
        nextOrderStatus === 'tasdiqlandi' ||
        nextOrderStatus === 'yetkazildi' ||
        (nextPaymentStatus === 'tasdiqlandi' && nextOrderStatus !== 'bekor qilindi');

      const mustDeduct = !order.stockDeducted && shouldHaveStockDeducted;
      const mustRestore = order.stockDeducted && nextOrderStatus === 'bekor qilindi';

      let stockAction: 'deducted' | 'restored' | 'none' = 'none';

      if (mustDeduct || mustRestore) {
        const distinctProductIds = Array.from(new Set(order.items.map((it) => it.productId)));
        const productDocs = new Map<string, Product>();

        // Read all affected products before executing any writes
        const snaps = await Promise.all(
          distinctProductIds.map((pid) => tx.get(doc(db, 'products', pid))),
        );
        snaps.forEach((snap, idx) => {
          if (snap.exists()) {
            productDocs.set(distinctProductIds[idx], normalizeProductDoc(snap.id, snap.data() as Record<string, unknown>));
          }
        });

        const modifiedProductIds = new Set<string>();

        for (const item of order.items) {
          const product = productDocs.get(item.productId);
          if (!product) {
            if (mustDeduct) {
              throw new Error(`"${item.productName}" mahsuloti bazada topilmadi. Avval uni katalogga qo'shing.`);
            }
            continue;
          }

          const colorIdx = product.colors.findIndex(
            (c) => c.id === item.colorId || c.name.toLowerCase() === item.colorName.toLowerCase(),
          );
          if (colorIdx === -1) {
            if (mustDeduct) {
              throw new Error(`"${item.productName}" uchun "${item.colorName}" rangi topilmadi.`);
            }
            continue;
          }

          const targetColor = product.colors[colorIdx];
          const currentQty = getStockForSize(targetColor, item.size);

          if (mustDeduct) {
            if (currentQty < item.quantity) {
              throw new Error(
                `Omborda yetarli son yo'q: ${item.productName} (${item.colorName}, ${item.size}). Mavjud: ${currentQty} ta, kerak: ${item.quantity} ta.`,
              );
            }
            targetColor.sizes[item.size] = currentQty - item.quantity;
            modifiedProductIds.add(product.id);
          } else if (mustRestore) {
            targetColor.sizes[item.size] = currentQty + item.quantity;
            modifiedProductIds.add(product.id);
          }
        }

        modifiedProductIds.forEach((pid) => {
          const product = productDocs.get(pid);
          if (!product) return;
          tx.update(doc(db, 'products', pid), {
            colors: sanitizeColors(product.colors),
            updatedAt: serverTimestamp(),
          });
        });

        stockAction = mustDeduct ? 'deducted' : 'restored';
      }

      const nextStockFlag = mustDeduct ? true : mustRestore ? false : order.stockDeducted;
      tx.update(orderRef, {
        paymentStatus: nextPaymentStatus,
        orderStatus: nextOrderStatus,
        stockDeducted: nextStockFlag,
        updatedAt: serverTimestamp(),
      });

      return { stockAction };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Omborda yetarli') ||
        error.message.includes('topilmadi') ||
        error.message.includes('rangi'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function fetchSmsConfigStatus(): Promise<{ configured: boolean; missing: string[] }> {
  try {
    const resp = await fetch('/api/sms-config-status');
    if (!resp.ok) return { configured: false, missing: ['SERVER'] };
    return (await resp.json()) as { configured: boolean; missing: string[] };
  } catch {
    return { configured: false, missing: ['SERVER'] };
  }
}
