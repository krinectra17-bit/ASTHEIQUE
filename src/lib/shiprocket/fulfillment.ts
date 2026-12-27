import { getAdminClient } from '@/lib/supabase/admin';
import { getOrderByNumber, localOrdersStore } from '@/lib/checkout/service';
import { resolveProductPackagingMetrics } from '@/lib/checkout/quote';
import { createShipment, ShipmentResult } from '@/lib/shiprocket/client';
import { sendOrderLifecycleEmail } from '@/lib/email/mailer';
import { Order } from '@/types';

export interface BookShipmentOutcome {
  success: boolean;
  alreadyBooked?: boolean;
  shipment?: ShipmentResult;
  error?: string;
}

const bookedOrderNumbersLock = new Set<string>();

/**
 * Safely books a Shiprocket shipment for an eligible order with database & runtime idempotency.
 * - Rejects unverified prepaid orders (paymentStatus !== 'PAID')
 * - Prevents duplicate AWB/order bookings per order
 * - Supports safe recovery/retry on previous partial/failed booking
 */
export async function bookShipmentForOrder(
  orderIdentifier: string,
  options?: {
    isRetry?: boolean;
    createShipmentFn?: (params: any) => Promise<ShipmentResult>;
  }
): Promise<BookShipmentOutcome> {
  const order = await getOrderByNumber(orderIdentifier);
  if (!order) {
    return { success: false, error: `Order ${orderIdentifier} was not found.` };
  }

  // Strict prepaid verification gate: never ship unverified Razorpay orders
  if (order.paymentMethod === 'RAZORPAY' && order.paymentStatus !== 'PAID') {
    return {
      success: false,
      error: `Cannot book shipment for unpaid Razorpay order ${order.orderNumber} (status: ${order.paymentStatus}). Verify payment first.`,
    };
  }

  if (order.status === 'CANCELLED' || order.status === 'REFUNDED') {
    return {
      success: false,
      error: `Cannot book shipment for ${order.status.toLowerCase()} order ${order.orderNumber}.`,
    };
  }

  // 1. Check runtime / DB idempotency (prevent duplicate Shiprocket bookings)
  if (order.shipment?.awbCode) {
    return {
      success: true,
      alreadyBooked: true,
      shipment: {
        shiprocketOrderId: order.shipment.shiprocketOrderId || '',
        shipmentId: order.shipment.shiprocketShipmentId || '',
        orderId: order.id,
        awbCode: order.shipment.awbCode,
        courierName: order.shipment.courierName || 'Shiprocket Courier',
        status: order.shipment.status || 'AWB_ASSIGNED',
        pickupStatus: order.shipment.pickupStatus || 'PENDING',
        pickupTokenNumber: order.shipment.pickupTokenNumber,
        labelUrl: order.shipment.labelUrl,
        trackingUrl:
          order.shipment.trackingUrl || `https://shiprocket.co/tracking/${order.shipment.awbCode}`,
      },
    };
  }

  const admin = getAdminClient();
  if (admin) {
    try {
      const { data: existingDbShipment } = await admin
        .from('shipments')
        .select('*')
        .eq('order_id', order.id)
        .maybeSingle();

      if (existingDbShipment?.awb_code) {
        return {
          success: true,
          alreadyBooked: true,
          shipment: {
            shiprocketOrderId: existingDbShipment.shiprocket_order_id || '',
            shipmentId: existingDbShipment.shiprocket_shipment_id || '',
            orderId: order.id,
            awbCode: existingDbShipment.awb_code,
            courierName: existingDbShipment.courier_name || 'Shiprocket Courier',
            status: existingDbShipment.status || 'AWB_ASSIGNED',
            pickupStatus: existingDbShipment.pickup_status || 'PENDING',
            pickupTokenNumber: existingDbShipment.pickup_token_number,
            labelUrl: existingDbShipment.label_url,
            trackingUrl:
              existingDbShipment.tracking_url ||
              `https://shiprocket.co/tracking/${existingDbShipment.awb_code}`,
          },
        };
      }
    } catch {
      // Proceed cleanly
    }
  }

  if (bookedOrderNumbersLock.has(order.orderNumber)) {
    return {
      success: false,
      error: `Shipment booking is already in progress for order ${order.orderNumber}.`,
    };
  }

  bookedOrderNumbersLock.add(order.orderNumber);

  try {
    const packaging = await resolveProductPackagingMetrics(order.items);
    const fullAddr = [
      order.shippingAddress.houseNumber,
      order.shippingAddress.street,
      order.shippingAddress.area,
      order.shippingAddress.landmark,
    ]
      .filter(Boolean)
      .join(', ');

    const billingAddr = order.billingAddress || order.shippingAddress;
    const fullBillingAddr = [
      billingAddr.houseNumber,
      billingAddr.street,
      billingAddr.area,
    ]
      .filter(Boolean)
      .join(', ');

    const runBooking = options?.createShipmentFn || createShipment;
    const shipment = await runBooking({
      orderId: order.id,
      orderNumber: options?.isRetry
        ? `${order.orderNumber}-R${(order.shipment?.retryCount || 0) + 1}`
        : order.orderNumber,
      orderDate: order.createdAt,
      billingAddress: {
        fullName: billingAddr.fullName,
        email: order.customerEmail,
        phone: order.customerPhone,
        address: fullBillingAddr || fullAddr,
        city: billingAddr.city,
        state: billingAddr.state,
        pincode: billingAddr.pincode,
      },
      shippingAddress: {
        fullName: order.shippingAddress.fullName,
        email: order.customerEmail,
        phone: order.customerPhone,
        address: fullAddr,
        city: order.shippingAddress.city,
        state: order.shippingAddress.state,
        pincode: order.shippingAddress.pincode,
      },
      orderItems: order.items.map((i) => ({
        name: i.variantName ? `${i.productName} (${i.variantName})` : i.productName,
        sku: i.sku,
        units: i.quantity,
        sellingPrice: i.unitPrice,
      })),
      paymentMethod: order.paymentMethod === 'COD' ? 'COD' : 'Prepaid',
      subtotal: order.totalAmount,
      total: order.totalAmount,
      length: packaging.dimensionsCm.length,
      breadth: packaging.dimensionsCm.breadth,
      height: packaging.dimensionsCm.height,
      weightInKg: packaging.totalWeightKg,
    });

    // Update local state
    const updatedOrder: Order = {
      ...order,
      fulfillmentStatus: 'PROCESSING',
      shipment: {
        shiprocketOrderId: shipment.shiprocketOrderId,
        shiprocketShipmentId: shipment.shipmentId,
        courierName: shipment.courierName,
        awbCode: shipment.awbCode,
        status: shipment.status,
        pickupStatus: shipment.pickupStatus,
        pickupTokenNumber: shipment.pickupTokenNumber,
        pickupError: shipment.pickupError,
        labelUrl: shipment.labelUrl,
        trackingUrl: shipment.trackingUrl,
        lastError: undefined,
      },
      updatedAt: new Date().toISOString(),
    };
    localOrdersStore.set(updatedOrder.orderNumber, updatedOrder);
    localOrdersStore.set(updatedOrder.id, updatedOrder);

    if (admin) {
      try {
        await admin
          .from('orders')
          .update({
            fulfillment_status: 'PROCESSING',
            updated_at: new Date().toISOString(),
          })
          .eq('id', order.id);

        const upsertPayload = {
          order_id: order.id,
          shiprocket_order_id: shipment.shiprocketOrderId,
          shiprocket_shipment_id: shipment.shipmentId,
          courier_name: shipment.courierName,
          awb_code: shipment.awbCode,
          label_url: shipment.labelUrl || null,
          status: shipment.status,
          pickup_status: shipment.pickupStatus,
          pickup_token_number: shipment.pickupTokenNumber || null,
          pickup_error: shipment.pickupError || null,
          tracking_url: shipment.trackingUrl,
          shipping_charge: order.shippingFee || 0,
          last_error: null,
          raw_response: shipment.rawResponse || null,
          updated_at: new Date().toISOString(),
        };

        let shipRes = await admin
          .from('shipments')
          .upsert(upsertPayload, { onConflict: 'order_id' })
          .select('id')
          .single();

        if (shipRes.error && shipRes.error.message?.includes('pickup_status')) {
          shipRes = await admin
            .from('shipments')
            .insert({
              order_id: order.id,
              shiprocket_order_id: shipment.shiprocketOrderId,
              shiprocket_shipment_id: shipment.shipmentId,
              courier_name: shipment.courierName,
              awb_code: shipment.awbCode,
              label_url: shipment.labelUrl || null,
              status: shipment.status,
              tracking_url: shipment.trackingUrl,
            })
            .select('id')
            .single();
        }

        if (shipRes.data?.id) {
          await admin.from('shipment_events').insert({
            shipment_id: shipRes.data.id,
            status: shipment.status,
            location: 'Fulfillment Hub',
            event_timestamp: new Date().toISOString(),
            description: `Booked with ${shipment.courierName} • AWB: ${shipment.awbCode} • Pickup: ${shipment.pickupStatus}`,
          });
        }
      } catch {
        // Resilient runtime update preserved
      }
    }

    // Fire & forget transactional Shipment Booked email
    await sendOrderLifecycleEmail('SHIPMENT_BOOKED', updatedOrder);

    return {
      success: true,
      shipment,
    };
  } catch (err: any) {
    const errMsg = err?.message || 'Shiprocket shipment creation failed';

    const nextRetry = (order.shipment?.retryCount || 0) + 1;
    const failedOrder: Order = {
      ...order,
      shipment: {
        ...(order.shipment || {}),
        status: 'FAILED',
        lastError: errMsg,
        retryCount: nextRetry,
      },
      updatedAt: new Date().toISOString(),
    };
    localOrdersStore.set(failedOrder.orderNumber, failedOrder);
    localOrdersStore.set(failedOrder.id, failedOrder);

    if (admin) {
      try {
        await admin.from('shipments').upsert(
          {
            order_id: order.id,
            status: 'FAILED',
            last_error: errMsg,
            retry_count: nextRetry,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'order_id' }
        );
      } catch {
        // Non-blocking error record
      }
    }

    return {
      success: false,
      error: errMsg,
    };
  } finally {
    bookedOrderNumbersLock.delete(order.orderNumber);
  }
}
