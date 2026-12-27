import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { getOrderByNumber, localOrdersStore } from '@/lib/checkout/service';
import { sendOrderLifecycleEmail } from '@/lib/email/mailer';

const processedShippingWebhooks = new Set<string>();

export async function POST(request: NextRequest) {
  try {
    const expectedToken = process.env.SHIPROCKET_WEBHOOK_TOKEN?.trim();
    if (expectedToken && !expectedToken.includes('your_')) {
      const providedToken =
        request.headers.get('x-api-key') ||
        request.headers.get('x-shiprocket-token') ||
        request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

      if (!providedToken || providedToken.trim() !== expectedToken) {
        return NextResponse.json(
          { success: false, error: 'Invalid Shiprocket webhook token' },
          { status: 401 }
        );
      }
    }

    const rawBody = await request.text();
    const body = JSON.parse(rawBody);
    const awb = String(body?.awb || '').trim();
    const currentStatus = String(body?.current_status || '').trim();
    const scans = Array.isArray(body?.scans) ? body.scans : [];

    if (!awb || !currentStatus) {
      return NextResponse.json({ error: 'Missing AWB or current_status' }, { status: 400 });
    }

    const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');
    const eventId = `${awb}:${currentStatus}:${body?.current_timestamp || payloadHash}`;

    if (processedShippingWebhooks.has(eventId)) {
      return NextResponse.json({ success: true, received: true, duplicate: true });
    }

    const admin = getAdminClient();
    if (admin) {
      try {
        const { data: existingEvent } = await admin
          .from('webhook_events')
          .select('id')
          .eq('provider', 'shiprocket')
          .eq('event_id', eventId)
          .maybeSingle();

        if (existingEvent) {
          processedShippingWebhooks.add(eventId);
          return NextResponse.json({ success: true, received: true, duplicate: true });
        }

        await admin.from('webhook_events').insert({
          provider: 'shiprocket',
          event_id: eventId,
          event_type: currentStatus,
          payload_hash: payloadHash,
        });
      } catch {
        // Resilient runtime lock if migration pending
      }
    }
    processedShippingWebhooks.add(eventId);

    const statusLower = currentStatus.toLowerCase();
    const isDelivered = statusLower.includes('delivered') && !statusLower.includes('undelivered');
    const isOutForDelivery = statusLower.includes('out for delivery') || statusLower === 'ofd';
    const isInTransit =
      statusLower.includes('shipped') ||
      statusLower.includes('picked up') ||
      statusLower.includes('in transit');

    if (admin) {
      try {
        const { data: shipment } = await admin
          .from('shipments')
          .select('id, order_id, status')
          .eq('awb_code', awb)
          .maybeSingle();

        if (shipment) {
          await admin
            .from('shipments')
            .update({
              status: currentStatus,
              ...(isDelivered ? { delivered_date: new Date().toISOString() } : {}),
              updated_at: new Date().toISOString(),
            })
            .eq('id', shipment.id);

          const orderUpdates: Record<string, any> = {
            updated_at: new Date().toISOString(),
          };
          if (isDelivered) {
            orderUpdates.status = 'DELIVERED';
            orderUpdates.fulfillment_status = 'FULFILLED';
          } else if (isOutForDelivery) {
            orderUpdates.status = 'OUT_FOR_DELIVERY';
          } else if (isInTransit) {
            orderUpdates.status = 'SHIPPED';
          }

          await admin.from('orders').update(orderUpdates).eq('id', shipment.order_id);

          const latestScan = scans[0];
          await admin.from('shipment_events').insert({
            shipment_id: shipment.id,
            status: latestScan?.status || currentStatus,
            location: latestScan?.location || 'Logistics Hub',
            event_timestamp: new Date().toISOString(),
            description:
              latestScan?.activity || `Shiprocket webhook status updated to ${currentStatus}`,
          });

          const order = await getOrderByNumber(shipment.order_id);
          if (order) {
            if (isDelivered) {
              await sendOrderLifecycleEmail('DELIVERED', order);
            } else if (isOutForDelivery) {
              await sendOrderLifecycleEmail('OUT_FOR_DELIVERY', order);
            }
          }
        }
      } catch {
        // Resilient runtime update
      }
    }

    // Also update local in-memory store if matching order exists during testing
    for (const [key, ord] of localOrdersStore.entries()) {
      if (ord.shipment?.awbCode === awb) {
        ord.shipment.status = currentStatus;
        if (isDelivered) {
          ord.status = 'DELIVERED';
          ord.fulfillmentStatus = 'FULFILLED';
        } else if (isOutForDelivery) {
          ord.status = 'OUT_FOR_DELIVERY';
        } else if (isInTransit) {
          ord.status = 'SHIPPED';
        }
        ord.updatedAt = new Date().toISOString();
        localOrdersStore.set(key, ord);
      }
    }

    return NextResponse.json({ success: true, received: true });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Webhook processing error' },
      { status: 500 }
    );
  }
}
