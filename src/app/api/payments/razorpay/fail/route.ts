import { NextRequest, NextResponse } from 'next/server';
import { getOrderByNumber, localOrdersStore } from '@/lib/checkout/service';
import { releaseStock } from '@/lib/inventory/service';
import { getAdminClient } from '@/lib/supabase/admin';

/**
 * Records client-reported Razorpay failure or dismissal cleanly by verifying
 * the order is NOT already PAID and releasing reserved inventory.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const orderId = String(body?.orderId || '').trim();
    const razorpayOrderId = body?.razorpayOrderId ? String(body.razorpayOrderId).trim() : null;
    const razorpayPaymentId = body?.razorpayPaymentId ? String(body.razorpayPaymentId).trim() : null;
    const nextState = body?.status === 'CANCELLED' ? 'CANCELLED' : 'FAILED';
    const reason = String(body?.reason || 'Payment incomplete or cancelled').slice(0, 300);

    if (!orderId) {
      return NextResponse.json({ success: false, error: 'Missing orderId' }, { status: 400 });
    }

    const order = await getOrderByNumber(orderId);
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    // Never downgrade an already verified PAID order
    if (order.paymentStatus === 'PAID') {
      return NextResponse.json({ success: true, alreadyPaid: true });
    }

    order.paymentStatus = 'FAILED';
    if (nextState === 'CANCELLED') {
      order.status = 'CANCELLED';
      order.fulfillmentStatus = 'CANCELLED';
    }
    order.updatedAt = new Date().toISOString();
    localOrdersStore.set(order.orderNumber, order);
    localOrdersStore.set(order.id, order);

    const admin = getAdminClient();
    if (admin) {
      try {
        await admin
          .from('orders')
          .update({
            payment_status: 'FAILED',
            ...(nextState === 'CANCELLED'
              ? { status: 'CANCELLED', fulfillment_status: 'CANCELLED' }
              : {}),
            updated_at: new Date().toISOString(),
          })
          .eq('id', order.id);

        if (razorpayOrderId) {
          await admin.from('payments').upsert({
            order_id: order.id,
            payment_method: 'RAZORPAY',
            gateway_order_id: razorpayOrderId,
            gateway_payment_id: razorpayPaymentId,
            amount: order.totalAmount,
            currency: 'INR',
            status: nextState,
            raw_error: reason,
          });
        }
      } catch {
        // Resilient non-fatal log error
      }
    }

    await releaseStock(
      order.items.map((i) => ({
        productId: i.productId,
        variantId: i.variantId || null,
        quantity: i.quantity,
      })),
      order.id,
      reason
    );

    return NextResponse.json({ success: true, status: nextState });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Unable to record payment cancellation' },
      { status: 500 }
    );
  }
}
