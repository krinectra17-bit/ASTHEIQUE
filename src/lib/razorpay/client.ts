import Razorpay from 'razorpay';
import crypto from 'crypto';

export interface CreateOrderParams {
  amount: number; // in INR rupees
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
}

export interface RazorpayOrderResult {
  id: string;
  amount: number; // in paise
  currency: string;
  receipt: string;
  status: string;
}

export interface RazorpayPaymentDetails {
  id: string;
  orderId: string;
  amount: number; // in paise
  currency: string;
  status: string;
  captured: boolean;
  method?: string;
  errorDescription?: string | null;
}

export class RazorpaySdkError extends Error {
  statusCode: number;
  razorpayCode?: string;
  razorpayDescription?: string;

  constructor(
    message: string,
    options?: {
      statusCode?: number;
      razorpayCode?: string;
      razorpayDescription?: string;
    }
  ) {
    super(message);
    this.name = 'RazorpaySdkError';
    this.statusCode = options?.statusCode ?? 500;
    this.razorpayCode = options?.razorpayCode;
    this.razorpayDescription = options?.razorpayDescription;
  }
}

function sanitizeEnvValue(value: string | undefined): string {
  if (!value) return '';
  return value.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
}

export function normalizeRazorpayError(err: unknown): RazorpaySdkError {
  if (err instanceof RazorpaySdkError) return err;

  const anyErr = err as any;
  const statusCode =
    typeof anyErr?.statusCode === 'number'
      ? anyErr.statusCode
      : typeof anyErr?.status === 'number'
        ? anyErr.status
        : 500;

  const rzpCode =
    typeof anyErr?.error?.code === 'string'
      ? anyErr.error.code
      : typeof anyErr?.code === 'string'
        ? anyErr.code
        : undefined;

  const rzpDesc =
    typeof anyErr?.error?.description === 'string'
      ? anyErr.error.description
      : typeof anyErr?.message === 'string' && anyErr.message.trim()
        ? anyErr.message.trim()
        : undefined;

  const safeMessage = rzpDesc
    ? `Razorpay API error (${rzpCode || statusCode}): ${rzpDesc}`
    : `Razorpay gateway error (HTTP ${statusCode})`;

  return new RazorpaySdkError(safeMessage, {
    statusCode,
    razorpayCode: rzpCode,
    razorpayDescription: rzpDesc,
  });
}

function getRazorpayKeyPair(): { keyId: string; keySecret: string } | null {
  const keyId = sanitizeEnvValue(process.env.RAZORPAY_KEY_ID);
  const keySecret = sanitizeEnvValue(process.env.RAZORPAY_KEY_SECRET);

  if (
    !keyId ||
    !keySecret ||
    keyId.includes('your_') ||
    keySecret.includes('your_')
  ) {
    return null;
  }

  return { keyId, keySecret };
}

export function isRazorpayConfigured(): boolean {
  return getRazorpayKeyPair() !== null;
}

export function getRazorpayKeyId(): string {
  return getRazorpayKeyPair()?.keyId || '';
}

export function isRazorpayTestMode(): boolean {
  const keyId = sanitizeEnvValue(process.env.RAZORPAY_KEY_ID);
  return keyId.startsWith('rzp_test_');
}

/**
 * Returns a configured Razorpay instance or null if credentials are missing.
 */
export function getRazorpayInstance(): Razorpay | null {
  const creds = getRazorpayKeyPair();
  if (!creds) return null;

  return new Razorpay({
    key_id: creds.keyId,
    key_secret: creds.keySecret,
  });
}

/**
 * Strictly creates an order in Razorpay via server-side API (no mock order fallback).
 */
export async function createRazorpayOrder(
  params: CreateOrderParams
): Promise<RazorpayOrderResult> {
  const instance = getRazorpayInstance();
  if (!instance) {
    throw new RazorpaySdkError(
      'Razorpay payment gateway is not configured on the server (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing).',
      { statusCode: 503, razorpayCode: 'RAZORPAY_NOT_CONFIGURED' }
    );
  }

  const amountInPaise = Math.round(params.amount * 100);
  if (!Number.isFinite(amountInPaise) || amountInPaise < 100) {
    throw new RazorpaySdkError('Order amount must be at least ₹1 for Razorpay payments.', {
      statusCode: 400,
      razorpayCode: 'INVALID_AMOUNT',
    });
  }

  try {
    const order = await instance.orders.create({
      amount: amountInPaise,
      currency: params.currency || 'INR',
      receipt: params.receipt,
      notes: params.notes,
    });

    return {
      id: order.id,
      amount: Number(order.amount),
      currency: order.currency,
      receipt: order.receipt || params.receipt,
      status: order.status,
    };
  } catch (err) {
    const normalized = normalizeRazorpayError(err);
    console.error('[Razorpay SDK Error]', {
      stage: 'orders.create',
      statusCode: normalized.statusCode,
      code: normalized.razorpayCode || 'UNKNOWN',
      keyMode: isRazorpayTestMode() ? 'test' : 'live',
    });
    throw normalized;
  }
}

/**
 * Fetches authoritative payment record from Razorpay REST API to verify capture status and exact amount.
 */
export async function fetchRazorpayPayment(
  paymentId: string
): Promise<RazorpayPaymentDetails | null> {
  const creds = getRazorpayKeyPair();
  if (!creds || !paymentId) return null;

  const authHeader = Buffer.from(`${creds.keyId}:${creds.keySecret}`, 'utf8').toString('base64');
  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Basic ${authHeader}`,
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Razorpay payment lookup failed with HTTP ${res.status}`);
  }

  const payment: any = await res.json();
  if (!payment || !payment.id) return null;

  return {
    id: String(payment.id),
    orderId: String(payment.order_id || ''),
    amount: Number(payment.amount || 0),
    currency: String(payment.currency || 'INR'),
    status: String(payment.status || ''),
    captured: Boolean(payment.captured) || String(payment.status).toLowerCase() === 'captured',
    method: payment.method ? String(payment.method) : undefined,
    errorDescription: payment.error_description ? String(payment.error_description) : null,
  };
}

/**
 * Cryptographically verifies Razorpay checkout signature using HMAC-SHA256 & timingSafeEqual.
 * Always fails closed when RAZORPAY_KEY_SECRET is unset or signature mismatches.
 */
export function verifyPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const secret = sanitizeEnvValue(process.env.RAZORPAY_KEY_SECRET);
  if (
    !secret ||
    secret.includes('your_') ||
    !params.razorpayOrderId ||
    !params.razorpayPaymentId ||
    !params.razorpaySignature
  ) {
    return false;
  }

  try {
    const generatedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
      .digest('hex');

    const a = Buffer.from(generatedSignature, 'utf8');
    const b = Buffer.from(params.razorpaySignature.trim(), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Cryptographically verifies Razorpay webhook signature against raw request body using timingSafeEqual.
 * Always fails closed when RAZORPAY_WEBHOOK_SECRET is unset or signature mismatches.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string
): boolean {
  const webhookSecret = sanitizeEnvValue(process.env.RAZORPAY_WEBHOOK_SECRET);
  if (
    !webhookSecret ||
    webhookSecret.includes('your_') ||
    webhookSecret.startsWith('http://') ||
    webhookSecret.startsWith('https://') ||
    !rawBody ||
    !signature
  ) {
    return false;
  }

  try {
    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    const a = Buffer.from(expectedSignature, 'utf8');
    const b = Buffer.from(signature.trim(), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
