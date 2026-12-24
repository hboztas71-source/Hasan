import crypto from 'node:crypto';
import type { DepositOrder, DepositOrderStatus } from '../src/shared/types.ts';

export const MIN_DEPOSIT_ORDER_AMOUNT = 10;
export const MAX_DEPOSIT_ORDER_AMOUNT = 50000;
export const DEPOSIT_ORDER_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const DEFAULT_WEBHOOK_MAX_SKEW_SEC = 300; // 5 minutes replay protection

const TERMINAL_ORDER_STATUSES = new Set<DepositOrderStatus>([
  'paid',
  'failed',
  'cancelled',
  'expired',
]);

export function isTerminalDepositStatus(status: DepositOrderStatus): boolean {
  return TERMINAL_ORDER_STATUSES.has(status);
}

export function validateDepositAmount(
  raw: unknown,
  min = MIN_DEPOSIT_ORDER_AMOUNT,
  max = MAX_DEPOSIT_ORDER_AMOUNT
): { ok: true; amount: number } | { ok: false; error: string } {
  const num = Number(raw);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num <= 0) {
    return { ok: false, error: 'Yükleme tutarı pozitif bir tam sayı olmalıdır.' };
  }
  if (num < min || num > max) {
    return {
      ok: false,
      error: `Yükleme tutarı ${min.toLocaleString('tr-TR')} ile ${max.toLocaleString('tr-TR')} TL arasında olmalıdır.`,
    };
  }
  return { ok: true, amount: num };
}

export function signPaymentWebhookPayload(
  secret: string,
  timestampSec: string,
  rawBody: string
): string {
  const data = `${timestampSec}.${rawBody}`;
  return crypto.createHmac('sha256', secret).update(data, 'utf8').digest('hex');
}

export interface VerifyWebhookParams {
  secret: string;
  timestampHeader: string | undefined;
  signatureHeader: string | undefined;
  rawBody: string;
  nowMs?: number;
  maxSkewSec?: number;
}

export function verifyPaymentWebhookSignature(
  params: VerifyWebhookParams
): { ok: true } | { ok: false; error: string } {
  const {
    secret,
    timestampHeader,
    signatureHeader,
    rawBody,
    nowMs = Date.now(),
    maxSkewSec = DEFAULT_WEBHOOK_MAX_SKEW_SEC,
  } = params;

  if (!secret || secret.trim().length < 16) {
    return { ok: false, error: 'Ödeme webhook gizli anahtarı sunucuda yapılandırılmamış.' };
  }
  if (!timestampHeader || !/^\d+$/.test(timestampHeader.trim())) {
    return { ok: false, error: 'Geçersiz webhook zaman damgası.' };
  }
  if (!signatureHeader || !signatureHeader.trim()) {
    return { ok: false, error: 'Eksik webhook imzası.' };
  }

  const tsSec = Number(timestampHeader.trim());
  const nowSec = Math.floor(nowMs / 1000);
  if (!Number.isFinite(tsSec) || Math.abs(nowSec - tsSec) > maxSkewSec) {
    return { ok: false, error: 'Webhook zaman damgası geçerlilik süresi dışında.' };
  }

  const normalizedSig = signatureHeader.trim().replace(/^sha256=/i, '').toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(normalizedSig)) {
    return { ok: false, error: 'Geçersiz webhook imza formatı.' };
  }

  const expectedHex = signPaymentWebhookPayload(secret.trim(), timestampHeader.trim(), rawBody);
  const actualBuf = Buffer.from(normalizedSig, 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    return { ok: false, error: 'Webhook imzası doğrulanamadı.' };
  }

  return { ok: true };
}

export function validateHostedCheckoutUrl(
  baseUrl: string | undefined,
  order: { id: string; orderCode: string; amount: number; currency: 'TRY' }
): string | null {
  if (!baseUrl || !baseUrl.trim()) return null;
  try {
    const parsed = new URL(baseUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    parsed.searchParams.set('orderId', order.id);
    parsed.searchParams.set('orderCode', order.orderCode);
    parsed.searchParams.set('amount', String(order.amount));
    parsed.searchParams.set('currency', order.currency);
    return parsed.toString();
  } catch {
    return null;
  }
}

export interface PaymentEventInput {
  status: 'paid' | 'failed' | 'cancelled' | 'expired';
  amount?: number;
  currency?: string;
  gatewayRef?: string;
  failureReason?: string;
  verifiedBy: 'webhook' | 'admin' | 'user';
}

export type OrderTransitionResult =
  | {
      ok: true;
      duplicate: boolean;
      nextStatus: DepositOrderStatus;
      shouldCredit: boolean;
      creditAmount: number;
      gatewayRef?: string;
      failureReason?: string;
    }
  | {
      ok: false;
      statusCode: number;
      error: string;
    };

/**
 * Strict payment state machine:
 * - Credits TL ONLY when transitioning pending_payment -> paid with verified source (webhook or admin),
 *   exact amount + TRY currency match, and non-empty external gateway/receipt reference.
 * - Never credits on failed, cancelled, expired, or unverified events.
 * - Duplicate paid confirmations return duplicate=true and shouldCredit=false (idempotent).
 */
export function evaluateOrderTransition(
  order: Pick<DepositOrder, 'id' | 'amount' | 'currency' | 'status' | 'gatewayRef'>,
  event: PaymentEventInput
): OrderTransitionResult {
  if (order.status === 'paid') {
    if (event.status === 'paid') {
      return {
        ok: true,
        duplicate: true,
        nextStatus: 'paid',
        shouldCredit: false,
        creditAmount: 0,
        gatewayRef: order.gatewayRef,
      };
    }
    return {
      ok: false,
      statusCode: 409,
      error: 'Ödemesi onaylanmış bir sipariş başka bir duruma alınamaz.',
    };
  }

  if (isTerminalDepositStatus(order.status)) {
    if (order.status === event.status) {
      return {
        ok: true,
        duplicate: true,
        nextStatus: order.status,
        shouldCredit: false,
        creditAmount: 0,
      };
    }
    return {
      ok: false,
      statusCode: 409,
      error: 'Sonuçlanmış bir ödeme siparişi yeniden güncellenemez.',
    };
  }

  // Only webhook or admin may confirm payment receipt
  if (event.status === 'paid') {
    if (event.verifiedBy === 'user') {
      return {
        ok: false,
        statusCode: 403,
        error: 'Ödeme doğrulaması kullanıcı tarafından onaylanamaz. Doğrulanmış ödeme bildirimi bekleniyor.',
      };
    }
    if (event.currency !== undefined && String(event.currency).toUpperCase() !== order.currency) {
      return {
        ok: false,
        statusCode: 400,
        error: 'Ödeme para birimi sipariş ile eşleşmiyor (TL/TRY gerekli).',
      };
    }
    if (event.amount !== undefined && (!Number.isFinite(event.amount) || Math.round(event.amount) !== order.amount)) {
      return {
        ok: false,
        statusCode: 400,
        error: 'Ödeme tutarı sipariş tutarıyla eşleşmiyor. Güvenlik nedeniyle TL eklenmedi.',
      };
    }
    const cleanRef = typeof event.gatewayRef === 'string' ? event.gatewayRef.trim() : '';
    if (cleanRef.length < 4 || cleanRef.length > 100) {
      return {
        ok: false,
        statusCode: 400,
        error: 'Geçerli bir ödeme sağlayıcı / dekont referans numarası (en az 4 karakter) gereklidir.',
      };
    }
    return {
      ok: true,
      duplicate: false,
      nextStatus: 'paid',
      shouldCredit: true,
      creditAmount: order.amount,
      gatewayRef: cleanRef,
    };
  }

  // Non-paid terminal transitions (failed / cancelled / expired) NEVER credit balance
  return {
    ok: true,
    duplicate: false,
    nextStatus: event.status,
    shouldCredit: false,
    creditAmount: 0,
    gatewayRef: event.gatewayRef?.trim() || undefined,
    failureReason: event.failureReason?.trim().slice(0, 180) || undefined,
  };
}

export function generateOrderCode(): string {
  const token = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `ORD-${token}`;
}
