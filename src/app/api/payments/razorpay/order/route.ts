import { NextRequest, NextResponse } from 'next/server';
import {
  createRazorpayOrder,
  getRazorpayKeyId,
  isRazorpayConfigured,
  isRazorpayTestMode,
  normalizeRazorpayError,
} from '@/lib/razorpay/client';
import { getOrderByNumber, localOrdersStore } from '@/lib/checkout/service';
import { getAdminClient } from '@/lib/supabase/admin';

type OrderInitStage =
  | 'env_check'
  | 'parse_request'
  | 'order_lookup'
  | 'validation'
  | 'razorpay_order_create'
  | 'supabase_persist';

export async function POST(request: NextRequest) {
  let stage: OrderInitStage = 'env_check';

  try {
    if (!isRazorpayConfigured()) {
      console.error('[Razorpay Order Init]', {
        stage: 'env_check',
        statusCode: 503,
        code: 'RAZORPAY_NOT_CONFIGURED',
      });
      return NextResponse.json(
        {
          success: false,
          error:
            'Razorpay gateway credentials are not configured on the server (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET).',
        },
        { status: 503 }
      );
    }

    stage = 'parse_request';
    const body = await request.json();
    const orderId = String(body?.orderId || '').trim();

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: 'Missing required orderId parameter' },
        { status: 400 }
      );
    }

    // Look up authoritative server order (never trust client-submitted amounts)
    stage = 'order_lookup';
    const order = await getOrderByNumber(orderId);
    if (!order) {
      console.warn('[Razorpay Order Init]', {
        stage: 'order_lookup',
        statusCode: 404,
        code: 'ORDER_NOT_FOUND',
      });
      return NextResponse.json(
        { success: false, error: `Order not found for identifier: ${orderId}` },
        { status: 404 }
      );
    }

    stage = 'validation';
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

    const keyId = getRazorpayKeyId();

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

    stage = 'razorpay_order_create';
    const razorpayOrder = await createRazorpayOrder({
      amount: order.totalAmount,
      currency: 'INR',
      receipt: order.orderNumber,
      notes: {
        internal_order_id: order.id,
        order_number: order.orderNumber,
      },
    });

    // Save razorpay_order_id link on order & create pending payment log for webhook tracing
    stage = 'supabase_persist';
    order.razorpayOrderId = razorpayOrder.id;
    localOrdersStore.set(order.orderNumber, order);
    localOrdersStore.set(order.id, order);

    const admin = getAdminClient();
    if (admin) {
      try {
        const { error: orderUpdateErr } = await admin
          .from('orders')
          .update({
            razorpay_order_id: razorpayOrder.id,
            updated_at: new Date().toISOString(),
          })
          .eq('id', order.id);

        if (orderUpdateErr) {
          console.warn('[Razorpay Order Init]', {
            stage: 'supabase_persist',
            target: 'orders.update',
            code: orderUpdateErr.code || 'DB_ERROR',
          });
        }

        const { error: paymentInsertErr } = await admin.from('payments').insert({
          order_id: order.id,
          payment_method: 'RAZORPAY',
          gateway_order_id: razorpayOrder.id,
          amount: order.totalAmount,
          currency: 'INR',
          status: 'PENDING',
        });

        if (paymentInsertErr) {
          console.warn('[Razorpay Order Init]', {
            stage: 'supabase_persist',
            target: 'payments.insert',
            code: paymentInsertErr.code || 'DB_ERROR',
          });
        }
      } catch (dbEx: any) {
        console.warn('[Razorpay Order Init]', {
          stage: 'supabase_persist',
          code: dbEx?.code || 'DB_EXCEPTION',
        });
      }
    }

    return NextResponse.json({
      success: true,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      keyId,
    });
  } catch (error: unknown) {
    const normalized = normalizeRazorpayError(error);
    const httpStatus =
      normalized.statusCode >= 400 && normalized.statusCode < 600
        ? normalized.statusCode
        : 500;

    console.error('[Razorpay Order Init Failed]', {
      stage,
      statusCode: httpStatus,
      code: normalized.razorpayCode || 'INTERNAL_ERROR',
      keyMode: isRazorpayTestMode() ? 'test' : 'live_or_unset',
    });

    return NextResponse.json(
      {
        success: false,
        error: normalized.message,
        errorCode: normalized.razorpayCode || 'RAZORPAY_INIT_FAILED',
        stage,
      },
      { status: httpStatus }
    );
  }
}
