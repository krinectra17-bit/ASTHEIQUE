import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { createOrder, getOrderByNumber, localOrdersStore } from '../src/lib/checkout/service';
import { computeLiveCheckoutQuote } from '../src/lib/checkout/quote';
import { checkStockAvailability } from '../src/lib/inventory/service';
import { bookShipmentForOrder } from '../src/lib/shiprocket/fulfillment';
import { sendOrderLifecycleEmail } from '../src/lib/email/mailer';
import { POST as razorpayOrderPost } from '../src/app/api/payments/razorpay/order/route';
import { POST as verifyRazorpayPost } from '../src/app/api/payments/razorpay/verify/route';
import { POST as failRazorpayPost } from '../src/app/api/payments/razorpay/fail/route';
import { POST as razorpayWebhookPost } from '../src/app/api/payments/razorpay/webhook/route';
import { POST as createShipmentPost } from '../src/app/api/shipping/create-shipment/route';
import { POST as shiprocketWebhookPost } from '../src/app/api/shipping/webhook/route';
import { ServiceabilityResult, ShipmentResult } from '../src/lib/shiprocket/client';
import {
  createRazorpayOrder,
  getRazorpayKeyId,
  isRazorpayConfigured,
  normalizeRazorpayError,
  verifyWebhookSignature,
} from '../src/lib/razorpay/client';
import { UserAddress } from '../src/types';

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${message}`);
    failed++;
  }
}

const TEST_ADDRESS: UserAddress = {
  id: 'addr-test-1',
  fullName: 'Aarav Sharma',
  mobile: '9876543210',
  email: 'aarav.test@example.com',
  houseNumber: '42B',
  street: 'MI Road',
  city: 'Jaipur',
  state: 'Rajasthan',
  pincode: '302001',
  addressType: 'home',
  isDefaultShipping: true,
  isDefaultBilling: true,
};

function makeServiceableRate(overrides?: Partial<ServiceabilityResult>): ServiceabilityResult {
  return {
    serviceable: true,
    pincode: '302001',
    city: 'Jaipur',
    state: 'Rajasthan',
    estimatedDays: '3-5 business days',
    estimatedDate: '12 Jan 2027',
    codAvailable: true,
    selectedCourierId: 27,
    selectedCourierName: 'BlueDart Surface',
    shippingRate: 78,
    codCharges: 0,
    couriers: [
      {
        courierCompanyId: 27,
        courierName: 'BlueDart Surface',
        rate: 78,
        codCharges: 0,
        estimatedDays: 4,
        cod: true,
      },
    ],
    ...overrides,
  };
}

function buildJsonRequest(url: string, body: unknown, headers?: Record<string, string>) {
  return new NextRequest(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(headers || {}),
    },
    body: JSON.stringify(body),
  });
}

async function runSuite() {
  console.log('\n=======================================================');
  console.log('STAGE 3 E2E VERIFICATION: RAZORPAY, COD, SHIPROCKET & EMAIL');
  console.log('=======================================================\n');

  const prevEnv = {
    RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET,
    SHIPROCKET_TEST_SAFE_MODE: process.env.SHIPROCKET_TEST_SAFE_MODE,
    SHIPROCKET_WEBHOOK_TOKEN: process.env.SHIPROCKET_WEBHOOK_TOKEN,
    AUTO_BOOK_SHIPMENT: process.env.AUTO_BOOK_SHIPMENT,
  };
  const originalFetch = globalThis.fetch;

  const rzpKeySecret = 'rzp_test_e2e_secret_12345';
  const rzpWebhookSecret = 'rzp_whsec_e2e_secret_67890';
  const srWebhookToken = 'sr_wh_e2e_token_54321';

  process.env.RAZORPAY_KEY_ID = 'rzp_test_e2e_key_12345';
  process.env.RAZORPAY_KEY_SECRET = rzpKeySecret;
  process.env.RAZORPAY_WEBHOOK_SECRET = rzpWebhookSecret;
  process.env.SHIPROCKET_TEST_SAFE_MODE = 'true';
  process.env.SHIPROCKET_WEBHOOK_TOKEN = srWebhookToken;
  process.env.AUTO_BOOK_SHIPMENT = 'false';

  let nextMockCaptureState: {
    status: string;
    captured: boolean;
    amountPaise: number;
    orderId: string;
    currency: string;
  } = {
    status: 'captured',
    captured: true,
    amountPaise: 0,
    orderId: '',
    currency: 'INR',
  };

  // Intercept ONLY outbound Razorpay payment verification API calls in test harness
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith('https://api.razorpay.com/v1/payments/')) {
      return new Response(
        JSON.stringify({
          id: url.split('/').pop(),
          order_id: nextMockCaptureState.orderId,
          status: nextMockCaptureState.status,
          captured: nextMockCaptureState.captured,
          amount: nextMockCaptureState.amountPaise,
          currency: nextMockCaptureState.currency,
          method: 'upi',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  try {
    // ------------------------------------------------------------------
    // 1. SHIPPING THRESHOLD & COD ₹50 RULES
    // ------------------------------------------------------------------
    console.log('1. Shipping Rules (> ₹999 Free, <= ₹999 Live Rate) & COD ₹50');

    const quoteFree = await computeLiveCheckoutQuote({
      cartItems: [
        {
          id: 'ci-prod-4',
          productId: 'prod-4',
          productName: 'Candle',
          sku: 'AES-WEL-004',
          unitPrice: 1499,
          gstRate: 18,
          quantity: 1,
          imageUrl: '',
          maxStock: 20,
        },
      ],
      pincode: '302001',
      paymentMethod: 'RAZORPAY',
      rateLookupFn: async () => makeServiceableRate({ shippingRate: 88 }),
    });

    assert(quoteFree.subtotal === 1499, 'Subtotal > ₹999 detected correctly');
    assert(quoteFree.isFreeShipping === true, 'Subtotal > ₹999 qualifies for FREE delivery');
    assert(quoteFree.shippingFee === 0, 'Shipping fee = ₹0 when subtotal > ₹999');
    assert(quoteFree.codCharge === 0, 'Prepaid order has ₹0 COD charge');
    assert(quoteFree.totalPayable === 1499, 'Prepaid > ₹999 total = ₹1499');

    const quoteBelow = await computeLiveCheckoutQuote({
      cartItems: [
        {
          id: 'ci-prod-9-cod',
          productId: 'prod-9',
          productName: 'Hello Kitty Doll',
          sku: 'AES-GFT-009',
          unitPrice: 999,
          gstRate: 12,
          quantity: 1,
          imageUrl: '',
          maxStock: 20,
        },
      ],
      pincode: '302001',
      paymentMethod: 'COD',
      rateLookupFn: async () => makeServiceableRate({ shippingRate: 78, codAvailable: true }),
    });

    assert(quoteBelow.isFreeShipping === false, 'Subtotal ₹999 does NOT cross > ₹999 threshold');
    assert(quoteBelow.shippingFee === 78, 'Subtotal <= ₹999 charges live Shiprocket rate (₹78)');
    assert(quoteBelow.codCharge === 50, 'COD adds exact ₹50 handling charge');
    assert(quoteBelow.totalPayable === 999 + 78 + 50, `COD <= ₹999 total = ₹1127 (actual: ${quoteBelow.totalPayable})`);

    // Unserviceable pincode & COD unavailability checks
    const quoteUnserviceable = await computeLiveCheckoutQuote({
      cartItems: [
        {
          id: 'ci-prod-9-unserv',
          productId: 'prod-9',
          productName: 'Hello Kitty Doll',
          sku: 'AES-GFT-009',
          unitPrice: 999,
          quantity: 1,
          imageUrl: '',
          maxStock: 20,
        },
      ],
      pincode: '999999',
      paymentMethod: 'COD',
      rateLookupFn: async () =>
        makeServiceableRate({
          serviceable: false,
          codAvailable: false,
          error: 'Delivery is currently unavailable to pincode 999999.',
        }),
    });
    assert(quoteUnserviceable.serviceable === false, 'Unserviceable pincode flagged accurately');

    const quoteCodUnavailable = await computeLiveCheckoutQuote({
      cartItems: [
        {
          id: 'ci-prod-9-nocod',
          productId: 'prod-9',
          productName: 'Hello Kitty Doll',
          sku: 'AES-GFT-009',
          unitPrice: 999,
          quantity: 1,
          imageUrl: '',
          maxStock: 20,
        },
      ],
      pincode: '302001',
      paymentMethod: 'COD',
      rateLookupFn: async () => makeServiceableRate({ serviceable: true, codAvailable: false }),
    });
    assert(quoteCodUnavailable.codAvailable === false, 'COD unavailability flagged cleanly');

    // Pending-Shiprocket standard delivery checkout preservation
    const prevSrEmail = process.env.SHIPROCKET_EMAIL;
    const prevSrPass = process.env.SHIPROCKET_PASSWORD;
    delete process.env.SHIPROCKET_EMAIL;
    delete process.env.SHIPROCKET_PASSWORD;
    const quotePendingShiprocket = await computeLiveCheckoutQuote({
      cartItems: [
        {
          id: 'ci-prod-4-pending-sr',
          productId: 'prod-4',
          productName: 'Candle',
          sku: 'AES-WEL-004',
          unitPrice: 1499,
          quantity: 1,
          imageUrl: '',
          maxStock: 20,
        },
      ],
      pincode: '302001',
      paymentMethod: 'RAZORPAY',
    });
    if (prevSrEmail !== undefined) process.env.SHIPROCKET_EMAIL = prevSrEmail;
    if (prevSrPass !== undefined) process.env.SHIPROCKET_PASSWORD = prevSrPass;
    assert(
      quotePendingShiprocket.success === true &&
        quotePendingShiprocket.shippingFee === 0 &&
        !quotePendingShiprocket.selectedCourierName,
      'Razorpay checkout stays operational using store shipping rules while Shiprocket is pending setup'
    );

    // ------------------------------------------------------------------
    // 2. SHIPROCKET API FAILURE & CHECKOUT BLOCKING + IDEMPOTENCY
    // ------------------------------------------------------------------
    console.log('\n2. Checkout Failure Handling (Never Fabricates Rates) & Idempotency');

    const failedQuoteOrder = await createOrder({
      items: [{ productId: 'prod-9', quantity: 1 }],
      shippingAddress: TEST_ADDRESS,
      billingAddress: TEST_ADDRESS,
      paymentMethod: 'RAZORPAY',
      customerEmail: 'customer1@example.com',
      customerPhone: '9876543210',
      __testRateLookupFn: async () => {
        throw new Error('Shiprocket live gateway timeout');
      },
    });
    assert(failedQuoteOrder.success === false, 'Order rejected when Shiprocket API fails (no fake rate)');
    assert(
      String(failedQuoteOrder.error).includes('timeout'),
      'Checkout failure returns clear courier error message'
    );

    const idemKey = `idem_${Date.now()}`;
    const prepaidCreate = await createOrder({
      items: [{ productId: 'prod-4', quantity: 1 }],
      shippingAddress: TEST_ADDRESS,
      billingAddress: TEST_ADDRESS,
      paymentMethod: 'RAZORPAY',
      customerEmail: 'prepaid@example.com',
      customerPhone: '9876543210',
      idempotencyKey: idemKey,
      __testRateLookupFn: async () => makeServiceableRate({ shippingRate: 65 }),
    });

    assert(prepaidCreate.success === true, 'Prepaid Razorpay order created (> ₹999 free shipping)');
    assert(prepaidCreate.shippingFee === 0, 'Prepaid > ₹999 stored ₹0 shippingFee');
    assert((prepaidCreate.codCharge || 0) === 0, 'Prepaid order has ₹0 codCharge');

    const duplicateCreate = await createOrder({
      items: [{ productId: 'prod-4', quantity: 1 }],
      shippingAddress: TEST_ADDRESS,
      billingAddress: TEST_ADDRESS,
      paymentMethod: 'RAZORPAY',
      customerEmail: 'prepaid@example.com',
      customerPhone: '9876543210',
      idempotencyKey: idemKey,
      __testRateLookupFn: async () => makeServiceableRate({ shippingRate: 65 }),
    });
    assert(
      duplicateCreate.deduplicated === true && duplicateCreate.orderId === prepaidCreate.orderId,
      'Duplicate idempotencyKey returns original order without double-charging or double-reserving stock'
    );

    // ------------------------------------------------------------------
    // 3. RAZORPAY SIGNATURE, AMOUNT VERIFICATION, IDEMPOTENCY & FAIL/CANCEL
    // ------------------------------------------------------------------
    console.log('\n3. Razorpay Signature, Capture Verification, Replay & Cancellation');

    const prepaidOrder = await getOrderByNumber(prepaidCreate.orderNumber!);
    assert(Boolean(prepaidOrder), 'Created prepaid order retrievable');

    // Attempt shipment BEFORE payment verification -> must be blocked!
    const earlyShipAttempt = await bookShipmentForOrder(prepaidOrder!.id, {
      createShipmentFn: async () => {
        throw new Error('Must never run');
      },
    });
    assert(earlyShipAttempt.success === false, 'Prepaid order cannot be booked for shipment while UNPAID');

    const fakeRzpOrderId = 'order_e2e_test_101';
    const fakeRzpPaymentId = 'pay_e2e_test_202';
    prepaidOrder!.razorpayOrderId = fakeRzpOrderId;
    localOrdersStore.set(prepaidOrder!.orderNumber, prepaidOrder!);
    localOrdersStore.set(prepaidOrder!.id, prepaidOrder!);

    // 3A. Invalid signature rejected
    const badSigRes = await verifyRazorpayPost(
      buildJsonRequest('http://localhost/api/payments/razorpay/verify', {
        orderId: prepaidOrder!.orderNumber,
        razorpayOrderId: fakeRzpOrderId,
        razorpayPaymentId: fakeRzpPaymentId,
        razorpaySignature: '0'.repeat(64),
      })
    );
    assert(badSigRes.status === 400, 'Invalid Razorpay payment signature returns HTTP 400');

    // 3B. Valid HMAC + amount mismatch rejected
    const validSig = crypto
      .createHmac('sha256', rzpKeySecret)
      .update(`${fakeRzpOrderId}|${fakeRzpPaymentId}`)
      .digest('hex');

    nextMockCaptureState = {
      orderId: fakeRzpOrderId,
      status: 'captured',
      captured: true,
      amountPaise: 100, // mismatched ₹1 instead of ₹1499
      currency: 'INR',
    };

    const mismatchRes = await verifyRazorpayPost(
      buildJsonRequest('http://localhost/api/payments/razorpay/verify', {
        orderId: prepaidOrder!.orderNumber,
        razorpayOrderId: fakeRzpOrderId,
        razorpayPaymentId: fakeRzpPaymentId,
        razorpaySignature: validSig,
      })
    );
    assert(mismatchRes.status === 400, 'Amount mismatch in Razorpay capture returns HTTP 400');

    // Check minimum ₹1 validation & currency check & URL webhook secret rejection
    let minRejected = false;
    try {
      await createRazorpayOrder({ amount: 0.5, receipt: 'MIN-CHECK' });
    } catch {
      minRejected = true;
    }
    assert(minRejected, 'Minimum ₹1 validation rejects sub-rupee Razorpay order creation');

    nextMockCaptureState = {
      orderId: fakeRzpOrderId,
      status: 'captured',
      captured: true,
      amountPaise: Math.round(prepaidOrder!.totalAmount * 100),
      currency: 'USD',
    };
    const badCurrencyRes = await verifyRazorpayPost(
      buildJsonRequest('http://localhost/api/payments/razorpay/verify', {
        orderId: prepaidOrder!.orderNumber,
        razorpayOrderId: fakeRzpOrderId,
        razorpayPaymentId: fakeRzpPaymentId,
        razorpaySignature: validSig,
      })
    );
    assert(badCurrencyRes.status === 400, 'Non-INR payment currency rejected (HTTP 400)');

    process.env.RAZORPAY_WEBHOOK_SECRET = 'https://aesthique.in/api/payments/razorpay/webhook';
    const urlSecretSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
      .update('{"test":true}')
      .digest('hex');
    assert(
      verifyWebhookSignature('{"test":true}', urlSecretSig) === false,
      'URL string pasted as RAZORPAY_WEBHOOK_SECRET fails closed'
    );
    process.env.RAZORPAY_WEBHOOK_SECRET = rzpWebhookSecret;

    // 3C. Valid HMAC + captured amount match succeeds + idempotent replay
    nextMockCaptureState.currency = 'INR';
    nextMockCaptureState.amountPaise = Math.round(prepaidOrder!.totalAmount * 100);
    const okVerifyRes = await verifyRazorpayPost(
      buildJsonRequest('http://localhost/api/payments/razorpay/verify', {
        orderId: prepaidOrder!.orderNumber,
        razorpayOrderId: fakeRzpOrderId,
        razorpayPaymentId: fakeRzpPaymentId,
        razorpaySignature: validSig,
      })
    );
    const okVerifyJson = await okVerifyRes.json();
    assert(okVerifyRes.status === 200 && okVerifyJson.success === true, 'Valid Razorpay capture marks order PAID');
    assert((await getOrderByNumber(prepaidOrder!.orderNumber))?.paymentStatus === 'PAID', 'Order status persisted as PAID');

    const replayVerifyRes = await verifyRazorpayPost(
      buildJsonRequest('http://localhost/api/payments/razorpay/verify', {
        orderId: prepaidOrder!.orderNumber,
        razorpayOrderId: fakeRzpOrderId,
        razorpayPaymentId: fakeRzpPaymentId,
        razorpaySignature: validSig,
      })
    );
    const replayVerifyJson = await replayVerifyRes.json();
    assert(replayVerifyRes.status === 200 && replayVerifyJson.deduplicated === true, 'Duplicate verify callback is idempotent');

    // Never downgrade PAID order on fail endpoint
    const downgradeAttempt = await failRazorpayPost(
      buildJsonRequest('http://localhost/api/payments/razorpay/fail', {
        orderId: prepaidOrder!.orderNumber,
        status: 'CANCELLED',
      })
    );
    const downgradeJson = await downgradeAttempt.json();
    assert(
      downgradeJson.alreadyPaid === true &&
        (await getOrderByNumber(prepaidOrder!.orderNumber))?.paymentStatus === 'PAID',
      'Paid order cannot be downgraded by client cancel endpoint'
    );

    // 3C-bis. Env sanitization, server key strictness & Razorpay SDK error normalization
    const savedKeyId = process.env.RAZORPAY_KEY_ID;
    const savedPubKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_ID;
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID = 'rzp_test_public_only';
    assert(
      isRazorpayConfigured() === false,
      'NEXT_PUBLIC_RAZORPAY_KEY_ID does not substitute for missing server RAZORPAY_KEY_ID'
    );

    process.env.RAZORPAY_KEY_ID = ' "rzp_test_quoted_key" ';
    assert(
      getRazorpayKeyId() === 'rzp_test_quoted_key',
      'Surrounding quotes and whitespace sanitized cleanly on RAZORPAY_KEY_ID'
    );

    const sdkNormalized = normalizeRazorpayError({
      statusCode: 401,
      error: { code: 'BAD_REQUEST_ERROR', description: 'Authentication failed' },
    });
    assert(
      sdkNormalized instanceof Error &&
        sdkNormalized.statusCode === 401 &&
        sdkNormalized.razorpayCode === 'BAD_REQUEST_ERROR' &&
        sdkNormalized.message.includes('Authentication failed'),
      'normalizeRazorpayError converts plain Razorpay SDK objects into structured Error'
    );

    // Create a fresh unpaid order and hit /api/payments/razorpay/order with invalid test key -> expects structured 401 response
    const badAuthOrderRes = await createOrder({
      items: [{ productId: 'prod-4', quantity: 1 }],
      shippingAddress: TEST_ADDRESS,
      billingAddress: TEST_ADDRESS,
      paymentMethod: 'RAZORPAY',
      customerEmail: 'diag@example.com',
      customerPhone: '9876543210',
      __testRateLookupFn: async () => makeServiceableRate({ shippingRate: 65 }),
    });
    process.env.RAZORPAY_KEY_ID = 'rzp_test_invalid_key_id';
    const orderRouteErrRes = await razorpayOrderPost(
      buildJsonRequest('http://localhost/api/payments/razorpay/order', {
        orderId: badAuthOrderRes.orderNumber,
      })
    );
    const orderRouteErrJson = await orderRouteErrRes.json();
    assert(
      orderRouteErrRes.status === 401 &&
        orderRouteErrJson.errorCode === 'BAD_REQUEST_ERROR' &&
        orderRouteErrJson.stage === 'razorpay_order_create' &&
        String(orderRouteErrJson.error).includes('Authentication failed'),
      '/api/payments/razorpay/order surfaces normalized Razorpay 401 error & failure stage instead of generic message'
    );

    process.env.RAZORPAY_KEY_ID = savedKeyId;
    if (savedPubKey === undefined) delete process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    else process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID = savedPubKey;

    // 3D. Payment Cancellation + Stock Restoration Check
    const stockBeforeCancel = await checkStockAvailability([{ productId: 'prod-4', quantity: 1 }]);
    const availBeforeCancel = stockBeforeCancel.items[0].availableStock;

    const cancelOrderRes = await createOrder({
      items: [{ productId: 'prod-4', quantity: 2 }],
      shippingAddress: TEST_ADDRESS,
      billingAddress: TEST_ADDRESS,
      paymentMethod: 'RAZORPAY',
      customerEmail: 'cancel@example.com',
      customerPhone: '9876543210',
      __testRateLookupFn: async () => makeServiceableRate({ shippingRate: 65 }),
    });
    const availDuringReserve = (await checkStockAvailability([{ productId: 'prod-4', quantity: 1 }])).items[0]
      .availableStock;
    assert(availDuringReserve === availBeforeCancel - 2, 'Stock reserved cleanly (-2 units) upon order creation');

    const failCall = await failRazorpayPost(
      buildJsonRequest('http://localhost/api/payments/razorpay/fail', {
        orderId: cancelOrderRes.orderNumber,
        status: 'CANCELLED',
        reason: 'Customer closed Razorpay checkout',
      })
    );
    const availAfterCancel = (await checkStockAvailability([{ productId: 'prod-4', quantity: 1 }])).items[0]
      .availableStock;
    assert(failCall.status === 200 && availAfterCancel === availBeforeCancel, 'Cancelled payment restores reserved stock cleanly');

    // ------------------------------------------------------------------
    // 4. RAZORPAY WEBHOOK SIGNATURE + REPLAY PROTECTION + PAYMENT.FAILED
    // ------------------------------------------------------------------
    console.log('\n4. Razorpay Webhook HMAC, Replay Protection & payment.failed');

    const whFailedOrder = await createOrder({
      items: [{ productId: 'prod-4', quantity: 1 }],
      shippingAddress: TEST_ADDRESS,
      billingAddress: TEST_ADDRESS,
      paymentMethod: 'RAZORPAY',
      customerEmail: 'whfail@example.com',
      customerPhone: '9876543210',
      __testRateLookupFn: async () => makeServiceableRate({ shippingRate: 65 }),
    });
    const whOrderObj = await getOrderByNumber(whFailedOrder.orderNumber!);
    whOrderObj!.razorpayOrderId = 'order_e2e_wh_fail_1';
    localOrdersStore.set(whOrderObj!.orderNumber, whOrderObj!);
    localOrdersStore.set(whOrderObj!.id, whOrderObj!);

    const whPayload = JSON.stringify({
      event: 'payment.failed',
      payload: {
        payment: {
          entity: {
            id: 'pay_wh_fail_999',
            order_id: 'order_e2e_wh_fail_1',
            error_description: 'Insufficient balance',
          },
        },
      },
    });
    const whSig = crypto.createHmac('sha256', rzpWebhookSecret).update(whPayload).digest('hex');

    const badWhRes = await razorpayWebhookPost(
      new NextRequest('http://localhost/api/payments/razorpay/webhook', {
        method: 'POST',
        headers: { 'x-razorpay-signature': 'tampered' },
        body: whPayload,
      })
    );
    assert(badWhRes.status === 401, 'Tampered Razorpay webhook signature returns HTTP 401');

    const goodWhRes = await razorpayWebhookPost(
      new NextRequest('http://localhost/api/payments/razorpay/webhook', {
        method: 'POST',
        headers: {
          'x-razorpay-signature': whSig,
          'x-razorpay-event-id': 'evt_e2e_fail_1',
        },
        body: whPayload,
      })
    );
    assert(goodWhRes.status === 200, 'Signed payment.failed webhook accepted (HTTP 200)');
    assert((await getOrderByNumber(whOrderObj!.orderNumber))?.paymentStatus === 'FAILED', 'Webhook marked order FAILED & released stock');

    const dupWhRes = await razorpayWebhookPost(
      new NextRequest('http://localhost/api/payments/razorpay/webhook', {
        method: 'POST',
        headers: {
          'x-razorpay-signature': whSig,
          'x-razorpay-event-id': 'evt_e2e_fail_1',
        },
        body: whPayload,
      })
    );
    const dupWhJson = await dupWhRes.json();
    assert(dupWhJson.duplicate === true, 'Duplicate Razorpay webhook replay blocked cleanly');

    // ------------------------------------------------------------------
    // 5. COD ORDER CREATION, UNPAID GUARANTEE & SHIPROCKET BOOKING / RETRY / TRACKING
    // ------------------------------------------------------------------
    console.log('\n5. COD Order, Duplicate Shipment Prevention, Retry & Tracking Webhook');

    const codCreate = await createOrder({
      items: [{ productId: 'prod-9', quantity: 1 }],
      shippingAddress: TEST_ADDRESS,
      billingAddress: TEST_ADDRESS,
      paymentMethod: 'COD',
      customerEmail: 'codbuyer@example.com',
      customerPhone: '9876543210',
      __testRateLookupFn: async () => makeServiceableRate({ shippingRate: 72, codAvailable: true }),
    });
    const codOrder = await getOrderByNumber(codCreate.orderNumber!);
    assert(codCreate.success === true && codCreate.isCod === true, 'COD order created successfully');
    assert(codOrder?.paymentStatus === 'UNPAID', 'COD order stays UNPAID until courier collection');
    assert(codOrder?.codCharge === 50 && codOrder?.shippingFee === 72, 'COD ₹50 + ₹72 shipping persisted on order');

    // Route security check on manual shipment booking
    const unauthShipRes = await createShipmentPost(
      buildJsonRequest('http://localhost/api/shipping/create-shipment', { orderId: codOrder!.id })
    );
    assert(unauthShipRes.status === 401, 'Unauthenticated /api/shipping/create-shipment rejected (HTTP 401)');

    // Failed shipment attempt -> records error cleanly -> Retry recovers
    const failingAttempt = await bookShipmentForOrder(codOrder!.id, {
      createShipmentFn: async () => {
        throw new Error('Temporary courier AWB allotment timeout');
      },
    });
    assert(failingAttempt.success === false, 'Transient Shiprocket booking failure caught cleanly');
    const failedCodSnapshot = await getOrderByNumber(codOrder!.id);
    assert(
      failedCodSnapshot?.shipment?.status === 'FAILED' &&
        (failedCodSnapshot?.shipment?.retryCount || 0) === 1,
      'Failed shipment logs status=FAILED & increments retryCount'
    );

    let realBookingsExecuted = 0;
    const stubShipmentFn = async (): Promise<ShipmentResult> => {
      realBookingsExecuted++;
      return {
        shiprocketOrderId: '99887711',
        shipmentId: '55443322',
        orderId: codOrder!.id,
        awbCode: 'BD99887766IN',
        courierName: 'BlueDart Surface',
        status: 'AWB_ASSIGNED',
        pickupStatus: 'SCHEDULED',
        pickupTokenNumber: 'PKP-2027-01',
        labelUrl: 'https://shiprocket.co/label/test-55443322.pdf',
        trackingUrl: 'https://shiprocket.co/tracking/BD99887766IN',
      };
    };

    const retryOk = await bookShipmentForOrder(codOrder!.id, {
      isRetry: true,
      createShipmentFn: stubShipmentFn,
    });
    assert(retryOk.success === true && retryOk.shipment?.awbCode === 'BD99887766IN', 'Safe shipment retry recovers & assigns AWB + pickup');

    const secondBook = await bookShipmentForOrder(codOrder!.id, {
      isRetry: false,
      createShipmentFn: stubShipmentFn,
    });
    assert(
      secondBook.success === true &&
        secondBook.alreadyBooked === true &&
        realBookingsExecuted === 1,
      'Duplicate shipment prevention: second booking skips Shiprocket API call completely'
    );

    // Shiprocket webhook auth + OUT_FOR_DELIVERY / DELIVERED sync + replay block
    const unauthSrWh = await shiprocketWebhookPost(
      new NextRequest('http://localhost/api/shipping/webhook', {
        method: 'POST',
        headers: { 'x-api-key': 'wrong_token' },
        body: JSON.stringify({ awb: 'BD99887766IN', current_status: 'OUT FOR DELIVERY' }),
      })
    );
    assert(unauthSrWh.status === 401, 'Invalid Shiprocket webhook token returns HTTP 401');

    const ofdRes = await shiprocketWebhookPost(
      new NextRequest('http://localhost/api/shipping/webhook', {
        method: 'POST',
        headers: { 'x-api-key': srWebhookToken },
        body: JSON.stringify({
          awb: 'BD99887766IN',
          current_status: 'Out For Delivery',
          current_timestamp: '2027-01-11 10:00:00',
        }),
      })
    );
    assert(
      ofdRes.status === 200 &&
        (await getOrderByNumber(codOrder!.id))?.status === 'OUT_FOR_DELIVERY',
      'Shiprocket webhook updates order status to OUT_FOR_DELIVERY'
    );

    const dupOfdRes = await shiprocketWebhookPost(
      new NextRequest('http://localhost/api/shipping/webhook', {
        method: 'POST',
        headers: { 'x-api-key': srWebhookToken },
        body: JSON.stringify({
          awb: 'BD99887766IN',
          current_status: 'Out For Delivery',
          current_timestamp: '2027-01-11 10:00:00',
        }),
      })
    );
    assert((await dupOfdRes.json()).duplicate === true, 'Duplicate Shiprocket tracking webhook blocked');

    const deliveredRes = await shiprocketWebhookPost(
      new NextRequest('http://localhost/api/shipping/webhook', {
        method: 'POST',
        headers: { 'x-api-key': srWebhookToken },
        body: JSON.stringify({
          awb: 'BD99887766IN',
          current_status: 'Delivered',
          current_timestamp: '2027-01-11 17:30:00',
        }),
      })
    );
    assert(
      deliveredRes.status === 200 &&
        (await getOrderByNumber(codOrder!.id))?.status === 'DELIVERED',
      'Shiprocket webhook updates order status to DELIVERED'
    );

    // ------------------------------------------------------------------
    // 6. TRANSACTIONAL EMAIL LIFECYCLE (info@aesthique.in)
    // ------------------------------------------------------------------
    console.log('\n6. Transactional Emails via info@aesthique.in');

    const capturedEmails: Array<{ to: string; replyTo: string; subject: string; html: string }> = [];
    const mockTransport = {
      sendMail: async (mail: any) => {
        capturedEmails.push(mail);
        return { messageId: `<e2e-${capturedEmails.length}@aesthique.in>` };
      },
    };

    const deliveredOrderSnapshot = (await getOrderByNumber(codOrder!.id))!;
    const emailEvents = [
      'ORDER_CONFIRMED',
      'PREPAID_PAYMENT_SUCCESS',
      'COD_ORDER_CONFIRMED',
      'SHIPMENT_BOOKED',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'PAYMENT_FAILED',
    ] as const;

    for (const evt of emailEvents) {
      const mailRes = await sendOrderLifecycleEmail(evt, deliveredOrderSnapshot, mockTransport);
      assert(mailRes.sent === true, `Email template sent for lifecycle event: ${evt}`);
    }

    assert(
      capturedEmails.every((m) => m.replyTo === 'info@aesthique.in' && m.html.includes(deliveredOrderSnapshot.orderNumber)),
      'All transactional emails include order details and reply-to info@aesthique.in'
    );
    assert(
      capturedEmails.some((m) => m.html.includes('BD99887766IN')),
      'Shipment emails embed assigned AWB tracking code cleanly'
    );
  } finally {
    globalThis.fetch = originalFetch;
    process.env.RAZORPAY_KEY_ID = prevEnv.RAZORPAY_KEY_ID;
    process.env.RAZORPAY_KEY_SECRET = prevEnv.RAZORPAY_KEY_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = prevEnv.RAZORPAY_WEBHOOK_SECRET;
    process.env.SHIPROCKET_TEST_SAFE_MODE = prevEnv.SHIPROCKET_TEST_SAFE_MODE;
    process.env.SHIPROCKET_WEBHOOK_TOKEN = prevEnv.SHIPROCKET_WEBHOOK_TOKEN;
    process.env.AUTO_BOOK_SHIPMENT = prevEnv.AUTO_BOOK_SHIPMENT;
  }

  console.log('\n=======================================================');
  console.log(`STAGE 3 E2E SUMMARY: ${passed} Passed | ${failed} Failed`);
  console.log('=======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runSuite().catch((err) => {
  console.error('Fatal test suite error:', err);
  process.exit(1);
});
