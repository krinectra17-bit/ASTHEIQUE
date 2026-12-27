import { NextRequest, NextResponse } from 'next/server';
import { createRazorpayOrder, isRazorpayConfigured } from '@/lib/razorpay/client';
import { getOrderByNumber, localOrdersStore } from '@/lib/checkout/service';
import { getAdminClient } from '@/lib/supabase/admin';

export async function POST(request: NextRequest) {
  try {
    if (!isRazorpayConfigured()) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Razorpay gateway credentials are not configured on the server (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET).',
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const orderId = String(body?.orderId || '').trim();

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: 'Missing required orderId parameter' },
        { status: 400 }
      );
    }

    // Look up authoritative server order (never trust client-submitted amounts)
    const order = await getOrderByNumber(orderId);
    if (!order) {
      return NextResponse.json(
        { success: false, error: `Order not found for identifier: ${orderId}` },
        { status: 404 }
      );
    }

    if (order.paymentMethod !== 'RAZORPAY') {
      return NextResponse.json(
        { success: false, error: 'This order is configured for Cash on Delivery, not online payment.' },
        { status: 400 }
      );
    }

    if (order.paymentStatus === 'PAID') {
      return NextResponse.json(
        { success: false, error: 'Payment has already been completed for this order.' },
        { status: 409 }
      );
    }

    if (!Number.isFinite(order.totalAmount) || order.totalAmount < 1) {
      return NextResponse.json(
        { success: false, error: 'Order total must be at least ₹1 to initialize online payment.' },
        { status: 400 }
      );
    }

    const keyId =
      process.env.RAZORPAY_KEY_ID?.trim() ||
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() ||
      '';

    // Idempotent reuse if a Razorpay order was already created for this order
    if (order.razorpayOrderId) {
      return NextResponse.json({
        success: true,
        razorpayOrderId: order.razorpayOrderId,
        amount: Math.round(order.totalAmount * 100),
        currency: 'INR',
        keyId,
      });
    }

    const razorpayOrder = await createRazorpayOrder({
      amount: order.totalAmount,
      currency: 'INR',
      receipt: order.orderNumber,
      notes: {
        internal_order_id: order.id,
        order_number: order.orderNumber,
        customer_email: order.customerEmail,
      },
    });

    // Save razorpay_order_id link on order & create pending payment log for webhook tracing
    order.razorpayOrderId = razorpayOrder.id;
    localOrdersStore.set(order.orderNumber, order);
    localOrdersStore.set(order.id, order);

    const admin = getAdminClient();
    if (admin) {
      try {
        await admin
          .from('orders')
          .update({
            razorpay_order_id: razorpayOrder.id,
            updated_at: new Date().toISOString(),
          })
          .eq('id', order.id);

        await admin.from('payments').insert({
          order_id: order.id,
          payment_method: 'RAZORPAY',
          gateway_order_id: razorpayOrder.id,
          amount: order.totalAmount,
          currency: 'INR',
          status: 'PENDING',
        });
      } catch {
        // Retry gracefully if migration 07 not yet applied
      }
    }

    return NextResponse.json({
      success: true,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      keyId,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to initialize Razorpay payment order',
      },
      { status: 500 }
    );
  }
}
