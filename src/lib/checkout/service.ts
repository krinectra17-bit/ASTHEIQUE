import { getAdminClient } from '@/lib/supabase/admin';
import { calculateCartPricing, calculateItemInclusiveTax, DEFAULT_GST_RATE } from '@/lib/pricing/engine';
import { getStorePublicSettings } from '@/lib/data/catalog-service';
import { computeLiveCheckoutQuote } from '@/lib/checkout/quote';
import {
  ServiceabilityResult,
  isShiprocketBookingBlockedForTesting,
} from '@/lib/shiprocket/client';
import { sendOrderLifecycleEmail } from '@/lib/email/mailer';
import { validateCoupon, recordCouponRedemption } from '@/lib/coupons/service';
import { reserveStock, commitStock, releaseStock } from '@/lib/inventory/service';
import { formatSelectedVariantLabel } from '@/lib/variants/presets';
import { PRODUCTS } from '@/lib/data/mock-catalog';
import { Order, OrderItem, UserAddress, CartItem } from '@/types';

export interface CreateOrderRequest {
  items: {
    productId: string;
    variantId?: string | null;
    variantName?: string | null;
    selectedColor?: { name: string; hex?: string | null } | null;
    selectedSize?: string | null;
    quantity: number;
  }[];
  shippingAddress: UserAddress;
  billingAddress: UserAddress;
  paymentMethod: 'RAZORPAY' | 'COD';
  couponCode?: string | null;
  customerEmail: string;
  customerPhone: string;
  userId?: string | null;
  notes?: string;
  idempotencyKey?: string | null;
  /** Internal test harness dependency injection only — stripped in HTTP API route */
  __testRateLookupFn?: (args: {
    deliveryPincode: string;
    weightInKg: number;
    isCod: boolean;
    lengthCm?: number;
    breadthCm?: number;
    heightCm?: number;
  }) => Promise<ServiceabilityResult>;
}

export interface CreateOrderResponse {
  success: boolean;
  orderId?: string;
  orderNumber?: string;
  totalAmount?: number;
  shippingFee?: number;
  codCharge?: number;
  currency?: string;
  error?: string;
  isCod?: boolean;
  isRazorpay?: boolean;
  deduplicated?: boolean;
}

// In-memory runtime order & idempotency stores when service-role persistence is offline
export const localOrdersStore = new Map<string, Order>();
export const localIdempotencyStore = new Map<string, Order>();

/**
 * Creates an order with strict server-authoritative pricing and inventory check
 */
export async function createOrder(
  req: CreateOrderRequest
): Promise<CreateOrderResponse> {
  try {
    if (!req.items || req.items.length === 0) {
      return { success: false, error: 'Your cart is empty' };
    }

    if (!req.customerEmail || !req.customerPhone) {
      return { success: false, error: 'Customer email and phone are required' };
    }

    if (!req.shippingAddress || !req.shippingAddress.pincode) {
      return { success: false, error: 'Valid shipping address is required' };
    }

    const admin = getAdminClient();
    const idempotencyKey = req.idempotencyKey?.trim() || null;

    // 0. Server-side Duplicate Order Prevention (Idempotency Check)
    if (idempotencyKey) {
      const cached = localIdempotencyStore.get(idempotencyKey);
      if (cached) {
        return {
          success: true,
          orderId: cached.id,
          orderNumber: cached.orderNumber,
          totalAmount: cached.totalAmount,
          shippingFee: cached.shippingFee,
          codCharge: cached.codCharge || 0,
          currency: 'INR',
          isCod: cached.paymentMethod === 'COD',
          isRazorpay: cached.paymentMethod === 'RAZORPAY',
          deduplicated: true,
        };
      }

      if (admin) {
        try {
          const { data: existingOrder } = await admin
            .from('orders')
            .select('id, order_number, total_amount, shipping_fee, cod_charge, payment_method')
            .eq('idempotency_key', idempotencyKey)
            .maybeSingle();

          if (existingOrder) {
            return {
              success: true,
              orderId: existingOrder.id,
              orderNumber: existingOrder.order_number,
              totalAmount: Number(existingOrder.total_amount),
              shippingFee: Number(existingOrder.shipping_fee || 0),
              codCharge: Number(existingOrder.cod_charge || 0),
              currency: 'INR',
              isCod: existingOrder.payment_method === 'COD',
              isRazorpay: existingOrder.payment_method === 'RAZORPAY',
              deduplicated: true,
            };
          }
        } catch {
          // Migration 07 optional column fallback
        }
      }
    }

    // 1. Resolve product details and server-authoritative prices
    const resolvedCartItems: CartItem[] = [];

    for (const item of req.items) {
      let productData: any = null;
      let variantData: any = null;

      if (admin) {
        try {
          const { data: p } = await admin
            .from('products')
            .select('*, product_variants(*), product_images(*)')
            .eq('id', item.productId)
            .single();

          if (p) {
            productData = p;
            if (item.variantId) {
              variantData = p.product_variants?.find((v: any) => v.id === item.variantId);
            }
          }
        } catch {
          // Fall through to mock catalog
        }
      }

      if (!productData) {
        const mockP = PRODUCTS.find((p) => p.id === item.productId);
        if (!mockP) {
          return { success: false, error: `Product not found for ID: ${item.productId}` };
        }
        productData = mockP;
        if (item.variantId) {
          variantData = mockP.variants?.find((v) => v.id === item.variantId);
        }
      }

      const unitPrice =
        (productData.salePrice ?? productData.regularPrice ?? productData.regular_price) +
        (variantData?.priceAdjustment ?? variantData?.price_adjustment ?? 0);

      const primaryImg =
        variantData?.imageUrl ||
        variantData?.image_url ||
        productData.primaryImage ||
        productData.product_images?.[0]?.image_url ||
        'https://images.unsplash.com/photo-1616046229478-9901c5536a45?auto=format&fit=crop&w=1000&q=80';

      const specGst = Array.isArray(productData.specifications)
        ? productData.specifications.find((s: any) => s?.label === 'GST Rate')?.value
        : undefined;
      const parsedSpecGst = specGst ? Number(String(specGst).replace(/[^0-9.]/g, '')) : NaN;
      const itemGstRate =
        productData.gst_rate !== undefined && productData.gst_rate !== null
          ? Number(productData.gst_rate)
          : productData.gstRate !== undefined && productData.gstRate !== null
            ? Number(productData.gstRate)
            : !Number.isNaN(parsedSpecGst)
              ? parsedSpecGst
              : DEFAULT_GST_RATE;

      const activeVariants = (
        productData.product_variants ||
        productData.variants ||
        []
      ).filter((v: any) => (v.is_active ?? v.isActive) !== false);

      const availableColors = activeVariants.filter(
        (v: any) => (v.variant_type ?? v.variantType) === 'Color'
      );
      const availableSizes = activeVariants.filter(
        (v: any) => (v.variant_type ?? v.variantType) === 'Size'
      );

      let verifiedColorName: string | null = null;
      let verifiedSizeLabel: string | null = null;

      if (availableColors.length > 0) {
        const reqColor = item.selectedColor?.name?.trim();
        const matchedColor = reqColor
          ? availableColors.find(
              (c: any) =>
                String(c.variant_value ?? c.variantValue).trim().toLowerCase() ===
                reqColor.toLowerCase()
            )
          : null;
        if (!matchedColor) {
          return {
            success: false,
            error: `Please select a valid colour option for "${productData.name}".`,
          };
        }
        verifiedColorName = matchedColor.variant_value ?? matchedColor.variantValue;
      } else if (item.selectedColor?.name?.trim()) {
        verifiedColorName = item.selectedColor.name.trim();
      }

      if (availableSizes.length > 0) {
        const reqSize = item.selectedSize?.trim();
        const matchedSize = reqSize
          ? availableSizes.find(
              (s: any) =>
                String(s.variant_value ?? s.variantValue).trim().toLowerCase() ===
                reqSize.toLowerCase()
            )
          : null;
        if (!matchedSize) {
          return {
            success: false,
            error: `Please select a valid size option for "${productData.name}".`,
          };
        }
        verifiedSizeLabel = matchedSize.variant_value ?? matchedSize.variantValue;
      } else if (item.selectedSize?.trim()) {
        verifiedSizeLabel = item.selectedSize.trim();
      }

      const resolvedVariantLabel = formatSelectedVariantLabel({
        colorName: verifiedColorName,
        sizeLabel: verifiedSizeLabel,
        fallbackVariantName:
          variantData?.name || variantData?.variantValue || item.variantName || null,
      });

      resolvedCartItems.push({
        id: `cart_item_${item.productId}_${item.variantId || 'base'}`,
        productId: item.productId,
        variantId: item.variantId,
        productName: productData.name,
        variantName: resolvedVariantLabel,
        selectedColor: verifiedColorName
          ? { name: verifiedColorName, hex: item.selectedColor?.hex || null }
          : null,
        selectedSize: verifiedSizeLabel,
        sku: variantData?.sku || productData.sku,
        unitPrice,
        gstRate: itemGstRate,
        quantity: item.quantity,
        imageUrl: primaryImg,
        maxStock: 25,
      });
    }

    // 2. Server-Side Coupon Validation
    let couponObj = null;
    if (req.couponCode) {
      const subtotalTemp = resolvedCartItems.reduce(
        (sum, it) => sum + it.unitPrice * it.quantity,
        0
      );
      const couponValidation = await validateCoupon(
        req.couponCode,
        subtotalTemp,
        req.userId || undefined
      );

      if (!couponValidation.valid) {
        return { success: false, error: couponValidation.message };
      }
      couponObj = couponValidation.coupon;
    }

    // 3. Server-Authoritative Live Shiprocket Shipping Quote, COD Fee & Tax Breakdown
    const quote = await computeLiveCheckoutQuote({
      pincode: req.shippingAddress.pincode,
      paymentMethod: req.paymentMethod,
      cartItems: resolvedCartItems,
      coupon: couponObj,
      rateLookupFn: req.__testRateLookupFn,
    });

    if (!quote.success) {
      return {
        success: false,
        error:
          quote.error ||
          'Unable to verify courier shipping rate with Shiprocket. Please retry.',
      };
    }

    const storeSettings = await getStorePublicSettings();
    const pricing = calculateCartPricing(resolvedCartItems, couponObj, {
      freeShippingThreshold: storeSettings.freeShippingThreshold,
      standardShippingFee: storeSettings.standardShippingFee,
      paymentMethod: req.paymentMethod,
      liveShippingRate: quote.isFreeShipping ? 0 : quote.liveCourierRate,
    });

    // 4. Reserve stock atomically
    const referenceId = `ref_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const reservation = await reserveStock(req.items, referenceId);
    if (!reservation.success) {
      return {
        success: false,
        error: reservation.error || 'One or more items are out of stock',
      };
    }

    // 5. Generate human-readable order number
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `AES-${dateStr}-${randomSuffix}`;
    const orderId = `ord_${Date.now()}_${randomSuffix}`;

    // 6. Build Order & OrderItems with preserved per-item GST rates
    const discountRatio =
      pricing.subtotal > 0
        ? Math.max(0, pricing.subtotal - pricing.discount) / pricing.subtotal
        : 1;

    const orderItems: OrderItem[] = resolvedCartItems.map((ci) => {
      const lineTotal = ci.unitPrice * ci.quantity;
      const itemGst = ci.gstRate ?? DEFAULT_GST_RATE;
      const itemTax = calculateItemInclusiveTax(lineTotal * discountRatio, itemGst);
      return {
        id: `oi_${ci.productId}_${Date.now()}`,
        productId: ci.productId,
        variantId: ci.variantId,
        productName: ci.productName,
        variantName: ci.variantName,
        sku: ci.sku,
        unitPrice: ci.unitPrice,
        gstRate: itemGst,
        taxAmount: itemTax,
        quantity: ci.quantity,
        totalPrice: lineTotal,
        imageUrl: ci.imageUrl,
      };
    });

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      userId: req.userId || null,
      customerEmail: req.customerEmail,
      customerPhone: req.customerPhone,
      status: req.paymentMethod === 'COD' ? 'PROCESSING' : 'PENDING',
      paymentStatus: 'UNPAID',
      fulfillmentStatus: 'UNFULFILLED',
      currency: 'INR',
      subtotalAmount: pricing.subtotal,
      discountAmount: pricing.discount,
      taxAmount: pricing.taxAmount,
      shippingFee: pricing.shippingFee,
      codCharge: pricing.codCharge,
      totalAmount: pricing.total,
      paymentMethod: req.paymentMethod,
      shippingCourier: quote.selectedCourierName || null,
      shippingRateSource: quote.shippingRateSource,
      idempotencyKey,
      shippingAddress: req.shippingAddress,
      billingAddress: req.billingAddress,
      items: orderItems,
      couponCode: req.couponCode || null,
      notes: req.notes,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Store in memory for instant availability in tracking and account pages
    localOrdersStore.set(orderNumber, newOrder);
    localOrdersStore.set(orderId, newOrder);
    if (idempotencyKey) {
      localIdempotencyStore.set(idempotencyKey, newOrder);
    }

    // 7. Persist to Supabase if admin client is available
    if (admin) {
      try {
        const baseInsert = {
          order_number: orderNumber,
          user_id: req.userId || null,
          customer_email: req.customerEmail,
          customer_phone: req.customerPhone,
          status: newOrder.status,
          payment_status: newOrder.paymentStatus,
          fulfillment_status: newOrder.fulfillmentStatus,
          currency: 'INR',
          subtotal_amount: newOrder.subtotalAmount,
          discount_amount: newOrder.discountAmount,
          tax_amount: newOrder.taxAmount,
          shipping_fee: newOrder.shippingFee,
          shipping_address_snapshot: newOrder.shippingAddress,
          billing_address_snapshot: newOrder.billingAddress,
          notes: newOrder.notes,
        };

        let insertOrderRes = await admin
          .from('orders')
          .insert({
            ...baseInsert,
            payment_method: newOrder.paymentMethod,
            cod_charge: newOrder.codCharge || 0,
            idempotency_key: idempotencyKey,
            shipping_courier: newOrder.shippingCourier || null,
            shipping_rate_source:
              newOrder.shippingRateSource === 'estimated'
                ? null
                : newOrder.shippingRateSource || null,
          })
          .select('id')
          .single();

        if (
          insertOrderRes.error &&
          (insertOrderRes.error.message?.includes('cod_charge') ||
            insertOrderRes.error.message?.includes('idempotency_key') ||
            insertOrderRes.error.message?.includes('payment_method') ||
            insertOrderRes.error.message?.includes('shipping_courier') ||
            insertOrderRes.error.message?.includes('shipping_rate_source'))
        ) {
          insertOrderRes = await admin
            .from('orders')
            .insert(baseInsert)
            .select('id')
            .single();
        }

        const dbOrder = insertOrderRes.data;
        const orderError = insertOrderRes.error;

        if (!orderError && dbOrder) {
          const dbOrderId = dbOrder.id;
          newOrder.id = dbOrderId;
          localOrdersStore.set(dbOrderId, newOrder);
          if (idempotencyKey) {
            localIdempotencyStore.set(idempotencyKey, newOrder);
          }

          // Insert order items (including per-item GST snapshot; retry cleanly without GST cols if DB migration pending)
          const itemRows = orderItems.map((oi) => ({
            order_id: dbOrderId,
            product_id: oi.productId,
            variant_id: oi.variantId || null,
            product_name: oi.productName,
            variant_name: oi.variantName || null,
            sku: oi.sku,
            unit_price: oi.unitPrice,
            gst_rate: oi.gstRate ?? DEFAULT_GST_RATE,
            tax_amount: oi.taxAmount ?? 0,
            quantity: oi.quantity,
            total_price: oi.totalPrice,
            image_url: oi.imageUrl,
          }));

          const { error: itemsErr } = await admin.from('order_items').insert(itemRows);
          if (itemsErr && itemsErr.message?.includes('gst_rate')) {
            await admin.from('order_items').insert(
              orderItems.map((oi) => ({
                order_id: dbOrderId,
                product_id: oi.productId,
                variant_id: oi.variantId || null,
                product_name: oi.productName,
                variant_name: oi.variantName || null,
                sku: oi.sku,
                unit_price: oi.unitPrice,
                quantity: oi.quantity,
                total_price: oi.totalPrice,
                image_url: oi.imageUrl,
              }))
            );
          }

          // If COD, commit stock, insert UNPAID/PENDING COD payment record, and log redemption
          if (req.paymentMethod === 'COD') {
            await admin.from('payments').insert({
              order_id: dbOrderId,
              payment_method: 'COD',
              amount: pricing.total,
              currency: 'INR',
              status: 'PENDING',
            });
            await commitStock(req.items, dbOrderId);
            if (couponObj) {
              await recordCouponRedemption(
                couponObj.id,
                dbOrderId,
                pricing.discount,
                req.userId
              );
            }
          }
        }
      } catch {
        // Fallback store holds the order safely
      }
    } else {
      // If no admin client (offline mode), handle COD stock commit
      if (req.paymentMethod === 'COD') {
        await commitStock(req.items, orderId);
      }
    }

    // Send COD confirmation email & optionally book Shiprocket pickup automatically when activated
    if (req.paymentMethod === 'COD') {
      await sendOrderLifecycleEmail('COD_ORDER_CONFIRMED', newOrder);
      if (
        process.env.AUTO_BOOK_SHIPMENT === 'true' &&
        !isShiprocketBookingBlockedForTesting()
      ) {
        const { bookShipmentForOrder } = await import('@/lib/shiprocket/fulfillment');
        await bookShipmentForOrder(newOrder.id);
      }
    }

    return {
      success: true,
      orderId: newOrder.id,
      orderNumber,
      totalAmount: pricing.total,
      shippingFee: pricing.shippingFee,
      codCharge: pricing.codCharge,
      currency: 'INR',
      isCod: req.paymentMethod === 'COD',
      isRazorpay: req.paymentMethod === 'RAZORPAY',
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'An unexpected error occurred during order creation',
    };
  }
}

/**
 * Retrieves an order by orderNumber or ID (checks database first, then localOrdersStore)
 */
export async function getOrderByNumber(orderNumber: string): Promise<Order | null> {
  const admin = getAdminClient();

  if (admin) {
    try {
      const { data, error } = await admin
        .from('orders')
        .select('*, order_items(*), shipments(*, shipment_events(*))')
        .or(`order_number.eq.${orderNumber},id.eq.${orderNumber}`)
        .single();

      if (!error && data) {
        const shipmentData = data.shipments?.[0];
        return {
          id: data.id,
          orderNumber: data.order_number,
          userId: data.user_id,
          customerEmail: data.customer_email,
          customerPhone: data.customer_phone,
          status: data.status,
          paymentStatus: data.payment_status,
          fulfillmentStatus: data.fulfillment_status,
          currency: data.currency,
          subtotalAmount: Number(data.subtotal_amount),
          discountAmount: Number(data.discount_amount),
          taxAmount: Number(data.tax_amount),
          shippingFee: Number(data.shipping_fee),
          codCharge: data.cod_charge !== undefined && data.cod_charge !== null ? Number(data.cod_charge) : 0,
          totalAmount: Number(data.total_amount),
          paymentMethod: data.payment_method || 'RAZORPAY',
          razorpayOrderId: data.razorpay_order_id || null,
          shippingCourier: data.shipping_courier || null,
          shippingRateSource: data.shipping_rate_source || null,
          idempotencyKey: data.idempotency_key || null,
          shippingAddress: data.shipping_address_snapshot || data.shipping_address,
          billingAddress: data.billing_address_snapshot || data.billing_address,
          items: (data.order_items || []).map((it: any) => ({
            id: it.id,
            productId: it.product_id,
            variantId: it.variant_id,
            productName: it.product_name,
            variantName: it.variant_name,
            sku: it.sku,
            unitPrice: Number(it.unit_price),
            gstRate: it.gst_rate !== undefined && it.gst_rate !== null ? Number(it.gst_rate) : undefined,
            taxAmount: it.tax_amount !== undefined && it.tax_amount !== null ? Number(it.tax_amount) : undefined,
            quantity: it.quantity,
            totalPrice: Number(it.total_price),
            imageUrl: it.image_url,
          })),
          couponCode: data.coupon_code,
          notes: data.notes,
          shipment: shipmentData
            ? {
                courierName: shipmentData.courier_name,
                awbCode: shipmentData.awb_code,
                status: shipmentData.status,
                trackingUrl: shipmentData.tracking_url,
                estimatedDelivery: shipmentData.estimated_delivery,
              }
            : undefined,
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        };
      }
    } catch {
      // Fall through to local store
    }
  }

  return localOrdersStore.get(orderNumber) || null;
}
