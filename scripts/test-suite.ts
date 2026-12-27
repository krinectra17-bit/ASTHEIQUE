import {
  calculateCartPricing,
  SHIPPING_FREE_THRESHOLD,
  STANDARD_SHIPPING_FEE,
  COD_HANDLING_FEE,
} from '../src/lib/pricing/engine';
import { validateCoupon } from '../src/lib/coupons/service';
import { checkStockAvailability, reserveStock, releaseStock, commitStock } from '../src/lib/inventory/service';
import { verifyPaymentSignature, verifyWebhookSignature } from '../src/lib/razorpay/client';
import { checkPincodeServiceability, createShipment } from '../src/lib/shiprocket/client';
import { createOrder, localOrdersStore } from '../src/lib/checkout/service';
import {
  encodeColorVariantName,
  extractVariantColorHex,
  formatSelectedVariantLabel,
  splitProductVariants,
} from '../src/lib/variants/presets';
import { CartItem, Coupon, ProductVariant } from '../src/types';
import crypto from 'crypto';

interface TestResult {
  name: string;
  passed: boolean;
  message?: string;
}

const results: TestResult[] = [];

function assert(condition: boolean, name: string, failureMessage?: string) {
  if (condition) {
    results.push({ name, passed: true });
    console.log(`  ✓ ${name}`);
  } else {
    results.push({ name, passed: false, message: failureMessage });
    console.error(`  ✗ ${name}: ${failureMessage || 'Assertion failed'}`);
  }
}

async function runTestSuite() {
  console.log('\n======================================================');
  console.log(' AESTHIQUE ECOMMERCE PLATFORM — TEST SUITE VERIFICATION');
  console.log('======================================================\n');

  // ------------------------------------------------------------------
  // SUITE 1: Server-Authoritative Pricing Engine
  // ------------------------------------------------------------------
  console.log('SUITE 1: Pricing Engine & Tax Calculation');

  const mockItemA: CartItem = {
    id: 'ci_01',
    productId: 'a0000001-0000-0000-0000-000000000001',
    productName: 'Pastel Plush Doll',
    sku: 'AES-PLUSH-01',
    unitPrice: 700,
    gstRate: 5,
    quantity: 1,
    imageUrl: '',
    maxStock: 25,
  };

  const mockItemB: CartItem = {
    id: 'ci_02',
    productId: 'a0000001-0000-0000-0000-000000000002',
    productName: 'Cute Insulated Tumbler',
    sku: 'AES-TUMBLER-01',
    unitPrice: 1120,
    gstRate: 12,
    quantity: 1,
    imageUrl: '',
    maxStock: 15,
  };

  // Test 1.1: Below free shipping threshold (₹999)
  const pricingUnderThreshold = calculateCartPricing([mockItemA]);
  assert(
    pricingUnderThreshold.subtotal === 700,
    'Subtotal is calculated correctly for single item'
  );
  assert(
    pricingUnderThreshold.shippingFee === STANDARD_SHIPPING_FEE,
    `Standard shipping fee (₹${STANDARD_SHIPPING_FEE}) is applied at or below ₹${SHIPPING_FREE_THRESHOLD}`
  );
  assert(
    pricingUnderThreshold.isFreeShipping === false,
    `Free shipping flag is false when subtotal <= ₹${SHIPPING_FREE_THRESHOLD}`
  );
  assert(
    pricingUnderThreshold.amountNeededForFreeShipping === 300,
    'Accurately calculates remaining amount needed to go above ₹999 (700 + 300 = 1000)'
  );

  // Test 1.2: Boundary check at exact ₹999 (must still charge shipping since free delivery is strictly ABOVE ₹999)
  const pricingAtBoundary = calculateCartPricing([{ ...mockItemA, unitPrice: 999 }]);
  assert(
    pricingAtBoundary.isFreeShipping === false && pricingAtBoundary.shippingFee === STANDARD_SHIPPING_FEE,
    'Exact ₹999 subtotal is NOT free (free delivery is strictly above ₹999)'
  );

  // Test 1.3: Above free shipping threshold + per-product multi-rate GST (5% + 12%)
  const pricingAboveThreshold = calculateCartPricing([mockItemA, mockItemB]);
  assert(
    pricingAboveThreshold.subtotal === 1820,
    'Subtotal correctly aggregates multiple items (700 + 1120 = 1820)'
  );
  assert(
    pricingAboveThreshold.shippingFee === 0,
    'Shipping fee is waived (₹0) when subtotal exceeds ₹999'
  );
  assert(
    pricingAboveThreshold.isFreeShipping === true,
    'Free shipping flag is true strictly above ₹999'
  );
  assert(
    Math.abs(pricingAboveThreshold.taxAmount - 153.33) < 0.05 &&
      pricingAboveThreshold.itemTaxBreakdown?.length === 2,
    `Per-product inclusive GST calculated accurately across rates (5% + 12% = ₹${pricingAboveThreshold.taxAmount})`
  );

  // Test 1.4: COD ₹50 handling charge + live Shiprocket rate <= ₹999 vs Free > ₹999
  const codUnderThreshold = calculateCartPricing([mockItemA], null, {
    paymentMethod: 'COD',
    liveShippingRate: 88,
  });
  assert(
    codUnderThreshold.shippingFee === 88 &&
      codUnderThreshold.codCharge === COD_HANDLING_FEE &&
      codUnderThreshold.total === 700 + 88 + 50,
    'COD below ₹999 applies live Shiprocket rate (₹88) + ₹50 COD charge'
  );

  const codAboveThreshold = calculateCartPricing([mockItemA, mockItemB], null, {
    paymentMethod: 'COD',
    liveShippingRate: 88,
  });
  assert(
    codAboveThreshold.shippingFee === 0 &&
      codAboveThreshold.codCharge === COD_HANDLING_FEE &&
      codAboveThreshold.total === 1820 + 50,
    'COD above ₹999 gives free shipping (₹0) while still applying ₹50 COD charge'
  );

  // ------------------------------------------------------------------
  // SUITE 2: Coupon Engine & Validation
  // ------------------------------------------------------------------
  console.log('\nSUITE 2: Coupon Validation & Minimum Order Value Logic');

  // Test 2.1: Valid WELCOME10 coupon
  const welcome10Result = await validateCoupon('WELCOME10', 2000);
  assert(
    welcome10Result.valid === true,
    'WELCOME10 is recognized and validated'
  );
  assert(
    welcome10Result.discount === 200,
    'WELCOME10 computes 10% discount correctly (10% of 2000 = ₹200)'
  );

  // Test 2.2: Ineligible subtotal under MOV
  const movFailureResult = await validateCoupon('WELCOME10', 500);
  assert(
    movFailureResult.valid === false,
    'Coupon rejected when subtotal is below minimum order value (₹999)'
  );

  // Test 2.3: Fixed amount coupon AESTHETIC500
  const aesthetic500Result = await validateCoupon('AESTHETIC500', 3000);
  assert(
    aesthetic500Result.valid === true,
    'AESTHETIC500 validated above MOV ₹2,499'
  );
  assert(
    aesthetic500Result.discount === 500,
    'AESTHETIC500 applies exact ₹500 discount'
  );

  // Test 2.4: Invalid coupon code
  const invalidCouponResult = await validateCoupon('NONEXISTENT_CODE', 5000);
  assert(
    invalidCouponResult.valid === false,
    'Invalid or fraudulent coupon code correctly rejected'
  );

  // ------------------------------------------------------------------
  // SUITE 3: Inventory Tracking & Atomic Reservation
  // ------------------------------------------------------------------
  console.log('\nSUITE 3: Real-Time Inventory & Reservation Lifecycle');

  const stockItem = [
    {
      productId: 'a0000001-0000-0000-0000-000000000001',
      quantity: 2,
    },
  ];

  // Test 3.1: Check availability
  const checkResult = await checkStockAvailability(stockItem);
  assert(
    checkResult.allAvailable === true,
    'Inventory availability verified for in-stock item'
  );
  assert(
    checkResult.items[0].isSufficient === true,
    'Item requested quantity is sufficient against available stock'
  );

  // Test 3.2: Reserve stock
  const refId = `test_ref_${Date.now()}`;
  const reserveResult = await reserveStock(stockItem, refId);
  assert(
    reserveResult.success === true,
    'Atomic stock reservation hold created successfully'
  );

  // Test 3.3: Release stock upon cancellation
  const releaseResult = await releaseStock(stockItem, refId, 'Unit test cancellation');
  assert(
    releaseResult.success === true,
    'Reserved stock successfully released upon order timeout'
  );

  // Test 3.4: Excessive quantity rejection
  const excessiveStock = [
    {
      productId: 'a0000001-0000-0000-0000-000000000001',
      quantity: 999999,
    },
  ];
  const excessiveCheck = await checkStockAvailability(excessiveStock);
  assert(
    excessiveCheck.allAvailable === false,
    'Excessive quantity request correctly rejected as insufficient'
  );

  // ------------------------------------------------------------------
  // SUITE 4: Razorpay Cryptographic HMAC-SHA256 Signature Verification
  // ------------------------------------------------------------------
  console.log('\nSUITE 4: Razorpay Payment Verification Security (Fail-Closed)');

  const savedRzpSecret = process.env.RAZORPAY_KEY_SECRET;
  const savedWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;

  // Test 4.1: Strict fail-closed rejection when secret is absent (NO mock bypass!)
  const unconfiguredSigValid = verifyPaymentSignature({
    razorpayOrderId: 'order_mock_12345',
    razorpayPaymentId: 'pay_mock_12345',
    razorpaySignature: 'sig_mock_12345',
  });
  assert(
    unconfiguredSigValid === false,
    'Missing RAZORPAY_KEY_SECRET strictly fails closed (no mock bypass allowed)'
  );

  const unconfiguredWebhookValid = verifyWebhookSignature('{"event":"payment.captured"}', 'sig');
  assert(
    unconfiguredWebhookValid === false,
    'Missing RAZORPAY_WEBHOOK_SECRET strictly fails closed'
  );

  // Test 4.2: Real HMAC-SHA256 calculation & timingSafeEqual
  const testSecret = 'secret_test_key_123';
  const testWhSecret = 'whsec_test_key_456';
  process.env.RAZORPAY_KEY_SECRET = testSecret;
  process.env.RAZORPAY_WEBHOOK_SECRET = testWhSecret;

  const validOrderId = 'order_live_998811';
  const validPaymentId = 'pay_live_772211';
  const expectedSig = crypto
    .createHmac('sha256', testSecret)
    .update(`${validOrderId}|${validPaymentId}`)
    .digest('hex');

  assert(
    verifyPaymentSignature({
      razorpayOrderId: validOrderId,
      razorpayPaymentId: validPaymentId,
      razorpaySignature: expectedSig,
    }) === true,
    'Valid HMAC-SHA256 payment signature authenticates successfully'
  );

  assert(
    verifyPaymentSignature({
      razorpayOrderId: validOrderId,
      razorpayPaymentId: validPaymentId,
      razorpaySignature: 'tampered_or_fraudulent_signature',
    }) === false,
    'Tampered or forged payment signature strictly rejected'
  );

  const sampleRawWebhook = '{"event":"payment.captured","payload":{}}';
  const validWhSig = crypto
    .createHmac('sha256', testWhSecret)
    .update(sampleRawWebhook)
    .digest('hex');
  assert(
    verifyWebhookSignature(sampleRawWebhook, validWhSig) === true &&
      verifyWebhookSignature(sampleRawWebhook, 'invalid_webhook_sig') === false,
    'Raw-body HMAC-SHA256 webhook verification passes valid signatures and rejects forged ones'
  );

  if (savedRzpSecret) process.env.RAZORPAY_KEY_SECRET = savedRzpSecret;
  else delete process.env.RAZORPAY_KEY_SECRET;
  if (savedWebhookSecret) process.env.RAZORPAY_WEBHOOK_SECRET = savedWebhookSecret;
  else delete process.env.RAZORPAY_WEBHOOK_SECRET;

  // ------------------------------------------------------------------
  // SUITE 5: Shiprocket Fail-Closed Logistics & No Fake Rates / AWBs
  // ------------------------------------------------------------------
  console.log('\nSUITE 5: Shiprocket Fail-Closed Logistics & Rate Safety');

  const savedSrEmail = process.env.SHIPROCKET_EMAIL;
  const savedSrPass = process.env.SHIPROCKET_PASSWORD;
  delete process.env.SHIPROCKET_EMAIL;
  delete process.env.SHIPROCKET_PASSWORD;

  let srRateRejected = false;
  try {
    await checkPincodeServiceability('110001');
  } catch {
    srRateRejected = true;
  }
  assert(
    srRateRejected === true,
    'Shiprocket rate check fails cleanly when credentials are missing (zero fake shipping rates)'
  );

  let srAwbRejected = false;
  try {
    await createShipment({
      orderId: 'ord_test',
      orderNumber: 'AES-TEST-1',
      orderDate: new Date().toISOString(),
      billingAddress: {
        fullName: 'Test',
        email: 't@example.com',
        phone: '9876543210',
        address: '12 Rose St',
        city: 'Jaipur',
        state: 'Rajasthan',
        pincode: '302001',
      },
      shippingAddress: {
        fullName: 'Test',
        email: 't@example.com',
        phone: '9876543210',
        address: '12 Rose St',
        city: 'Jaipur',
        state: 'Rajasthan',
        pincode: '302001',
      },
      orderItems: [{ name: 'Item', sku: 'SKU-1', units: 1, sellingPrice: 500 }],
      paymentMethod: 'COD',
      subtotal: 500,
      total: 550,
    });
  } catch {
    srAwbRejected = true;
  }
  assert(
    srAwbRejected === true,
    'Shiprocket booking fails cleanly without creating fake AWBs'
  );

  if (savedSrEmail) process.env.SHIPROCKET_EMAIL = savedSrEmail;
  if (savedSrPass) process.env.SHIPROCKET_PASSWORD = savedSrPass;

  // ------------------------------------------------------------------
  // SUITE 6: Colour & Size Variants & Order Persistence
  // ------------------------------------------------------------------
  console.log('\nSUITE 6: Product Variants (Colours & Sizes) & Order Flow');

  const encodedColor = encodeColorVariantName('Blush Pink', '#F4B8C8');
  assert(
    extractVariantColorHex({ name: encodedColor, variant_value: 'Blush Pink' }) === '#F4B8C8',
    'HEX colour swatch extracts reliably even before DB hex_code column is added'
  );

  const sampleVariants: ProductVariant[] = [
    {
      id: 'v-c1',
      productId: 'prod-1',
      sku: 'SKU-CLR-1',
      name: encodedColor,
      variantType: 'Color',
      variantValue: 'Blush Pink',
      hexCode: '#F4B8C8',
      priceAdjustment: 0,
      isActive: true,
      stockQuantity: 10,
    },
    {
      id: 'v-s1',
      productId: 'prod-1',
      sku: 'SKU-SZ-1',
      name: 'Size: M',
      variantType: 'Size',
      variantValue: 'M',
      priceAdjustment: 0,
      isActive: true,
      stockQuantity: 10,
    },
  ];
  const split = splitProductVariants(sampleVariants);
  assert(
    split.colors.length === 1 && split.sizes.length === 1,
    'Independent Color and Size variants partition cleanly'
  );

  const formattedLabel = formatSelectedVariantLabel({ colorName: 'Blush Pink', sizeLabel: 'M' });
  assert(
    formattedLabel === 'Colour: Blush Pink • Size: M',
    'Selected Colour & Size format cleanly for Cart, Checkout, and Order Details'
  );

  const mockRateLookup = async () => ({
    serviceable: true,
    pincode: '302001',
    city: 'Jaipur',
    state: 'Rajasthan',
    estimatedDays: '3 business days',
    estimatedDate: 'Tue, 30 Dec',
    codAvailable: true,
    selectedCourierId: 101,
    selectedCourierName: 'Blue Dart Air',
    shippingRate: 79,
    couriers: [
      {
        courierCompanyId: 101,
        courierName: 'Blue Dart Air',
        rate: 79,
        codCharges: 0,
        estimatedDays: 3,
        cod: true,
      },
    ],
  });

  // Confirm missing/invalid variant on variant-enabled product is strictly rejected
  const rejectedOrderRes = await createOrder({
    items: [
      {
        productId: 'prod-1',
        variantId: null,
        selectedColor: { name: 'NonExistentColor', hex: '#000000' },
        quantity: 1,
      },
    ],
    __testRateLookupFn: mockRateLookup,
    shippingAddress: {
      id: 'addr-test',
      fullName: 'Test Customer',
      mobile: '9876543210',
      houseNumber: '12A',
      street: 'Rose Street',
      city: 'Jaipur',
      state: 'Rajasthan',
      pincode: '302001',
      addressType: 'home',
      isDefaultShipping: true,
      isDefaultBilling: true,
    },
    billingAddress: {
      id: 'addr-test',
      fullName: 'Test Customer',
      mobile: '9876543210',
      houseNumber: '12A',
      street: 'Rose Street',
      city: 'Jaipur',
      state: 'Rajasthan',
      pincode: '302001',
      addressType: 'home',
      isDefaultShipping: true,
      isDefaultBilling: true,
    },
    paymentMethod: 'COD',
    customerEmail: 'variant-test@example.com',
    customerPhone: '9876543210',
  });
  assert(
    rejectedOrderRes.success === false,
    'Order strictly rejects unconfigured or missing required variant selection'
  );

  // Confirm checkout fails cleanly when Shiprocket fails (never fabricates shipping rate)
  const failedShiprocketRes = await createOrder({
    items: [{ productId: 'prod-2', quantity: 1 }],
    __testRateLookupFn: async () => {
      throw new Error('Shiprocket API unavailable');
    },
    shippingAddress: {
      id: 'addr-test',
      fullName: 'Test Customer',
      mobile: '9876543210',
      houseNumber: '12A',
      street: 'Rose Street',
      city: 'Jaipur',
      state: 'Rajasthan',
      pincode: '302001',
      addressType: 'home',
      isDefaultShipping: true,
      isDefaultBilling: true,
    },
    billingAddress: {
      id: 'addr-test',
      fullName: 'Test Customer',
      mobile: '9876543210',
      houseNumber: '12A',
      street: 'Rose Street',
      city: 'Jaipur',
      state: 'Rajasthan',
      pincode: '302001',
      addressType: 'home',
      isDefaultShipping: true,
      isDefaultBilling: true,
    },
    paymentMethod: 'RAZORPAY',
    customerEmail: 'fail-rate@example.com',
    customerPhone: '9876543210',
  });
  assert(
    failedShiprocketRes.success === false,
    'Order creation aborts cleanly when live Shiprocket rate lookup fails'
  );

  // Confirm valid Colour + Size + COD ₹50 fee + Idempotency Key deduplication
  const idemKey = `idem_test_${Date.now()}`;
  const orderRes = await createOrder({
    idempotencyKey: idemKey,
    items: [
      {
        productId: 'prod-1',
        variantId: null,
        selectedColor: { name: 'Ivory Cream', hex: '#F8F4ED' },
        selectedSize: 'M',
        quantity: 1,
      },
    ],
    __testRateLookupFn: mockRateLookup,
    shippingAddress: {
      id: 'addr-test',
      fullName: 'Test Customer',
      mobile: '9876543210',
      houseNumber: '12A',
      street: 'Rose Street',
      city: 'Jaipur',
      state: 'Rajasthan',
      pincode: '302001',
      addressType: 'home',
      isDefaultShipping: true,
      isDefaultBilling: true,
    },
    billingAddress: {
      id: 'addr-test',
      fullName: 'Test Customer',
      mobile: '9876543210',
      houseNumber: '12A',
      street: 'Rose Street',
      city: 'Jaipur',
      state: 'Rajasthan',
      pincode: '302001',
      addressType: 'home',
      isDefaultShipping: true,
      isDefaultBilling: true,
    },
    paymentMethod: 'COD',
    customerEmail: 'variant-test@example.com',
    customerPhone: '9876543210',
  });
  const savedVariantOrder = orderRes.orderNumber ? localOrdersStore.get(orderRes.orderNumber) : null;
  const dupOrderRes = await createOrder({
    idempotencyKey: idemKey,
    items: [{ productId: 'prod-1', quantity: 1 }],
    __testRateLookupFn: mockRateLookup,
    shippingAddress: {
      id: 'addr-test',
      fullName: 'Test Customer',
      mobile: '9876543210',
      houseNumber: '12A',
      street: 'Rose Street',
      city: 'Jaipur',
      state: 'Rajasthan',
      pincode: '302001',
      addressType: 'home',
      isDefaultShipping: true,
      isDefaultBilling: true,
    },
    billingAddress: {
      id: 'addr-test',
      fullName: 'Test Customer',
      mobile: '9876543210',
      houseNumber: '12A',
      street: 'Rose Street',
      city: 'Jaipur',
      state: 'Rajasthan',
      pincode: '302001',
      addressType: 'home',
      isDefaultShipping: true,
      isDefaultBilling: true,
    },
    paymentMethod: 'COD',
    customerEmail: 'variant-test@example.com',
    customerPhone: '9876543210',
  });
  assert(
    Boolean(
      orderRes.success &&
        savedVariantOrder?.items?.[0]?.variantName === 'Colour: Ivory Cream • Size: M' &&
        savedVariantOrder?.codCharge === 50 &&
        savedVariantOrder?.paymentStatus === 'UNPAID' &&
        dupOrderRes.deduplicated === true &&
        dupOrderRes.orderNumber === orderRes.orderNumber
    ),
    'Order persists Colour & Size, ₹50 COD charge, keeps COD UNPAID, and deduplicates idempotency key'
  );

  // ------------------------------------------------------------------
  // SUMMARY REPORT
  // ------------------------------------------------------------------
  console.log('\n======================================================');
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;

  console.log(`TOTAL TESTS:  ${results.length}`);
  console.log(`PASSED:       ${passedCount}`);
  console.log(`FAILED:       ${failedCount}`);
  console.log('======================================================\n');

  if (failedCount > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error('Test suite runner crashed:', err);
  process.exit(1);
});
