'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useStore } from '@/context/store-context';
import { calculateCartPricing, COD_HANDLING_FEE } from '@/lib/pricing/engine';
import { formatPrice, generateOrderNumber } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { openRazorpayCheckout } from '@/lib/razorpay/checkout-modal';
import {
  ShieldCheck,
  Truck,
  CreditCard,
  Banknote,
  CheckCircle2,
  Lock,
  ArrowRight,
  ChevronRight,
  AlertCircle,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface CheckoutShippingQuote {
  success: boolean;
  serviceable: boolean;
  codAvailable: boolean;
  shippingFee: number;
  liveCourierRate: number;
  selectedCourierName?: string;
  estimatedDate?: string;
  estimatedDays?: string;
  isFreeShipping: boolean;
  codCharge: number;
  error?: string;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, pricing: baseCartPricing, storeSettings, appliedCoupon, clearCart } = useStore();

  const [formData, setFormData] = useState({
    email: '',
    mobile: '',
    fullName: '',
    houseNumber: '',
    street: '',
    area: '',
    landmark: '',
    city: '',
    state: 'Delhi',
    pincode: '',
    addressType: 'home',
    paymentMethod: 'RAZORPAY' as 'RAZORPAY' | 'COD',
    orderNotes: '',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [shippingQuote, setShippingQuote] = useState<CheckoutShippingQuote | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
  );
  const [orderSuccess, setOrderSuccess] = useState<{
    orderNumber: string;
    totalAmount: number;
    paymentMethod: string;
  } | null>(null);

  const pricing = useMemo(
    () =>
      calculateCartPricing(cart, appliedCoupon, {
        freeShippingThreshold: storeSettings.freeShippingThreshold,
        standardShippingFee: storeSettings.standardShippingFee,
        paymentMethod: formData.paymentMethod,
        liveShippingRate: shippingQuote?.success
          ? shippingQuote.isFreeShipping
            ? 0
            : shippingQuote.liveCourierRate
          : null,
      }),
    [cart, appliedCoupon, storeSettings, formData.paymentMethod, shippingQuote]
  );

  const fetchLiveShippingQuote = useCallback(
    async (pincode: string, method: 'RAZORPAY' | 'COD') => {
      if (!/^[1-9][0-9]{5}$/.test(pincode.trim()) || cart.length === 0) {
        setShippingQuote(null);
        return;
      }

      setQuoteLoading(true);
      try {
        const res = await fetch('/api/shipping/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pincode: pincode.trim(),
            paymentMethod: method,
            couponCode: appliedCoupon?.code || null,
            items: cart.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
            })),
          }),
        });

        const payload = await res.json();
        if (!res.ok || !payload?.success) {
          setShippingQuote({
            success: false,
            serviceable: Boolean(payload?.data?.serviceable),
            codAvailable: Boolean(payload?.data?.codAvailable),
            shippingFee: 0,
            liveCourierRate: 0,
            isFreeShipping: baseCartPricing.isFreeShipping,
            codCharge: method === 'COD' ? COD_HANDLING_FEE : 0,
            error:
              payload?.error ||
              'Unable to calculate live courier shipping rate. Please retry.',
          });
          return;
        }

        const q = payload.data;
        setShippingQuote({
          success: true,
          serviceable: true,
          codAvailable: q.codAvailable,
          shippingFee: q.shippingFee,
          liveCourierRate: q.liveCourierRate,
          selectedCourierName: q.selectedCourierName,
          estimatedDate: q.estimatedDate,
          estimatedDays: q.estimatedDays,
          isFreeShipping: q.isFreeShipping,
          codCharge: q.codCharge,
        });
      } catch {
        setShippingQuote({
          success: false,
          serviceable: false,
          codAvailable: false,
          shippingFee: 0,
          liveCourierRate: 0,
          isFreeShipping: baseCartPricing.isFreeShipping,
          codCharge: method === 'COD' ? COD_HANDLING_FEE : 0,
          error: 'Network error contacting Shiprocket rate service. Please retry.',
        });
      } finally {
        setQuoteLoading(false);
      }
    },
    [cart, appliedCoupon?.code, baseCartPricing.isFreeShipping]
  );

  useEffect(() => {
    if (/^[1-9][0-9]{5}$/.test(formData.pincode.trim()) && cart.length > 0) {
      void fetchLiveShippingQuote(formData.pincode, formData.paymentMethod);
    } else {
      setShippingQuote(null);
    }
  }, [formData.pincode, formData.paymentMethod, cart, appliedCoupon?.code, fetchLiveShippingQuote]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePincodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const clean = e.target.value.replace(/\D/g, '').slice(0, 6);
    setFormData((prev) => ({ ...prev, pincode: clean }));
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Basic Indian validation
    if (!formData.email || !formData.email.includes('@')) {
      setErrorMessage('Please enter a valid email address for order notifications.');
      return;
    }
    if (!formData.mobile || !/^[6-9]\d{9}$/.test(formData.mobile)) {
      setErrorMessage('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!formData.pincode || !/^[1-9][0-9]{5}$/.test(formData.pincode)) {
      setErrorMessage('Please enter a valid 6-digit postal PIN code.');
      return;
    }
    if (quoteLoading) {
      setErrorMessage('Please wait while we calculate live courier serviceability and shipping charges.');
      return;
    }
    if (!shippingQuote || !shippingQuote.success) {
      setErrorMessage(
        shippingQuote?.error ||
          'Delivery rate verification via Shiprocket is required before placing your order. Check your PIN code or click Retry.'
      );
      return;
    }

    setIsSubmitting(true);

    try {
      // Call server-authoritative order creation API
      const res = await fetch('/api/checkout/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey,
          items: cart.map((item) => ({
            productId: item.productId,
            variantId: item.variantId || null,
            variantName: item.variantName || null,
            selectedColor: item.selectedColor || null,
            selectedSize: item.selectedSize || null,
            quantity: item.quantity,
          })),
          shippingAddress: {
            id: 'addr_' + Date.now(),
            fullName: formData.fullName,
            mobile: formData.mobile,
            email: formData.email,
            houseNumber: formData.houseNumber,
            street: formData.street,
            area: formData.area,
            landmark: formData.landmark,
            city: formData.city,
            state: formData.state,
            pincode: formData.pincode,
            addressType: formData.addressType as any,
            isDefaultShipping: true,
            isDefaultBilling: true,
          },
          billingAddress: {
            id: 'addr_' + Date.now(),
            fullName: formData.fullName,
            mobile: formData.mobile,
            email: formData.email,
            houseNumber: formData.houseNumber,
            street: formData.street,
            area: formData.area,
            landmark: formData.landmark,
            city: formData.city,
            state: formData.state,
            pincode: formData.pincode,
            addressType: formData.addressType as any,
            isDefaultShipping: true,
            isDefaultBilling: true,
          },
          paymentMethod: formData.paymentMethod,
          couponCode: appliedCoupon?.code || null,
          customerEmail: formData.email,
          customerPhone: formData.mobile,
          notes: formData.orderNotes,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to place order. Please review your details.');
      }

      let confirmedOrderNumber = data.orderNumber || generateOrderNumber();

      if (data.isRazorpay) {
        // Step 1: Initialize Razorpay Gateway Order
        const rzpRes = await fetch('/api/payments/razorpay/order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: data.orderId,
            amount: data.totalAmount,
          }),
        });

        const rzpData = await rzpRes.json();
        if (!rzpRes.ok || !rzpData.success) {
          throw new Error(rzpData.error || 'Failed to initialize payment gateway.');
        }

        // Step 2: Open Razorpay modal with custom AESTHIQUE luxury theme
        const paymentResult = await openRazorpayCheckout({
          orderId: data.orderId,
          orderNumber: data.orderNumber,
          razorpayOrderId: rzpData.razorpayOrderId,
          amount: rzpData.amount,
          keyId: rzpData.keyId,
          customerName: formData.fullName,
          customerEmail: formData.email,
          customerPhone: formData.mobile,
        });

        confirmedOrderNumber = paymentResult.orderNumber;
      }

      const finalTotal = Number(data.totalAmount ?? pricing.total);

      // Store placed order in local customer history
      const placedOrder = {
        orderNumber: confirmedOrderNumber,
        items: cart,
        pricing: { ...pricing, total: finalTotal },
        shippingAddress: formData,
        paymentMethod: formData.paymentMethod,
        paymentStatus: formData.paymentMethod === 'RAZORPAY' ? 'PAID' : 'UNPAID',
        fulfillmentStatus: 'PROCESSING',
        createdAt: new Date().toISOString(),
      };

      try {
        const pastOrders = JSON.parse(localStorage.getItem('aesthique_orders') || '[]');
        pastOrders.unshift(placedOrder);
        localStorage.setItem('aesthique_orders', JSON.stringify(pastOrders));
      } catch (e) {
        console.error('Failed to save order to local storage', e);
      }

      setOrderSuccess({
        orderNumber: confirmedOrderNumber,
        totalAmount: finalTotal,
        paymentMethod: formData.paymentMethod,
      });

      setIdempotencyKey(`chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);
      clearCart();
    } catch (err: unknown) {
      setErrorMessage((err as Error).message || 'Unable to process order. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (orderSuccess) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 sm:py-24 text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shadow-sm">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <div className="space-y-2">
          <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold">
            Order Placement Successful
          </span>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#30251F]">
            Thank you for choosing AESTHIQUE.
          </h1>
          <p className="text-xs sm:text-sm text-[#30251F]/70 max-w-md mx-auto leading-relaxed">
            Order reference: <strong className="text-[#30251F] font-bold">{orderSuccess.orderNumber}</strong>.
            A confirmation invoice has been queued for {formData.email}.
          </p>
        </div>

        <div className="bg-white border border-[#E9DFD2] rounded-2xl p-6 sm:p-7 max-w-md mx-auto text-left space-y-3.5 text-xs shadow-sm">
          <div className="flex justify-between border-b border-[#E9DFD2] pb-2.5">
            <span className="text-[#30251F]/60">Total Amount Paid</span>
            <span className="font-bold text-[#30251F] text-sm">{formatPrice(orderSuccess.totalAmount)}</span>
          </div>
          <div className="flex justify-between border-b border-[#E9DFD2] pb-2.5">
            <span className="text-[#30251F]/60">Payment Method</span>
            <span className="font-semibold text-[#30251F]">{orderSuccess.paymentMethod}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#30251F]/60">Courier Fulfillment</span>
            <span className="font-semibold text-[#30251F]">Shiprocket Express Pan-India</span>
          </div>
        </div>

        <div className="pt-4 flex flex-col sm:flex-row justify-center gap-3">
          <Link href="/account/orders">
            <Button variant="primary" size="md" className="rounded-xl w-full sm:w-auto">
              View Order in Account
            </Button>
          </Link>
          <Link href="/shop">
            <Button variant="secondary" size="md" className="rounded-xl w-full sm:w-auto">
              Continue Shopping
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="font-editorial text-2xl font-bold text-[#30251F]">
          No items to checkout
        </h2>
        <p className="text-xs text-[#30251F]/70">
          Your shopping bag is currently empty. Please select essentials before proceeding to checkout.
        </p>
        <Link href="/shop">
          <Button variant="primary" size="md" className="rounded-xl">
            Explore Catalog
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 space-y-8">
      {/* Checkout Breadcrumb */}
      <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#30251F]/60 pb-4 border-b border-[#E9DFD2]">
        <Link href="/cart" className="hover:text-[#B97852] transition-colors">
          Bag ({cart.reduce((s, i) => s + i.quantity, 0)})
        </Link>
        <ChevronRight className="w-3 h-3 text-[#B97852]" />
        <span className="text-[#B97852] font-semibold">Secure Checkout</span>
      </div>

      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 pb-8 sm:pb-0">
        {/* Mobile Collapsible-Style Quick Bag Summary Strip */}
        <div className="lg:hidden bg-[#FAF7F2] border border-[#E9DFD2] rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] uppercase tracking-widest text-[#B97852] font-semibold block">
              Order Summary ({cart.reduce((s, i) => s + i.quantity, 0)} items)
            </span>
            <span className="text-xs text-[#30251F]/70">
              {pricing.shippingFee === 0
                ? 'Free shipping above ₹999'
                : shippingQuote?.success
                ? `Shipping ₹${pricing.shippingFee}`
                : 'Enter PIN for live rate'}
              {pricing.codCharge > 0 ? ` + ₹${pricing.codCharge} COD` : ''}
            </span>
          </div>
          <span className="font-editorial text-lg font-bold text-[#30251F]">
            {formatPrice(pricing.total)}
          </span>
        </div>

        {/* Left Form: Address & Payment (7 Cols) */}
        <div className="lg:col-span-7 space-y-5 sm:space-y-6">
          {/* Step 1: Contact Information */}
          <div className="bg-white border border-[#E9DFD2] rounded-2xl p-5 sm:p-7 space-y-4 shadow-sm">
            <h2 className="font-editorial text-lg font-bold text-[#30251F] flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[#1C1613] text-[#FAF7F2] text-xs flex items-center justify-center font-sans font-bold">
                1
              </span>
              <span>Contact Information</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[#30251F]/70 uppercase tracking-wider mb-1 font-semibold text-[11px]">
                  Email Address *
                </label>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  placeholder="patron@example.com"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="w-full min-h-[44px] bg-[#FAF7F2] border border-[#E9DFD2] rounded-lg p-2.5 text-base sm:text-xs text-[#30251F] focus:outline-none focus:border-[#C99A68]"
                />
              </div>

              <div>
                <label className="block text-[#30251F]/70 uppercase tracking-wider mb-1 font-semibold text-[11px]">
                  Mobile Number (India +91) *
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  name="mobile"
                  required
                  maxLength={10}
                  placeholder="9876543210"
                  value={formData.mobile}
                  onChange={handleInputChange}
                  className="w-full min-h-[44px] bg-[#FAF7F2] border border-[#E9DFD2] rounded-lg p-2.5 text-base sm:text-xs text-[#30251F] focus:outline-none focus:border-[#C99A68]"
                />
              </div>
            </div>
          </div>

          {/* Step 2: Shipping Address */}
          <div className="bg-white border border-[#E9DFD2] rounded-2xl p-5 sm:p-7 space-y-4 shadow-sm">
            <h2 className="font-editorial text-lg font-bold text-[#30251F] flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[#1C1613] text-[#FAF7F2] text-xs flex items-center justify-center font-sans font-bold">
                2
              </span>
              <span>Shipping Address</span>
            </h2>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-[#30251F]/70 uppercase tracking-wider mb-1 font-semibold text-[11px]">
                  Full Name *
                </label>
                <input
                  type="text"
                  name="fullName"
                  autoComplete="name"
                  required
                  placeholder="e.g. Ananya Sharma"
                  value={formData.fullName}
                  onChange={handleInputChange}
                  className="w-full min-h-[44px] bg-[#FAF7F2] border border-[#E9DFD2] rounded-lg p-2.5 text-base sm:text-xs text-[#30251F] focus:outline-none focus:border-[#C99A68]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#30251F]/70 uppercase tracking-wider mb-1 font-semibold text-[11px]">
                    Flat / House No. / Villa *
                  </label>
                  <input
                    type="text"
                    name="houseNumber"
                    autoComplete="address-line1"
                    required
                    placeholder="e.g. Apartment 402"
                    value={formData.houseNumber}
                    onChange={handleInputChange}
                    className="w-full min-h-[44px] bg-[#FAF7F2] border border-[#E9DFD2] rounded-lg p-2.5 text-base sm:text-xs text-[#30251F] focus:outline-none focus:border-[#C99A68]"
                  />
                </div>
                <div>
                  <label className="block text-[#30251F]/70 uppercase tracking-wider mb-1 font-semibold text-[11px]">
                    Street / Society Name *
                  </label>
                  <input
                    type="text"
                    name="street"
                    autoComplete="address-line2"
                    required
                    placeholder="e.g. Shanti Niketan Marg"
                    value={formData.street}
                    onChange={handleInputChange}
                    className="w-full min-h-[44px] bg-[#FAF7F2] border border-[#E9DFD2] rounded-lg p-2.5 text-base sm:text-xs text-[#30251F] focus:outline-none focus:border-[#C99A68]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#30251F]/70 uppercase tracking-wider mb-1 font-semibold text-[11px]">
                    Area / Locality
                  </label>
                  <input
                    type="text"
                    name="area"
                    placeholder="e.g. South Extension II"
                    value={formData.area}
                    onChange={handleInputChange}
                    className="w-full min-h-[44px] bg-[#FAF7F2] border border-[#E9DFD2] rounded-lg p-2.5 text-base sm:text-xs text-[#30251F] focus:outline-none focus:border-[#C99A68]"
                  />
                </div>
                <div>
                  <label className="block text-[#30251F]/70 uppercase tracking-wider mb-1 font-semibold text-[11px]">
                    Landmark
                  </label>
                  <input
                    type="text"
                    name="landmark"
                    placeholder="e.g. Near Community Center"
                    value={formData.landmark}
                    onChange={handleInputChange}
                    className="w-full min-h-[44px] bg-[#FAF7F2] border border-[#E9DFD2] rounded-lg p-2.5 text-base sm:text-xs text-[#30251F] focus:outline-none focus:border-[#C99A68]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[#30251F]/70 uppercase tracking-wider mb-1 font-semibold text-[11px]">
                    City *
                  </label>
                  <input
                    type="text"
                    name="city"
                    autoComplete="address-level2"
                    required
                    placeholder="New Delhi"
                    value={formData.city}
                    onChange={handleInputChange}
                    className="w-full min-h-[44px] bg-[#FAF7F2] border border-[#E9DFD2] rounded-lg p-2.5 text-base sm:text-xs text-[#30251F] focus:outline-none focus:border-[#C99A68]"
                  />
                </div>

                <div>
                  <label className="block text-[#30251F]/70 uppercase tracking-wider mb-1 font-semibold text-[11px]">
                    State *
                  </label>
                  <select
                    name="state"
                    value={formData.state}
                    onChange={handleInputChange}
                    className="w-full min-h-[44px] bg-[#FAF7F2] border border-[#E9DFD2] rounded-lg p-2.5 text-base sm:text-xs text-[#30251F] focus:outline-none focus:border-[#C99A68]"
                  >
                    <option value="Delhi">Delhi</option>
                    <option value="Maharashtra">Maharashtra</option>
                    <option value="Karnataka">Karnataka</option>
                    <option value="Tamil Nadu">Tamil Nadu</option>
                    <option value="Haryana">Haryana</option>
                    <option value="Uttar Pradesh">Uttar Pradesh</option>
                    <option value="Gujarat">Gujarat</option>
                    <option value="West Bengal">West Bengal</option>
                    <option value="Rajasthan">Rajasthan</option>
                    <option value="Telangana">Telangana</option>
                    <option value="Punjab">Punjab</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[#30251F]/70 uppercase tracking-wider mb-1 font-semibold text-[11px]">
                    Postal PIN Code *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    name="pincode"
                    required
                    maxLength={6}
                    placeholder="110021"
                    value={formData.pincode}
                    onChange={handlePincodeChange}
                    className="w-full min-h-[44px] bg-[#FAF7F2] border border-[#E9DFD2] rounded-lg p-2.5 text-base sm:text-xs text-[#30251F] tracking-widest focus:outline-none focus:border-[#C99A68]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Step 3: Payment Method Selection */}
          <div className="bg-white border border-[#E9DFD2] rounded-2xl p-5 sm:p-7 space-y-4 shadow-sm">
            <h2 className="font-editorial text-lg font-bold text-[#30251F] flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[#1C1613] text-[#FAF7F2] text-xs flex items-center justify-center font-sans font-bold">
                3
              </span>
              <span>Payment Option</span>
            </h2>

            <div className="space-y-3">
              {/* Razorpay Option */}
              <label
                className={cn(
                  'flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all',
                  formData.paymentMethod === 'RAZORPAY'
                    ? 'border-[#B97852] bg-[#C99A68]/10 shadow-sm'
                    : 'border-[#E9DFD2] hover:border-[#C99A68]'
                )}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="RAZORPAY"
                    checked={formData.paymentMethod === 'RAZORPAY'}
                    onChange={() => setFormData((p) => ({ ...p, paymentMethod: 'RAZORPAY' }))}
                    className="accent-[#B97852] w-4 h-4 cursor-pointer"
                  />
                  <div>
                    <span className="font-semibold text-xs text-[#30251F] block">
                      Razorpay Express (UPI, Cards, NetBanking)
                    </span>
                    <span className="text-[11px] text-[#30251F]/60 block">
                      Instant verification via Google Pay, PhonePe, Paytm, RuPay, Visa & NetBanking.
                    </span>
                  </div>
                </div>
                <CreditCard className="w-5 h-5 text-[#B97852]" />
              </label>

              {/* COD Option */}
              <label
                className={cn(
                  'flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all',
                  formData.paymentMethod === 'COD'
                    ? 'border-[#B97852] bg-[#C99A68]/10 shadow-sm'
                    : 'border-[#E9DFD2] hover:border-[#C99A68]'
                )}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="COD"
                    checked={formData.paymentMethod === 'COD'}
                    onChange={() => setFormData((p) => ({ ...p, paymentMethod: 'COD' }))}
                    className="accent-[#B97852] w-4 h-4 cursor-pointer"
                  />
                  <div>
                    <span className="font-semibold text-xs text-[#30251F] block">
                      Cash on Delivery (COD) — +₹{COD_HANDLING_FEE} COD Handling Fee
                    </span>
                    <span className="text-[11px] text-[#30251F]/60 block">
                      Pay cash or scan courier UPI QR upon delivery (additional ₹{COD_HANDLING_FEE} COD charge included in order total).
                    </span>
                  </div>
                </div>
                <Banknote className="w-5 h-5 text-[#B97852]" />
              </label>
            </div>
          </div>
        </div>

        {/* Right Sidebar: Order Summary & Placement (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E9DFD2] rounded-2xl p-6 sm:p-7 space-y-5 shadow-sm sticky top-24">
            <h2 className="font-editorial text-lg font-bold text-[#30251F] border-b border-[#E9DFD2] pb-3">
              Review Bag ({cart.reduce((s, i) => s + i.quantity, 0)} Items)
            </h2>

            {/* Item Mini Cards */}
            <div className="max-h-60 overflow-y-auto space-y-3 pr-1">
              {cart.map((item) => (
                <div key={item.id} className="flex gap-3 items-center text-xs">
                  <div className="relative w-12 h-12 bg-[#FAF7F2] rounded-lg flex-shrink-0 border border-[#E9DFD2] overflow-hidden">
                    <Image
                      src={item.imageUrl}
                      alt={item.productName}
                      fill
                      className="object-cover"
                      sizes="48px"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-editorial font-semibold text-[#30251F] truncate">
                      {item.productName}
                    </p>
                    {item.variantName && (
                      <div className="flex items-center gap-1.5 text-[11px] text-[#30251F]/80 font-medium mt-0.5">
                        {item.selectedColor?.hex && (
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-[#30251F]/25 flex-shrink-0"
                            style={{ backgroundColor: item.selectedColor.hex }}
                          />
                        )}
                        <span className="truncate">{item.variantName}</span>
                      </div>
                    )}
                    <p className="text-[11px] text-[#B97852]">
                      Qty: {item.quantity} × {formatPrice(item.unitPrice)} • GST {item.gstRate ?? 18}%
                    </p>
                  </div>
                  <span className="font-bold text-[#30251F] flex-shrink-0">
                    {formatPrice(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {/* Live Shiprocket Delivery Status */}
            {/^[1-9][0-9]{5}$/.test(formData.pincode) && (
              <div
                className={cn(
                  'p-3 rounded-xl border text-[11px] flex items-start justify-between gap-2',
                  quoteLoading
                    ? 'bg-[#FAF7F2] border-[#E9DFD2] text-[#30251F]/70'
                    : shippingQuote?.success
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                )}
              >
                <div className="space-y-0.5">
                  {quoteLoading ? (
                    <span>Checking live Shiprocket courier availability &amp; rates...</span>
                  ) : shippingQuote?.success ? (
                    shippingQuote.selectedCourierName ? (
                      <>
                        <span className="font-semibold block">
                          Courier: {shippingQuote.selectedCourierName}
                        </span>
                        <span className="block opacity-80">
                          Est. delivery by {shippingQuote.estimatedDate} ({shippingQuote.estimatedDays})
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-semibold block">Standard Pan-India Delivery</span>
                        <span className="block opacity-80">
                          {shippingQuote.isFreeShipping
                            ? 'Free delivery unlocked (order subtotal above ₹999)'
                            : 'Standard tracked delivery rate applied'}
                        </span>
                      </>
                    )
                  ) : (
                    <span>
                      {shippingQuote?.error || 'Shiprocket rate verification failed for this PIN code.'}
                    </span>
                  )}
                </div>
                {!quoteLoading && !shippingQuote?.success && (
                  <button
                    type="button"
                    onClick={() => void fetchLiveShippingQuote(formData.pincode, formData.paymentMethod)}
                    className="inline-flex items-center gap-1 font-bold underline shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            )}

            {/* Calculations */}
            <div className="space-y-2 text-xs text-[#30251F]/80 pt-4 border-t border-[#E9DFD2]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-semibold text-[#30251F]">{formatPrice(pricing.subtotal)}</span>
              </div>
              {pricing.discount > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <span>Coupon Discount ({appliedCoupon?.code})</span>
                  <span className="font-semibold">-{formatPrice(pricing.discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping Fee (Free above ₹{pricing.freeShippingThreshold})</span>
                <span className="font-semibold text-[#30251F]">
                  {pricing.shippingFee === 0 ? (
                    <span className="text-emerald-800 font-bold uppercase text-[10px]">Free</span>
                  ) : shippingQuote?.success ? (
                    formatPrice(pricing.shippingFee)
                  ) : (
                    <span className="text-[#30251F]/50 italic text-[11px]">
                      {quoteLoading ? 'Calculating...' : 'Pending PIN quote'}
                    </span>
                  )}
                </span>
              </div>
              {pricing.codCharge > 0 && (
                <div className="flex justify-between">
                  <span>COD Handling Charge</span>
                  <span className="font-semibold text-[#30251F]">+{formatPrice(pricing.codCharge)}</span>
                </div>
              )}
              <div className="flex justify-between pt-3 border-t border-[#E9DFD2] text-base font-bold text-[#30251F]">
                <span>Total Payable</span>
                <span className="text-lg text-[#B97852]">{formatPrice(pricing.total)}</span>
              </div>
              <p className="text-[10px] text-[#30251F]/60 text-right">
                Includes ₹{pricing.taxAmount.toFixed(2)} inclusive GST
                {pricing.itemTaxBreakdown && pricing.itemTaxBreakdown.length > 0
                  ? ` (${Array.from(new Set(pricing.itemTaxBreakdown.map((t) => `${t.gstRate}%`))).join(' / ')})`
                  : ''}.
              </p>
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isSubmitting}
              disabled={quoteLoading || (!shippingQuote?.success && /^[1-9][0-9]{5}$/.test(formData.pincode))}
              className="w-full flex items-center justify-center gap-2 rounded-xl"
            >
              <Lock className="w-4 h-4 text-[#C99A68]" />
              <span>
                {formData.paymentMethod === 'RAZORPAY'
                  ? `Pay ${formatPrice(pricing.total)} via Razorpay`
                  : `Confirm COD Order (${formatPrice(pricing.total)})`}
              </span>
            </Button>

            <div className="pt-2 text-center text-[10px] text-[#30251F]/60 space-y-1">
              <p className="flex items-center justify-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#C99A68]" />
                <span>Express courier booking via Shiprocket Logistics</span>
              </p>
              <p>By placing this order, you agree to our Terms & Return Policy.</p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
