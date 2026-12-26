# Sanetti — Security Specification (Phase 0)

## 1. Data Invariants
1. Only a verified administrator (`sidiqovismoil202@gmail.com` with `email_verified == true` or listed in `/admins/{uid}`) may create, update, or delete products, product images, or store card settings.
2. Customers may NEVER read other customers' orders, phone numbers, addresses, payment receipts, or SMS logs.
3. Orders can only be created in initial state (`paymentStatus: 'tekshirilmoqda'`, `orderStatus: 'yangi'`, `stockDeducted: false`) with server timestamps (`request.time`).
4. Order `ownerUid` must strictly match `request.auth.uid` for signed-in users or `'guest'` for unauthenticated shoppers.
5. Product and receipt images must be strictly raster data URLs (`jpeg`/`png`/`webp`, never `svg+xml`) and bounded under 260–280 KB to fit safely inside Firestore free-tier limits.
6. Only admins can transition order status or payment status, and `createdAt`/`ownerUid` are immutable.
7. Eskiz.uz credentials (`ESKIZ_EMAIL`, `ESKIZ_PASSWORD`, `STORE_PHONE_NUMBER`) live strictly in server-side `process.env` and are never exposed to the client or Firestore.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unverified Admin Email Spoof**: Auth token with `email: 'sidiqovismoil202@gmail.com'`, `email_verified: false` creating `/products/p1` -> `PERMISSION_DENIED`.
2. **Pre-Confirmed Order Injection**: Guest creating `/orders/o1` with `paymentStatus: 'tasdiqlandi'` -> `PERMISSION_DENIED`.
3. **Order Ownership Spoofing**: Signed-in user `u1` creating `/orders/o2` with `ownerUid: 'u2'` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Order**: Creating `/orders/o3` with extra ghost field `isPaid: true` -> `PERMISSION_DENIED`.
5. **Cross-Customer PII Read**: Signed-in customer `u1` reading `/orders/{orderBelongingToU2}` -> `PERMISSION_DENIED`.
6. **Blanket Order List Scraping**: Unauthenticated or non-admin customer calling `list /orders` without `where('ownerUid', '==', uid)` -> `PERMISSION_DENIED`.
7. **Cross-Customer Receipt Read**: Signed-in customer `u1` reading `/orderReceipts/{receiptBelongingToU2}` -> `PERMISSION_DENIED`.
8. **XSS SVG Upload via Receipt**: Uploading `imageDataUrl: 'data:image/svg+xml;base64,...'` to `/orderReceipts/r1` -> `PERMISSION_DENIED`.
9. **Denial-of-Wallet Oversized Receipt**: Uploading 500 KB `imageDataUrl` to `/orderReceipts/r2` -> `PERMISSION_DENIED`.
10. **Non-Admin Store Card Hijack**: Customer updating `/settings/store` `cardNumber` -> `PERMISSION_DENIED`.
11. **Non-Admin Order Status Tampering**: Customer updating `/orders/o1` `orderStatus: 'tasdiqlandi'` -> `PERMISSION_DENIED`.
12. **Poisoned Document ID**: Creating `/orders/invalid$id%with<script>` or 200-char ID -> `PERMISSION_DENIED`.
