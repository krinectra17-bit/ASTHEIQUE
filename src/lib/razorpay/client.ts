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

function getRazorpayKeyPair(): { keyId: string; keySecret: string } | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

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

export function isRazorpayTestMode(): boolean {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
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
    throw new Error(
      'Razorpay payment gateway is not configured on the server (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing).'
    );
  }

  const amountInPaise = Math.round(params.amount * 100);
  if (!Number.isFinite(amountInPaise) || amountInPaise < 100) {
    throw new Error('Order amount must be at least ₹1 for Razorpay payments.');
  }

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
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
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
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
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
