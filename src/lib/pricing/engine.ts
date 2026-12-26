import { CartItem, Coupon, PricingBreakdown } from '@/types';

export const SHIPPING_FREE_THRESHOLD = 999;
export const STANDARD_SHIPPING_FEE = 150;
export const DEFAULT_GST_RATE = 18; // Fallback percentage when product doesn't specify one

export interface ShippingConfig {
  freeShippingThreshold?: number;
  standardShippingFee?: number;
}

/**
 * Computes consistent GST-inclusive retail tax breakdown per item using each product's
 * individual GST rate, proportionally allocating any cart-wide coupon discount.
 */
export function calculateItemInclusiveTax(
  netAmount: number,
  gstRatePercent: number
): number {
  const safeRate = Math.max(0, Math.min(28, Number.isFinite(gstRatePercent) ? gstRatePercent : DEFAULT_GST_RATE));
  if (safeRate <= 0 || netAmount <= 0) return 0;
  const taxableAmount = netAmount / (1 + safeRate / 100);
  return Math.round((netAmount - taxableAmount) * 100) / 100;
}

export function calculateCartPricing(
  items: CartItem[],
  coupon?: Coupon | null,
  shippingConfig?: ShippingConfig
): PricingBreakdown {
  const freeShippingThreshold =
    shippingConfig?.freeShippingThreshold !== undefined && shippingConfig.freeShippingThreshold >= 0
      ? Number(shippingConfig.freeShippingThreshold)
      : SHIPPING_FREE_THRESHOLD;

  const standardShippingFee =
    shippingConfig?.standardShippingFee !== undefined && shippingConfig.standardShippingFee >= 0
      ? Number(shippingConfig.standardShippingFee)
      : STANDARD_SHIPPING_FEE;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  let discount = 0;
  let couponError: string | undefined;

  if (coupon && coupon.isActive) {
    const now = new Date();
    const startsAt = new Date(coupon.startsAt);
    const expiresAt = coupon.expiresAt ? new Date(coupon.expiresAt) : null;

    if (now < startsAt) {
      couponError = 'Coupon is not yet active';
    } else if (expiresAt && now > expiresAt) {
      couponError = 'Coupon has expired';
    } else if (coupon.usageLimit && coupon.timesUsed >= coupon.usageLimit) {
      couponError = 'Coupon usage limit has been reached';
    } else if (subtotal < coupon.minOrderValue) {
      couponError = `Minimum order value of ₹${coupon.minOrderValue} required for this coupon`;
    } else {
      if (coupon.discountType === 'percentage') {
        const rawDiscount = (subtotal * coupon.discountValue) / 100;
        discount = coupon.maxDiscountAmount
          ? Math.min(rawDiscount, coupon.maxDiscountAmount)
          : rawDiscount;
      } else if (coupon.discountType === 'fixed') {
        discount = Math.min(coupon.discountValue, subtotal);
      }
    }
  }

  const roundedDiscount = Math.round(discount);
  const discountedSubtotal = Math.max(0, subtotal - roundedDiscount);

  // Free delivery applies when eligible merchandise subtotal is strictly above threshold (default > ₹999)
  const isFreeShipping = items.length === 0 || discountedSubtotal > freeShippingThreshold;
  const shippingFee = items.length === 0 ? 0 : isFreeShipping ? 0 : standardShippingFee;
  const amountNeededForFreeShipping = isFreeShipping
    ? 0
    : Math.max(0, freeShippingThreshold + 1 - discountedSubtotal);

  // Compute product-wise inclusive GST across cart items proportionally after discount
  const discountRatio = subtotal > 0 ? discountedSubtotal / subtotal : 1;
  const itemTaxBreakdown = items.map((item) => {
    const lineTotal = item.unitPrice * item.quantity;
    const netShare = lineTotal * discountRatio;
    const gstRate =
      item.gstRate !== undefined && item.gstRate !== null
        ? Number(item.gstRate)
        : DEFAULT_GST_RATE;
    const taxAmount = calculateItemInclusiveTax(netShare, gstRate);

    return {
      productId: item.productId,
      productName: item.productName,
      gstRate,
      taxAmount,
      lineTotal,
    };
  });

  const taxAmount =
    Math.round(itemTaxBreakdown.reduce((sum, item) => sum + item.taxAmount, 0) * 100) / 100;

  const total = Math.round(discountedSubtotal + shippingFee);

  return {
    subtotal,
    discount: roundedDiscount,
    shippingFee,
    freeShippingThreshold,
    taxAmount,
    total,
    isFreeShipping,
    amountNeededForFreeShipping,
    itemTaxBreakdown,
    couponError,
  };
}
