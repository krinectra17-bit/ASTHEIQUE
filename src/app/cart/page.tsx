'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useStore } from '@/context/store-context';
import { formatPrice } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Product } from '@/types';
import { ProductCard } from '@/components/storefront/product-card';
import {
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  ArrowRight,
  Truck,
  Tag,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export default function CartPage() {
  const {
    cart,
    removeFromCart,
    updateQuantity,
    clearCart,
    pricing,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);

  useEffect(() => {
    fetch('/api/products?limit=8')
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && Array.isArray(d.data)) setCatalogProducts(d.data);
      })
      .catch(() => {});
  }, []);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = await applyCoupon(couponInput);
    if (!res.success) {
      setCouponError(res.message);
    } else {
      setCouponError(null);
      setCouponInput('');
    }
  };

  const freeShippingProgress = Math.min(
    100,
    Math.round(((pricing.subtotal - pricing.discount) / (pricing.freeShippingThreshold || 999)) * 100)
  );

  // Recommendations: active products not in cart
  const cartIds = new Set(cart.map((i) => i.productId));
  const recommendedItems = catalogProducts.filter((p) => !cartIds.has(p.id)).slice(0, 4);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-16 space-y-10">
      <div className="border-b border-[#E9DFD2] pb-6 space-y-1">
        <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold block">
          Review Your Selection
        </span>
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#30251F]">
          Your Shopping Bag
        </h1>
        <p className="text-xs text-[#30251F]/70">
          Review your selected items, apply privileges, and proceed to secure checkout.
        </p>
      </div>

      {cart.length === 0 ? (
        <div className="py-20 text-center bg-white border border-[#E9DFD2] rounded-2xl p-8 sm:p-12 space-y-5 max-w-xl mx-auto shadow-sm">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#FAF7F2] flex items-center justify-center text-[#B97852]">
            <ShoppingBag className="w-8 h-8 stroke-[1.5]" />
          </div>
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-bold text-[#30251F]">
              Your bag is currently empty
            </h2>
            <p className="text-xs text-[#30251F]/70 max-w-md mx-auto leading-relaxed">
              Explore our thoughtfully curated catalog to discover pieces tailored for mindful everyday living.
            </p>
          </div>
          <div className="pt-2">
            <Link href="/shop">
              <Button variant="primary" size="md" className="rounded-xl">
                <span>Explore Catalog</span>
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 sm:gap-10 items-start">
          {/* Left Column: Items List */}
          <div className="lg:col-span-2 space-y-4">
            {/* Free Shipping Alert & Progress */}
            <div className="bg-[#FAF7F2] border border-[#E9DFD2] rounded-xl p-4 space-y-2 shadow-sm text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#30251F] font-medium">
                  <Truck className="w-4 h-4 text-[#C99A68] flex-shrink-0" />
                  <span>
                    {pricing.isFreeShipping
                      ? '✨ You have unlocked complimentary Pan-India shipping!'
                      : `Add ${formatPrice(pricing.amountNeededForFreeShipping)} more to qualify for FREE standard shipping.`}
                  </span>
                </div>
                <span className="text-[11px] text-[#B97852] font-bold">
                  {freeShippingProgress}%
                </span>
              </div>
              <div className="w-full bg-[#E9DFD2] h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#C99A68] h-full transition-all duration-500 rounded-full"
                  style={{ width: `${freeShippingProgress}%` }}
                />
              </div>
            </div>

            {/* Item Rows */}
            <div className="bg-white border border-[#E9DFD2] rounded-2xl divide-y divide-[#E9DFD2] overflow-hidden shadow-sm">
              {cart.map((item) => (
                <div
                  key={item.id}
                  className="p-4 sm:p-6 flex flex-col sm:flex-row gap-5 items-start sm:items-center justify-between hover:bg-[#FAF7F2]/50 transition-colors"
                >
                  {/* Thumbnail & Meta */}
                  <div className="flex gap-4 items-center">
                    <div className="relative w-20 h-20 sm:w-24 sm:h-24 bg-[#FAF7F2] rounded-xl flex-shrink-0 overflow-hidden border border-[#E9DFD2]">
                      <Image
                        src={item.imageUrl}
                        alt={item.productName}
                        fill
                        className="object-cover"
                        sizes="96px"
                      />
                    </div>
                    <div>
                      <h3 className="font-editorial text-sm sm:text-base font-semibold text-[#30251F]">
                        {item.productName}
                      </h3>
                      {item.variantName && (
                        <p className="flex items-center gap-1.5 text-xs text-[#B97852] mt-0.5 font-medium">
                          {item.selectedColor?.hex && (
                            <span
                              className="w-3 h-3 rounded-full border border-[#30251F]/25 flex-shrink-0"
                              style={{ backgroundColor: item.selectedColor.hex }}
                            />
                          )}
                          <span>{item.variantName}</span>
                        </p>
                      )}
                      <p className="text-xs text-[#30251F]/60 mt-0.5">
                        SKU: {item.sku} • GST {item.gstRate ?? 18}%
                      </p>
                      <p className="text-xs font-semibold text-[#30251F] sm:hidden mt-2">
                        {formatPrice(item.unitPrice)}
                      </p>
                    </div>
                  </div>

                  {/* Quantity & Actions */}
                  <div className="flex items-center justify-between w-full sm:w-auto gap-6">
                    <span className="text-xs font-semibold text-[#30251F] hidden sm:inline">
                      {formatPrice(item.unitPrice)}
                    </span>

                    <div className="flex items-center border border-[#E9DFD2] rounded-lg bg-[#FAF7F2] overflow-hidden">
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[#30251F] hover:bg-white transition-colors active:scale-95"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-bold text-[#30251F]">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        disabled={item.quantity >= item.maxStock}
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[#30251F] hover:bg-white disabled:opacity-30 transition-colors active:scale-95"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="text-sm font-bold text-[#30251F] w-20 text-right">
                      {formatPrice(item.unitPrice * item.quantity)}
                    </span>

                    <button
                      onClick={() => removeFromCart(item.id)}
                      className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[#30251F]/40 hover:text-rose-600 transition-colors rounded-full"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Actions */}
            <div className="flex justify-between items-center pt-2">
              <Link
                href="/shop"
                className="text-xs uppercase tracking-wider text-[#B97852] hover:underline font-semibold"
              >
                ← Continue Shopping
              </Link>
              <button
                onClick={clearCart}
                className="text-xs uppercase tracking-wider text-rose-700 hover:underline font-semibold"
              >
                Clear Entire Bag
              </button>
            </div>
          </div>

          {/* Right Column: Order Summary Card */}
          <div className="bg-white border border-[#E9DFD2] rounded-2xl p-6 sm:p-7 space-y-6 shadow-sm sticky top-24">
            <h2 className="font-editorial text-lg font-bold text-[#30251F] border-b border-[#E9DFD2] pb-3">
              Order Summary
            </h2>

            {/* Promo Code Input */}
            <div>
              {appliedCoupon ? (
                <div className="flex items-center justify-between bg-[#C99A68]/15 border border-[#C99A68]/40 px-3 py-2.5 rounded-lg text-xs">
                  <div className="flex items-center gap-2 text-[#30251F]">
                    <Tag className="w-3.5 h-3.5 text-[#B97852]" />
                    <span>
                      Coupon: <strong>{appliedCoupon.code}</strong> (-{formatPrice(pricing.discount)})
                    </span>
                  </div>
                  <button
                    onClick={removeCoupon}
                    className="text-xs text-rose-700 hover:underline uppercase tracking-wider font-semibold"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyCoupon} className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Promo Code (e.g. WELCOME10)"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      className="flex-1 min-h-[42px] bg-[#FAF7F2] border border-[#E9DFD2] rounded-lg px-3 py-2 text-base sm:text-xs uppercase tracking-wider focus:outline-none focus:border-[#C99A68]"
                    />
                    <Button type="submit" variant="secondary" size="sm" className="rounded-lg">
                      Apply
                    </Button>
                  </div>
                  {couponError && (
                    <p className="text-[11px] text-rose-600">{couponError}</p>
                  )}
                </form>
              )}
            </div>

            {/* Pricing details */}
            <div className="space-y-3 text-xs text-[#30251F]/80 pt-2 border-t border-[#E9DFD2]/60">
              <div className="flex justify-between">
                <span>Subtotal ({cart.reduce((s, i) => s + i.quantity, 0)} items)</span>
                <span className="font-semibold text-[#30251F]">{formatPrice(pricing.subtotal)}</span>
              </div>
              {pricing.discount > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <span>Discount Privilege</span>
                  <span className="font-semibold">-{formatPrice(pricing.discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping Fee (Free above ₹{pricing.freeShippingThreshold})</span>
                <span className="font-semibold text-[#30251F]">
                  {pricing.shippingFee === 0 ? (
                    <span className="text-emerald-800 font-bold uppercase text-[10px]">Free</span>
                  ) : (
                    formatPrice(pricing.shippingFee)
                  )}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E9DFD2] text-base font-bold text-[#30251F]">
                <span>Total Amount</span>
                <span className="text-lg text-[#B97852]">{formatPrice(pricing.total)}</span>
              </div>
              <p className="text-[10px] text-[#30251F]/60 text-right">
                Includes ₹{pricing.taxAmount.toFixed(2)} inclusive GST
                {pricing.itemTaxBreakdown && pricing.itemTaxBreakdown.length > 0
                  ? ` (${Array.from(new Set(pricing.itemTaxBreakdown.map((t) => `${t.gstRate}%`))).join(' / ')})`
                  : ''}
              </p>
            </div>

            {/* Checkout Link */}
            <Link href="/checkout" className="block">
              <Button variant="primary" size="lg" className="w-full flex items-center justify-center gap-2 rounded-xl">
                <span>Proceed to Secure Checkout</span>
                <ArrowRight className="w-4 h-4 text-[#C99A68]" />
              </Button>
            </Link>

            <div className="text-center text-[10px] text-[#30251F]/60 flex items-center justify-center gap-1.5 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C99A68]" />
              <span>Encrypted 256-bit SSL Checkout • Razorpay Verified</span>
            </div>
          </div>
        </div>
      )}

      {/* Suggested Pairings */}
      {recommendedItems.length > 0 && (
        <div className="space-y-6 pt-12 border-t border-[#E9DFD2]">
          <div>
            <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold block">
              Curated Harmonies
            </span>
            <h2 className="font-editorial text-2xl font-bold text-[#30251F]">
              You May Also Love
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {recommendedItems.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
