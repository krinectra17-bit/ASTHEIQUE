import { NextRequest, NextResponse } from 'next/server';
import { createOrder, CreateOrderRequest } from '@/lib/checkout/service';

export async function POST(request: NextRequest) {
  try {
    const raw = await request.json();

    // Never accept client-injected rate functions or arbitrary payment status fields
    const body: CreateOrderRequest = {
      items: Array.isArray(raw?.items)
        ? raw.items.map((it: any) => ({
            productId: String(it?.productId || ''),
            variantId: it?.variantId ? String(it.variantId) : null,
            variantName: it?.variantName ? String(it.variantName) : null,
            selectedColor: it?.selectedColor
              ? {
                  name: String(it.selectedColor.name || ''),
                  hex: it.selectedColor.hex ? String(it.selectedColor.hex) : null,
                }
              : null,
            selectedSize: it?.selectedSize ? String(it.selectedSize) : null,
            quantity: Math.max(1, Number(it?.quantity) || 1),
          }))
        : [],
      shippingAddress: raw?.shippingAddress,
      billingAddress: raw?.billingAddress,
      paymentMethod: raw?.paymentMethod === 'COD' ? 'COD' : 'RAZORPAY',
      couponCode: raw?.couponCode ? String(raw.couponCode).trim() : null,
      customerEmail: String(raw?.customerEmail || '').trim(),
      customerPhone: String(raw?.customerPhone || '').trim(),
      userId: raw?.userId ? String(raw.userId) : null,
      notes: raw?.notes ? String(raw.notes).slice(0, 500) : undefined,
      idempotencyKey: raw?.idempotencyKey ? String(raw.idempotencyKey).slice(0, 128) : null,
    };

    const result = await createOrder(body);

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || 'Failed to place order',
        },
        { status: 400 }
      );
    }

    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Internal server error while processing checkout',
      },
      { status: 500 }
    );
  }
}
