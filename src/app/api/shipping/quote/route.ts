import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/client';
import { PRODUCTS } from '@/lib/data/mock-catalog';
import { validateCoupon } from '@/lib/coupons/service';
import { computeLiveCheckoutQuote } from '@/lib/checkout/quote';
import { DEFAULT_GST_RATE } from '@/lib/pricing/engine';
import { CartItem } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const pincode = String(body?.pincode || '').trim();
    const paymentMethod = body?.paymentMethod === 'COD' ? 'COD' : 'RAZORPAY';
    const items = Array.isArray(body?.items) ? body.items : [];
    const couponCode = body?.couponCode ? String(body.couponCode).trim() : null;

    if (!/^[1-9][0-9]{5}$/.test(pincode)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid 6-digit Indian PIN code.' },
        { status: 400 }
      );
    }

    if (items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Your cart is empty.' },
        { status: 400 }
      );
    }

    const db = getAdminClient() || createClient();
    const resolvedItems: CartItem[] = [];

    for (const rawItem of items) {
      const productId = String(rawItem?.productId || '');
      const quantity = Math.max(1, Number(rawItem?.quantity) || 1);

      let prod: any = null;
      try {
        const { data } = await db
          .from('products')
          .select('id, name, sku, regular_price, sale_price, specifications')
          .eq('id', productId)
          .maybeSingle();
        if (data) prod = data;
      } catch {}

      if (!prod) {
        prod = PRODUCTS.find((p) => p.id === productId);
      }

      if (!prod) {
        return NextResponse.json(
          { success: false, error: `Invalid product ID: ${productId}` },
          { status: 400 }
        );
      }

      const unitPrice = Number(prod.sale_price ?? prod.salePrice ?? prod.regular_price ?? prod.regularPrice);
      resolvedItems.push({
        id: productId,
        productId,
        productName: prod.name,
        sku: prod.sku,
        unitPrice,
        gstRate: DEFAULT_GST_RATE,
        quantity,
        imageUrl: '',
        maxStock: 99,
      });
    }

    let couponObj = null;
    if (couponCode) {
      const subtotalTemp = resolvedItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
      const val = await validateCoupon(couponCode, subtotalTemp);
      if (val.valid && val.coupon) {
        couponObj = val.coupon;
      }
    }

    const quote = await computeLiveCheckoutQuote({
      pincode,
      paymentMethod,
      cartItems: resolvedItems,
      coupon: couponObj,
    });

    if (!quote.success) {
      return NextResponse.json(
        {
          success: false,
          error: quote.error || 'Shipping quote failed',
          data: quote,
        },
        { status: quote.serviceable === false ? 422 : 503 }
      );
    }

    return NextResponse.json({
      success: true,
      data: quote,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Unable to compute live shipping quote.',
      },
      { status: 500 }
    );
  }
}
