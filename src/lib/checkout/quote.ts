import { getAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/client';
import { PRODUCTS } from '@/lib/data/mock-catalog';
import { calculateCartPricing, COD_HANDLING_FEE } from '@/lib/pricing/engine';
import { getStorePublicSettings } from '@/lib/data/catalog-service';
import {
  checkLiveCourierServiceability,
  isShiprocketConfigured,
  ServiceabilityResult,
} from '@/lib/shiprocket/client';
import { CartItem } from '@/types';

export interface ShippingQuoteResult {
  success: boolean;
  serviceable: boolean;
  codAvailable: boolean;
  pincode: string;
  shippingFee: number;
  shippingRateSource: 'free_threshold' | 'live_shiprocket' | 'estimated';
  codCharge: number;
  isFreeShipping: boolean;
  liveCourierRate: number;
  selectedCourierId?: number;
  selectedCourierName?: string;
  estimatedDays?: string;
  estimatedDate?: string;
  totalWeightKg: number;
  dimensionsCm: { length: number; breadth: number; height: number };
  subtotal: number;
  totalPayable: number;
  error?: string;
}

export async function resolveProductPackagingMetrics(
  items: Array<{ productId: string; quantity: number; unitPrice?: number; name?: string }>
): Promise<{
  totalWeightKg: number;
  dimensionsCm: { length: number; breadth: number; height: number };
}> {
  const admin = getAdminClient();
  const db = admin || createClient();
  let totalGrams = 0;
  let maxLength = 15;
  let maxBreadth = 12;
  let totalHeight = 0;

  for (const item of items) {
    let weightGrams = 500;
    let dims = { length: 15, breadth: 12, height: 10 };

    try {
      const { data } = await db
        .from('products')
        .select('weight_in_grams, dimensions_cm')
        .eq('id', item.productId)
        .maybeSingle();

      if (data) {
        if (data.weight_in_grams) weightGrams = Number(data.weight_in_grams);
        if (data.dimensions_cm) dims = data.dimensions_cm;
      } else {
        const mock = PRODUCTS.find((p) => p.id === item.productId);
        if (mock) {
          weightGrams = mock.weightInGrams || 500;
          dims = mock.dimensionsCm || dims;
        }
      }
    } catch {
      const mock = PRODUCTS.find((p) => p.id === item.productId);
      if (mock) {
        weightGrams = mock.weightInGrams || 500;
        dims = mock.dimensionsCm || dims;
      }
    }

    const qty = Math.max(1, Number(item.quantity) || 1);
    totalGrams += weightGrams * qty;
    maxLength = Math.max(maxLength, Number(dims.length) || 15);
    maxBreadth = Math.max(maxBreadth, Number(dims.breadth) || 12);
    totalHeight += Math.max(4, Number(dims.height) || 8) * Math.min(qty, 4);
  }

  return {
    totalWeightKg: Math.max(0.5, Math.round((totalGrams / 1000) * 100) / 100),
    dimensionsCm: {
      length: maxLength,
      breadth: maxBreadth,
      height: Math.min(60, Math.max(8, totalHeight)),
    },
  };
}

/**
 * Computes an authoritative live shipping & COD quote from Shiprocket API + pricing rules:
 * - Eligible subtotal > ₹999: customer shippingFee = ₹0
 * - Eligible subtotal <= ₹999: customer shippingFee = live Shiprocket rate
 * - COD: +₹50 COD handling fee (only when COD courier is serviceable)
 */
export async function computeLiveCheckoutQuote(params: {
  pincode: string;
  paymentMethod: 'RAZORPAY' | 'COD';
  cartItems: CartItem[];
  coupon?: any;
  rateLookupFn?: (args: {
    deliveryPincode: string;
    weightInKg: number;
    isCod: boolean;
    lengthCm?: number;
    breadthCm?: number;
    heightCm?: number;
  }) => Promise<ServiceabilityResult>;
}): Promise<ShippingQuoteResult> {
  const cleanPin = params.pincode.trim();
  const isCod = params.paymentMethod === 'COD';
  const packaging = await resolveProductPackagingMetrics(params.cartItems);
  const storeSettings = await getStorePublicSettings();

  // First check threshold eligibility on merchandise subtotal
  const basePricing = calculateCartPricing(params.cartItems, params.coupon, {
    freeShippingThreshold: storeSettings.freeShippingThreshold,
    standardShippingFee: storeSettings.standardShippingFee,
    paymentMethod: params.paymentMethod,
  });

  // When Shiprocket integration is not yet configured (planned separately), keep existing
  // storefront checkout & Razorpay/COD flow working using authoritative store settings
  // without inventing fake Shiprocket courier names or fake AWB data.
  if (!params.rateLookupFn && !isShiprocketConfigured()) {
    return {
      success: true,
      serviceable: true,
      codAvailable: true,
      pincode: cleanPin,
      shippingFee: basePricing.shippingFee,
      shippingRateSource: basePricing.isFreeShipping ? 'free_threshold' : 'estimated',
      codCharge: basePricing.codCharge,
      isFreeShipping: basePricing.isFreeShipping,
      liveCourierRate: basePricing.shippingFee,
      totalWeightKg: packaging.totalWeightKg,
      dimensionsCm: packaging.dimensionsCm,
      subtotal: basePricing.subtotal,
      totalPayable: basePricing.total,
    };
  }

  const lookup = params.rateLookupFn || checkLiveCourierServiceability;

  let serviceability: ServiceabilityResult;
  try {
    serviceability = await lookup({
      deliveryPincode: cleanPin,
      weightInKg: packaging.totalWeightKg,
      isCod,
      lengthCm: packaging.dimensionsCm.length,
      breadthCm: packaging.dimensionsCm.breadth,
      heightCm: packaging.dimensionsCm.height,
    });
  } catch (err: any) {
    return {
      success: false,
      serviceable: false,
      codAvailable: false,
      pincode: cleanPin,
      shippingFee: 0,
      shippingRateSource: basePricing.isFreeShipping ? 'free_threshold' : 'live_shiprocket',
      codCharge: isCod ? COD_HANDLING_FEE : 0,
      isFreeShipping: basePricing.isFreeShipping,
      liveCourierRate: 0,
      totalWeightKg: packaging.totalWeightKg,
      dimensionsCm: packaging.dimensionsCm,
      subtotal: basePricing.subtotal,
      totalPayable: 0,
      error:
        err?.message ||
        'Unable to connect to Shiprocket to verify delivery and rates. Please retry.',
    };
  }

  if (!serviceability.serviceable || (isCod && !serviceability.codAvailable)) {
    return {
      success: false,
      serviceable: serviceability.serviceable,
      codAvailable: serviceability.codAvailable,
      pincode: cleanPin,
      shippingFee: 0,
      shippingRateSource: basePricing.isFreeShipping ? 'free_threshold' : 'live_shiprocket',
      codCharge: isCod ? COD_HANDLING_FEE : 0,
      isFreeShipping: basePricing.isFreeShipping,
      liveCourierRate: serviceability.shippingRate || 0,
      totalWeightKg: packaging.totalWeightKg,
      dimensionsCm: packaging.dimensionsCm,
      subtotal: basePricing.subtotal,
      totalPayable: 0,
      error:
        serviceability.error ||
        (isCod
          ? `Cash on Delivery is not available for PIN code ${cleanPin}.`
          : `Delivery is currently not available for PIN code ${cleanPin}.`),
    };
  }

  const finalPricing = calculateCartPricing(params.cartItems, params.coupon, {
    freeShippingThreshold: storeSettings.freeShippingThreshold,
    standardShippingFee: storeSettings.standardShippingFee,
    paymentMethod: params.paymentMethod,
    liveShippingRate: basePricing.isFreeShipping ? 0 : serviceability.shippingRate,
  });

  return {
    success: true,
    serviceable: true,
    codAvailable: serviceability.codAvailable,
    pincode: cleanPin,
    shippingFee: finalPricing.shippingFee,
    shippingRateSource: basePricing.isFreeShipping ? 'free_threshold' : 'live_shiprocket',
    codCharge: finalPricing.codCharge,
    isFreeShipping: finalPricing.isFreeShipping,
    liveCourierRate: serviceability.shippingRate,
    selectedCourierId: serviceability.selectedCourierId,
    selectedCourierName: serviceability.selectedCourierName,
    estimatedDays: serviceability.estimatedDays,
    estimatedDate: serviceability.estimatedDate,
    totalWeightKg: packaging.totalWeightKg,
    dimensionsCm: packaging.dimensionsCm,
    subtotal: finalPricing.subtotal,
    totalPayable: finalPricing.total,
  };
}
