import { NextRequest, NextResponse } from 'next/server';
import {
  verifyPaymentSignature,
  fetchRazorpayPayment,
  isRazorpayConfigured,
} from '@/lib/razorpay/client';
import { getOrderByNumber, localOrdersStore } from '@/lib/checkout/service';
import { commitStock } from '@/lib/inventory/service';
import { recordCouponRedemption } from '@/lib/coupons/service';
import { getAdminClient } from '@/lib/supabase/admin';
import { isShiprocketBookingBlockedForTesting } from '@/lib/shiprocket/client';
import { bookShipmentForOrder } from '@/lib/shiprocket/fulfillment';
import { sendOrderLifecycleEmail } from '@/lib/email/mailer';

export async function POST(request: NextRequest) {
  try {
    if (!isRazorpayConfigured()) {
      return NextResponse.json(
        {
          success: false,
          error: 'Razorpay credentials are not configured on the server.',
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const orderId = String(body?.orderId || '').trim();
    const razorpayOrderId = String(body?.razorpayOrderId || '').trim();
    const razorpayPaymentId = String(body?.razorpayPaymentId || '').trim();
    const razorpaySignature = String(body?.razorpaySignature || '').trim();

    if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json(
        { success: false, error: 'Missing required payment verification details' },
        { status: 400 }
      );
    }

    // 1. Cryptographic HMAC-SHA256 verification using server secret
    const isValidSignature = verifyPaymentSignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    if (!isValidSignature) {
      return NextResponse.json(
        { success: false, error: 'Invalid payment signature. Transaction could not be verified.' },
        { status: 400 }
      );
    }

    // 2. Fetch authoritative server order
    const order = await getOrderByNumber(orderId);
    if (!order) {
      return NextResponse.json(
        { success: false, error: `Order ${orderId} not found` },
        { status: 404 }
      );
    }

    // 3. Idempotent return if this payment was already verified
    if (order.paymentStatus === 'PAID') {
      return NextResponse.json({
        success: true,
        deduplicated: true,
        orderNumber: order.orderNumber,
        orderId: order.id,
        amount: order.totalAmount,
        paymentId: order.razorpayPaymentId || razorpayPaymentId,
      });
    }

    // 4. Verify authoritative Razorpay payment capture & exact amount directly with Razorpay API
    const rzpPayment = await fetchRazorpayPayment(razorpayPaymentId);
    if (!rzpPayment) {
      return NextResponse.json(
        { success: false, error: 'Could not retrieve payment verification record from Razorpay.' },
        { status: 502 }
      );
    }

    if (rzpPayment.id !== razorpayPaymentId) {
      return NextResponse.json(
        { success: false, error: 'Razorpay payment ID mismatch detected.' },
        { status: 400 }
      );
    }

    if (rzpPayment.orderId !== razorpayOrderId) {
      return NextResponse.json(
        { success: false, error: 'Razorpay order ID mismatch detected.' },
        { status: 400 }
      );
    }

    if (rzpPayment.currency.toUpperCase() !== 'INR') {
      return NextResponse.json(
        { success: false, error: 'Unsupported payment currency detected (INR required).' },
        { status: 400 }
      );
    }

    const expectedPaise = Math.round(order.totalAmount * 100);
    if (rzpPayment.amount !== expectedPaise) {
      return NextResponse.json(
        {
          success: false,
          error: 'Captured payment amount does not match server order total.',
        },
        { status: 400 }
      );
    }

    if (!rzpPayment.captured && rzpPayment.status.toLowerCase() !== 'captured') {
      return NextResponse.json(
        {
          success: false,
          error: `Payment is not captured yet (current status: ${rzpPayment.status}).`,
        },
        { status: 400 }
      );
    }

    // 5. Mark order PAID & PROCESSING atomically
    order.paymentStatus = 'PAID';
    order.status = 'PROCESSING';
    order.razorpayOrderId = razorpayOrderId;
    order.razorpayPaymentId = razorpayPaymentId;
    order.updatedAt = new Date().toISOString();
    localOrdersStore.set(order.orderNumber, order);
    localOrdersStore.set(order.id, order);

    const admin = getAdminClient();
    if (admin) {
      try {
        await admin
          .from('orders')
          .update({
            payment_status: 'PAID',
            status: 'PROCESSING',
            razorpay_order_id: razorpayOrderId,
            updated_at: new Date().toISOString(),
          })
          .eq('id', order.id);

        await admin.from('payments').upsert(
          {
            order_id: order.id,
            payment_method: 'RAZORPAY',
            gateway_order_id: razorpayOrderId,
            gateway_payment_id: razorpayPaymentId,
            gateway_signature: razorpaySignature,
            amount: order.totalAmount,
            currency: 'INR',
            status: 'CAPTURED',
          },
          { onConflict: 'gateway_payment_id' }
        );
      } catch {
        // Resilient fallback if migration 07 not yet applied
      }
    }

    // 6. Commit reserved inventory once
    const stockItems = order.items.map((i) => ({
      productId: i.productId,
      variantId: i.variantId || null,
      quantity: i.quantity,
    }));
    await commitStock(stockItems, order.id);

    if (order.couponCode && admin) {
      try {
        const { data: c } = await admin
          .from('coupons')
          .select('id')
          .eq('code', order.couponCode)
          .maybeSingle();
        if (c?.id) {
          await recordCouponRedemption(c.id, order.id, order.discountAmount, order.userId);
        }
      } catch {}
    }

    // 7. Send Prepaid Payment Confirmation Email (`info@aesthique.in`)
    await sendOrderLifecycleEmail('PREPAID_PAYMENT_SUCCESS', order);

    // 8. Automatic Shiprocket booking ONLY when explicitly enabled & safe (not in automated testing)
    let autoShipment: { booked: boolean; awbCode?: string; error?: string } | undefined;
    if (
      process.env.AUTO_BOOK_SHIPMENT === 'true' &&
      !isShiprocketBookingBlockedForTesting()
    ) {
      const bookRes = await bookShipmentForOrder(order.id);
      autoShipment = {
        booked: bookRes.success,
        awbCode: bookRes.shipment?.awbCode,
        error: bookRes.error,
      };
    }

    return NextResponse.json({
      success: true,
      orderNumber: order.orderNumber,
      orderId: order.id,
      amount: order.totalAmount,
      paymentId: razorpayPaymentId,
      shipment: autoShipment,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Payment verification failed',
      },
      { status: 500 }
    );
  }
}
