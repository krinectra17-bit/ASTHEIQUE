'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useStore } from '@/context/store-context';
import { formatPrice } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Product } from '@/types';
import {
  X,
  Plus,
  Minus,
  ShoppingBag,
  ArrowRight,
  Truck,
  Tag,
  Trash2,
  Sparkles,
  Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    isCartOpen,
    setIsCartOpen,
    removeFromCart,
    updateQuantity,
    addToCart,
    pricing,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<{ success?: boolean; message?: string } | null>(null);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);

  useEffect(() => {
    document.body.style.overflow = isCartOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isCartOpen]);

  useEffect(() => {
    if (isCartOpen && catalogProducts.length === 0) {
      fetch('/api/products?limit=6')
        .then((r) => r.json())
        .then((d) => {
          if (d?.success && Array.isArray(d.data)) setCatalogProducts(d.data);
        })
        .catch(() => {});
    }
  }, [isCartOpen, catalogProducts.length]);

  if (!isCartOpen) return null;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = await applyCoupon(couponInput);
    setCouponFeedback(res);
    if (res.success) setCouponInput('');
  };

  const freeShippingProgress = Math.min(
    100,
    Math.round(((pricing.subtotal - pricing.discount) / (pricing.freeShippingThreshold || 999)) * 100)
  );

  // Recommendations: active catalog items not yet in cart
  const cartProductIds = new Set(cart.map((i) => i.productId));
  const suggestedProducts = catalogProducts.filter((p) => !cartProductIds.has(p.id)).slice(0, 2);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Dimmed Backdrop */}
      <div
        onClick={() => setIsCartOpen(false)}
        className="absolute inset-0 bg-black/55 backdrop-blur-sm transition-opacity duration-300 animate-fadeIn"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex sm:pl-10">
        <div className="w-screen max-w-md bg-[#FAF7F2] shadow-2xl flex flex-col justify-between border-l border-[#E9DFD2] sm:rounded-l-2xl animate-slideUp overflow-hidden">
          {/* Drawer Header */}
          <div className="px-4 py-3.5 sm:p-5 border-b border-[#E9DFD2] bg-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#B97852]" />
              <h2 className="font-editorial text-lg text-[#30251F] font-bold tracking-wide">
                Your Shopping Bag
              </h2>
              <span className="text-xs text-[#B97852] font-semibold ml-1">
                ({cart.reduce((s, i) => s + i.quantity, 0)})
              </span>
            </div>
            <button
              onClick={() => setIsCartOpen(false)}
              className="min-w-[40px] min-h-[40px] -mr-1.5 inline-flex items-center justify-center text-[#30251F]/70 hover:text-[#30251F] focus:outline-none transition-colors rounded-full hover:bg-[#FAF7F2] active:scale-95"
              aria-label="Close cart drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Free Shipping Progress Indicator */}
          <div className="bg-[#FAF7F2] px-5 py-3 border-b border-[#E9DFD2] text-xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="flex items-center gap-1.5 font-medium text-[#30251F]">
                <Truck className="w-3.5 h-3.5 text-[#C99A68]" />
                {pricing.isFreeShipping
                  ? '✨ Unlocked Complimentary Standard Shipping!'
                  : `Add ${formatPrice(pricing.amountNeededForFreeShipping)} more for FREE shipping`}
              </span>
              <span className="text-[10px] text-[#B97852] font-bold">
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

          {/* Cart Item List */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-4">
                <div className="w-16 h-16 rounded-full bg-[#E9DFD2]/60 flex items-center justify-center text-[#B97852]">
                  <ShoppingBag className="w-8 h-8 stroke-[1.5]" />
                </div>
                <div>
                  <h3 className="font-editorial text-lg text-[#30251F] font-semibold">
                    Your bag is empty
                  </h3>
                  <p className="text-xs text-[#30251F]/60 mt-1 max-w-xs">
                    Explore our curated everyday essentials and discover pieces crafted for mindful living.
                  </p>
                </div>
                <Link
                  href="/shop"
                  onClick={() => setIsCartOpen(false)}
                  className="mt-2 inline-flex items-center gap-2 bg-[#1C1613] text-[#FAF7F2] text-xs uppercase tracking-widest px-6 py-3 rounded-lg hover:bg-black transition-colors"
                >
                  <span>Explore Catalog</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {cart.map((item) => (
                    <div
                      key={item.id}
                      className="flex gap-3.5 p-3.5 bg-white border border-[#E9DFD2] rounded-xl shadow-sm relative group"
                    >
                      {/* Thumbnail */}
                      <div className="relative w-20 h-20 bg-[#FAF7F2] rounded-lg overflow-hidden flex-shrink-0 border border-[#E9DFD2]">
                        <Image
                          src={item.imageUrl}
                          alt={item.productName}
                          fill
                          className="object-cover"
                          sizes="80px"
                        />
                      </div>

                      {/* Details */}
                      <div className="flex-1 flex flex-col justify-between min-w-0">
                        <div>
                          <div className="flex justify-between items-start pr-6">
                            <h4 className="font-editorial text-sm font-semibold text-[#30251F] truncate">
                              {item.productName}
                            </h4>
                          </div>
                          {item.variantName && (
                            <p className="flex items-center gap-1.5 text-[11px] text-[#B97852] mt-0.5 font-medium">
                              {item.selectedColor?.hex && (
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-[#30251F]/25 flex-shrink-0"
                                  style={{ backgroundColor: item.selectedColor.hex }}
                                />
                              )}
                              <span>{item.variantName}</span>
                            </p>
                          )}
                          <p className="text-xs font-semibold text-[#30251F] mt-1">
                            {formatPrice(item.unitPrice)}
                          </p>
                        </div>

                        {/* Quantity controls */}
                        <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#E9DFD2]/60">
                          <div className="flex items-center border border-[#E9DFD2] rounded-lg bg-[#FAF7F2]">
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center hover:bg-white text-[#30251F] transition-colors active:scale-95"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-semibold text-[#30251F]">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              disabled={item.quantity >= item.maxStock}
                              className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center hover:bg-white text-[#30251F] disabled:opacity-30 transition-colors active:scale-95"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <span className="text-xs font-bold text-[#30251F]">
                            {formatPrice(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      </div>

                      {/* Delete Item */}
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="absolute top-2 right-2 min-w-[32px] min-h-[32px] inline-flex items-center justify-center text-[#30251F]/40 hover:text-rose-600 transition-colors rounded-full"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Frequently Added Together Cross-Sells */}
                {suggestedProducts.length > 0 && (
                  <div className="pt-4 border-t border-[#E9DFD2] space-y-2.5">
                    <span className="text-[10px] uppercase tracking-widest text-[#B97852] font-semibold block">
                      Frequently Added Essentials
                    </span>
                    <div className="space-y-2">
                      {suggestedProducts.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between p-2.5 bg-white border border-[#E9DFD2] rounded-lg"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="relative w-10 h-10 rounded bg-[#FAF7F2] overflow-hidden flex-shrink-0">
                              <Image src={p.primaryImage} alt={p.name} fill className="object-cover" sizes="40px" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#30251F] truncate leading-tight">
                                {p.name}
                              </p>
                              <p className="text-[11px] text-[#B97852]">
                                {formatPrice(p.salePrice ?? p.regularPrice)}
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() => addToCart(p, 1)}
                            className="text-[11px] font-semibold text-[#30251F] hover:text-white hover:bg-[#30251F] border border-[#E9DFD2] px-2.5 py-1 rounded transition-colors"
                          >
                            + Add
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Drawer Footer with Pricing & Checkout */}
          {cart.length > 0 && (
            <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] bg-white border-t border-[#E9DFD2] space-y-3.5">
              {/* Coupon Form */}
              <div>
                {appliedCoupon ? (
                  <div className="flex items-center justify-between bg-[#C99A68]/15 border border-[#C99A68]/40 px-3 py-2 rounded-lg text-xs">
                    <div className="flex items-center gap-2 text-[#30251F]">
                      <Tag className="w-3.5 h-3.5 text-[#B97852]" />
                      <span>
                        Applied: <strong>{appliedCoupon.code}</strong> (-{formatPrice(pricing.discount)})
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
                  <form onSubmit={handleApplyCoupon} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Promo code (e.g. WELCOME10)"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      className="flex-1 bg-[#FAF7F2] border border-[#E9DFD2] rounded-lg px-3 py-2 text-base sm:text-xs text-[#30251F] uppercase tracking-wider placeholder:normal-case placeholder:text-[#30251F]/40 focus:outline-none focus:border-[#C99A68]"
                    />
                    <Button type="submit" variant="secondary" size="sm" className="rounded-lg">
                      Apply
                    </Button>
                  </form>
                )}
                {couponFeedback && !appliedCoupon && (
                  <p className="text-[11px] text-rose-600 mt-1">{couponFeedback.message}</p>
                )}
              </div>

              {/* Price Breakdown */}
              <div className="space-y-1.5 text-xs text-[#30251F]/80 pt-2 border-t border-[#E9DFD2]/60">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-[#30251F]">{formatPrice(pricing.subtotal)}</span>
                </div>
                {pricing.discount > 0 && (
                  <div className="flex justify-between text-emerald-800">
                    <span>Discount</span>
                    <span className="font-semibold">-{formatPrice(pricing.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Shipping (Free above ₹{pricing.freeShippingThreshold})</span>
                  <span className="font-semibold text-[#30251F]">
                    {pricing.shippingFee === 0 ? (
                      <span className="text-emerald-800 uppercase text-[10px] font-bold">Free</span>
                    ) : (
                      formatPrice(pricing.shippingFee)
                    )}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#E9DFD2] text-sm font-bold text-[#30251F]">
                  <span>Estimated Total</span>
                  <span className="text-base text-[#B97852]">{formatPrice(pricing.total)}</span>
                </div>
                <p className="text-[10px] text-[#30251F]/60 text-right">
                  Includes ₹{pricing.taxAmount.toFixed(2)} inclusive GST
                </p>
              </div>

              {/* Action Buttons */}
              <div className="pt-1 space-y-2">
                <Link
                  href="/checkout"
                  onClick={() => setIsCartOpen(false)}
                  className="w-full flex items-center justify-center gap-2 bg-[#1C1613] hover:bg-black text-[#FAF7F2] text-xs uppercase tracking-widest font-semibold py-3.5 rounded-xl shadow-md hover:shadow-lg transition-all"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <div className="flex justify-between items-center text-[11px] text-[#30251F]/70 px-1 pt-1">
                  <Link
                    href="/cart"
                    onClick={() => setIsCartOpen(false)}
                    className="hover:text-[#B97852] underline"
                  >
                    View Full Bag Details
                  </Link>
                  <button
                    onClick={() => setIsCartOpen(false)}
                    className="hover:text-[#B97852] underline"
                  >
                    Continue Browsing
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
