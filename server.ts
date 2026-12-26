import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));

// ---- Eskiz.uz SMS token cache (memory only, never persisted or logged) ----
let cachedEskizToken: string | null = null;
let cachedTokenAt = 0;
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 20; // Refresh proactively every 20 days

// ---- Simple IP rate limiter for SMS notifications ----
const smsRateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 10;

function checkSmsRateLimit(ip: string): boolean {
  const now = Date.now();
  const history = (smsRateBuckets.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (history.length >= RATE_MAX_REQUESTS) {
    smsRateBuckets.set(ip, history);
    return false;
  }
  history.push(now);
  smsRateBuckets.set(ip, history);
  return true;
}

function normalizeUzPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 9) {
    return `998${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('998')) {
    return digits;
  }
  return digits;
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function formatUzs(amount: number): string {
  return Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function getMissingSmsEnv(): string[] {
  const missing: string[] = [];
  if (!process.env.ESKIZ_EMAIL?.trim()) missing.push('ESKIZ_EMAIL');
  if (!process.env.ESKIZ_PASSWORD?.trim()) missing.push('ESKIZ_PASSWORD');
  if (!process.env.STORE_PHONE_NUMBER?.trim()) missing.push('STORE_PHONE_NUMBER');
  return missing;
}

async function fetchEskizToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh && cachedEskizToken && Date.now() - cachedTokenAt < TOKEN_TTL_MS) {
    return cachedEskizToken;
  }
  const email = process.env.ESKIZ_EMAIL?.trim() || '';
  const password = process.env.ESKIZ_PASSWORD?.trim() || '';

  const body = new URLSearchParams();
  body.set('email', email);
  body.set('password', password);

  const response = await fetch('https://notify.eskiz.uz/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Eskiz login xatosi (HTTP ${response.status}): ${errText.slice(0, 180)}`);
  }

  const json = (await response.json()) as { data?: { token?: string }; message?: string };
  const token = json?.data?.token;
  if (!token || typeof token !== 'string') {
    throw new Error(json?.message || 'Eskiz token olinmadi');
  }

  cachedEskizToken = token;
  cachedTokenAt = Date.now();
  return token;
}

async function sendEskizSms(mobilePhone: string, message: string, retry = true): Promise<void> {
  const token = await fetchEskizToken(false);
  const from = (process.env.ESKIZ_FROM || '4546').trim();

  const body = new URLSearchParams();
  body.set('mobile_phone', mobilePhone);
  body.set('message', message);
  body.set('from', from);

  const response = await fetch('https://notify.eskiz.uz/api/message/sms/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
    signal: AbortSignal.timeout(12000),
  });

  if (response.status === 401 && retry) {
    cachedEskizToken = null;
    await fetchEskizToken(true);
    return sendEskizSms(mobilePhone, message, false);
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Eskiz SMS xatosi (HTTP ${response.status}): ${errText.slice(0, 220)}`);
  }
}

interface OrderSmsItem {
  productName?: unknown;
  colorName?: unknown;
  size?: unknown;
  quantity?: unknown;
}

// Health & config readiness endpoint (NEVER leaks secret values or phone numbers)
app.get('/api/sms-config-status', (_req: Request, res: Response) => {
  const missing = getMissingSmsEnv();
  res.json({
    configured: missing.length === 0,
    missing,
  });
});

// Send new order SMS notification to store owner via Eskiz.uz
app.post('/api/send-order-sms', async (req: Request, res: Response) => {
  const clientIp = req.ip || 'unknown';
  if (!checkSmsRateLimit(clientIp)) {
    res.status(429).json({
      ok: false,
      status: 'xato',
      error: "Juda ko'p SMS so'rov yuborildi. Birozdan so'ng qayta urinib ko'ring.",
    });
    return;
  }

  const missing = getMissingSmsEnv();
  if (missing.length > 0) {
    res.status(200).json({
      ok: false,
      status: 'sozlanmagan',
      error: `Eskiz.uz Secrets kiritilmagan: ${missing.join(', ')}`,
    });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const orderCode = cleanText(body.orderCode, 20);
  const customerName = cleanText(body.customerName, 80);
  const customerPhone = cleanText(body.customerPhone, 20);
  const customerAddress = cleanText(body.customerAddress, 200);
  const totalAmount = Number(body.totalAmount);
  const rawItems = Array.isArray(body.items) ? (body.items as OrderSmsItem[]) : [];

  if (
    !orderCode ||
    !customerName ||
    !/^\+998\d{9}$/.test(customerPhone) ||
    !customerAddress ||
    !Number.isFinite(totalAmount) ||
    totalAmount <= 0 ||
    rawItems.length === 0 ||
    rawItems.length > 20
  ) {
    res.status(400).json({
      ok: false,
      status: 'xato',
      error: "Buyurtma ma'lumotlari to'liq emas.",
    });
    return;
  }

  const itemsText = rawItems
    .slice(0, 6)
    .map((it) => {
      const pName = cleanText(it.productName, 40);
      const color = cleanText(it.colorName, 20);
      const size = cleanText(it.size, 8);
      const qty = Math.max(1, Math.min(99, Math.floor(Number(it.quantity) || 1)));
      return `${pName} (${color}, ${size}) x${qty}`;
    })
    .join('; ');

  const extraCount = rawItems.length > 6 ? ` +${rawItems.length - 6} ta` : '';
  const smsMessage = [
    `Sanetti yangi buyurtma #${orderCode}`,
    `Mijoz: ${customerName}`,
    `Tel: ${customerPhone}`,
    `Manzil: ${customerAddress}`,
    `Mahsulot: ${itemsText}${extraCount}`,
    `Jami: ${formatUzs(totalAmount)} so'm`,
  ].join('\n');

  const storePhone = normalizeUzPhone(process.env.STORE_PHONE_NUMBER || '');
  if (!/^998\d{9}$/.test(storePhone)) {
    res.status(200).json({
      ok: false,
      status: 'sozlanmagan',
      error: "STORE_PHONE_NUMBER noto'g'ri formatda (masalan: 998901234567 bo'lishi kerak).",
    });
    return;
  }

  try {
    await sendEskizSms(storePhone, smsMessage);
    res.json({ ok: true, status: 'yuborildi', error: '' });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Noma'lum SMS xatosi";
    res.status(200).json({
      ok: false,
      status: 'xato',
      error: message.slice(0, 480),
    });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, '.');
    const indexHtml = fs.existsSync(path.join(distDir, 'index.html'))
      ? path.join(distDir, 'index.html')
      : path.resolve(__dirname, 'dist', 'index.html');
    const staticDir = path.dirname(indexHtml);

    app.use(express.static(staticDir));
    app.get('*', (_req, res) => {
      res.sendFile(indexHtml);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sanetti server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Sanetti server:', err);
  process.exit(1);
});
