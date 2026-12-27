import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { verifyWebhookSignature } from '@/lib/razorpay/client';
import { getOrderByNumber, localOrdersStore } from '@/lib/checkout/service';
import { commitStock, releaseStock } from '@/lib/inventory/service';
import { getAdminClient } from '@/lib/supabase/admin';
import { isShiprocketBookingBlockedForTesting } from '@/lib/shiprocket/client';
import { bookShipmentForOrder } from '@/lib/shiprocket/fulfillment';
import { sendOrderLifecycleEmail } from '@/lib/email/mailer';

const processedRazorpayWebhooks = new Set<string>();

async function findTargetOrderForRazorpayOrder(
  admin: ReturnType<typeof getAdminClient>,
  razorpayOrderId: string
): Promise<string | null> {
  if (!razorpayOrderId) return null;

  if (admin) {
    const { data: dbOrderByRzp } = await admin
      .from('orders')
      .select('id')
      .eq('razorpay_order_id', razorpayOrderId)
      .maybeSingle();

    if (dbOrderByRzp?.id) return dbOrderByRzp.id;

    const { data: dbPayment } = await admin
      .from('payments')
      .select('order_id')
      .eq('gateway_order_id', razorpayOrderId)
      .maybeSingle();

    if (dbPayment?.order_id) return dbPayment.order_id;
  }

  for (const ord of localOrdersStore.values()) {
    if (ord.razorpayOrderId === razorpayOrderId) {
      return ord.id;
    }
  }
  return null;
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-razorpay-signature');

    if (!signature) {
      return NextResponse.json({ error: 'Missing x-razorpay-signature header' }, { status: 400 });
    }

    // Strict raw-body HMAC verification (fails closed if secret missing)
    const isValid = verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }

    const eventData = JSON.parse(rawBody);
    const event = String(eventData.event || 'unknown');
    const payload = eventData.payload || {};

    const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');
    const eventId =
      request.headers.get('x-razorpay-event-id') ||
      `${event}:${payload?.payment?.entity?.id || payload?.refund?.entity?.id || payloadHash}`;

    // Idempotency replay protection
    if (processedRazorpayWebhooks.has(eventId)) {
      return NextResponse.json({ status: 'ok', received: true, duplicate: true });
    }

    const admin = getAdminClient();
    if (admin) {
      try {
        const { data: existingEvent } = await admin
          .from('webhook_events')
          .select('id')
          .eq('provider', 'razorpay')
          .eq('event_id', eventId)
          .maybeSingle();

        if (existingEvent) {
          processedRazorpayWebhooks.add(eventId);
          return NextResponse.json({ status: 'ok', received: true, duplicate: true });
        }

        await admin.from('webhook_events').insert({
          provider: 'razorpay',
          event_id: eventId,
          event_type: event,
          payload_hash: payloadHash,
        });
      } catch {
        // Resilient runtime lock if webhook_events table pending migration 07
      }
    }
    processedRazorpayWebhooks.add(eventId);

    switch (event) {
      case 'payment.captured': {
        const payment = payload.payment?.entity;
        const razorpayOrderId = payment?.order_id ? String(payment.order_id) : '';
        const razorpayPaymentId = payment?.id ? String(payment.id) : '';
        const capturedPaise = Number(payment?.amount || 0);

        const targetOrderId = await findTargetOrderForRazorpayOrder(admin, razorpayOrderId);
        if (targetOrderId) {
          const order = await getOrderByNumber(targetOrderId);
          if (
            order &&
            order.paymentStatus !== 'PAID' &&
            capturedPaise === Math.round(order.totalAmount * 100)
          ) {
            if (admin) {
              await admin
                .from('orders')
                .update({
                  payment_status: 'PAID',
                  status: 'PROCESSING',
                  updated_at: new Date().toISOString(),
                })
                .eq('id', order.id);

              await admin.from('payments').upsert(
                {
                  order_id: order.id,
                  payment_method: 'RAZORPAY',
                  gateway_order_id: razorpayOrderId,
                  gateway_payment_id: razorpayPaymentId || null,
                  amount: order.totalAmount,
                  currency: 'INR',
                  status: 'CAPTURED',
                },
                { onConflict: 'gateway_payment_id' }
              );
            }

            await commitStock(
              order.items.map((i) => ({
                productId: i.productId,
                variantId: i.variantId || null,
                quantity: i.quantity,
              })),
              order.id
            );

            order.paymentStatus = 'PAID';
            order.status = 'PROCESSING';
            order.razorpayPaymentId = razorpayPaymentId;
            localOrdersStore.set(order.orderNumber, order);
            localOrdersStore.set(order.id, order);

            await sendOrderLifecycleEmail('PREPAID_PAYMENT_SUCCESS', order);

            if (
              process.env.AUTO_BOOK_SHIPMENT === 'true' &&
              !isShiprocketBookingBlockedForTesting()
            ) {
              await bookShipmentForOrder(order.id);
            }
          }
        }
        break;
      }

      case 'payment.failed': {
        const payment = payload.payment?.entity;
        const razorpayOrderId = payment?.order_id ? String(payment.order_id) : '';
        const razorpayPaymentId = payment?.id ? String(payment.id) : '';
        const reason = String(payment?.error_description || 'Payment transaction failed');

        const targetOrderId = await findTargetOrderForRazorpayOrder(admin, razorpayOrderId);
        if (targetOrderId) {
          const order = await getOrderByNumber(targetOrderId);
          if (order && order.paymentStatus !== 'PAID') {
            if (admin) {
              await admin
                .from('orders')
                .update({ payment_status: 'FAILED', updated_at: new Date().toISOString() })
                .eq('id', order.id);

              await admin.from('payments').upsert({
                order_id: order.id,
                payment_method: 'RAZORPAY',
                gateway_order_id: razorpayOrderId,
                gateway_payment_id: razorpayPaymentId || null,
                amount: order.totalAmount,
                currency: 'INR',
                status: 'FAILED',
                raw_error: reason,
              });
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

            order.paymentStatus = 'FAILED';
            localOrdersStore.set(order.orderNumber, order);
            localOrdersStore.set(order.id, order);

            await sendOrderLifecycleEmail('PAYMENT_FAILED', order);
          }
        }
        break;
      }

      case 'refund.processed': {
        const refund = payload.refund?.entity;
        const paymentId = refund?.payment_id ? String(refund.payment_id) : '';

        if (paymentId && admin) {
          await admin
            .from('payments')
            .update({ status: 'REFUNDED', updated_at: new Date().toISOString() })
            .eq('gateway_payment_id', paymentId);
        }
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ status: 'ok', received: true });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Webhook processing error' },
      { status: 500 }
    );
  }
}
