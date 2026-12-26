'use client';

import React, { useState } from 'react';
import { AdminStoreSettings, updateAdminSettings } from '../actions';
import {
  ShieldCheck,
  Truck,
  CreditCard,
  Database,
  Sparkles,
  Check,
  AlertCircle,
  Save,
  X,
} from 'lucide-react';

interface SettingsClientProps {
  initialSettings: AdminStoreSettings;
  envStatus: {
    supabaseConnected: boolean;
    serviceRoleConfigured: boolean;
    razorpayConfigured: boolean;
    shiprocketConfigured: boolean;
  };
}

export function SettingsClient({ initialSettings, envStatus }: SettingsClientProps) {
  const [storeInfo, setStoreInfo] = useState(initialSettings.storeInfo);
  const [shipping, setShipping] = useState(initialSettings.shippingThresholds);
  const [isSavingInfo, setIsSavingInfo] = useState(false);
  const [isSavingShipping, setIsSavingShipping] = useState(false);
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const handleSaveStoreInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    if (!storeInfo.storeName.trim() || !storeInfo.tagline.trim() || !storeInfo.supportPhone.trim()) {
      setBanner({ tone: 'error', text: 'Store name, tagline, and customer care phone are required.' });
      return;
    }

    setIsSavingInfo(true);
    try {
      const res = await updateAdminSettings('store_info', {
        store_name: storeInfo.storeName.trim(),
        tagline: storeInfo.tagline.trim(),
        support_phone: storeInfo.supportPhone.trim(),
        support_email: storeInfo.supportEmail.trim(),
        studio_address: storeInfo.studioAddress.trim(),
        instagram_url: storeInfo.instagramUrl.trim(),
        instagram_handle: storeInfo.instagramHandle.trim(),
        currency: storeInfo.currency || 'INR',
        currency_symbol: storeInfo.currencySymbol || '₹',
      });
      if (!res.success) {
        setBanner({ tone: 'error', text: res.error || 'Failed to update store information.' });
      } else {
        setBanner({ tone: 'success', text: 'Store identity & customer care contact saved to database.' });
      }
    } catch {
      setBanner({ tone: 'error', text: 'Network error while saving store settings.' });
    } finally {
      setIsSavingInfo(false);
    }
  };

  const handleSaveShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const threshold = Number(shipping.freeShippingThreshold);
    const fee = Number(shipping.standardShippingFee);

    if (Number.isNaN(threshold) || threshold < 0 || Number.isNaN(fee) || fee < 0) {
      setBanner({ tone: 'error', text: 'Threshold and shipping fee must be valid positive numbers.' });
      return;
    }

    setIsSavingShipping(true);
    try {
      const res = await updateAdminSettings('shipping_thresholds', {
        free_shipping_threshold: threshold,
        standard_shipping_fee: fee,
      });
      if (!res.success) {
        setBanner({ tone: 'error', text: res.error || 'Failed to update shipping thresholds.' });
      } else {
        setBanner({
          tone: 'success',
          text: `Shipping policy updated (Free above ₹${threshold}; flat ₹${fee} below).`,
        });
      }
    } catch {
      setBanner({ tone: 'error', text: 'Network error while saving shipping settings.' });
    } finally {
      setIsSavingShipping(false);
    }
  };

  return (
    <div className="space-y-6">
      {banner && (
        <div
          className={`p-3.5 border text-xs flex items-center justify-between gap-2 rounded-sm ${
            banner.tone === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.tone === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            ) : (
              <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button type="button" onClick={() => setBanner(null)} className="p-1">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Brand Identity & Customer Care Form */}
      <form
        onSubmit={handleSaveStoreInfo}
        className="bg-white border border-aesthique-beige p-6 shadow-sm space-y-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-aesthique-beige">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-aesthique-gold" />
            <h3 className="font-editorial text-base font-bold text-aesthique-espresso">
              Brand Identity & Customer Care Contact
            </h3>
          </div>
          <button
            type="submit"
            disabled={isSavingInfo}
            className="inline-flex items-center gap-1.5 bg-aesthique-espresso text-aesthique-ivory px-4 py-2 text-[11px] uppercase tracking-wider font-semibold hover:bg-black disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5 text-aesthique-gold" />
            <span>{isSavingInfo ? 'Saving...' : 'Save Identity'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1">
            <label className="text-aesthique-espresso/70 uppercase text-[10px] font-semibold block">
              Brand Name *
            </label>
            <input
              type="text"
              required
              value={storeInfo.storeName}
              onChange={(e) => setStoreInfo({ ...storeInfo, storeName: e.target.value })}
              className="w-full bg-aesthique-ivory/50 border border-aesthique-beige p-2.5 text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
            />
          </div>

          <div className="space-y-1">
            <label className="text-aesthique-espresso/70 uppercase text-[10px] font-semibold block">
              Customer Care Number *
            </label>
            <input
              type="tel"
              required
              value={storeInfo.supportPhone}
              onChange={(e) => setStoreInfo({ ...storeInfo, supportPhone: e.target.value })}
              className="w-full bg-aesthique-ivory/50 border border-aesthique-beige p-2.5 text-xs font-mono text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
            />
          </div>

          <div className="space-y-1 sm:col-span-2">
            <label className="text-aesthique-espresso/70 uppercase text-[10px] font-semibold block">
              Brand Tagline *
            </label>
            <input
              type="text"
              required
              value={storeInfo.tagline}
              onChange={(e) => setStoreInfo({ ...storeInfo, tagline: e.target.value })}
              className="w-full bg-aesthique-ivory/50 border border-aesthique-beige p-2.5 text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
            />
          </div>

          <div className="space-y-1">
            <label className="text-aesthique-espresso/70 uppercase text-[10px] font-semibold block">
              Support Email (Optional)
            </label>
            <input
              type="email"
              placeholder="Leave blank if unconfigured"
              value={storeInfo.supportEmail}
              onChange={(e) => setStoreInfo({ ...storeInfo, supportEmail: e.target.value })}
              className="w-full bg-aesthique-ivory/50 border border-aesthique-beige p-2.5 text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
            />
          </div>

          <div className="space-y-1">
            <label className="text-aesthique-espresso/70 uppercase text-[10px] font-semibold block">
              Instagram Profile URL (Optional)
            </label>
            <input
              type="url"
              placeholder="https://instagram.com/..."
              value={storeInfo.instagramUrl}
              onChange={(e) => setStoreInfo({ ...storeInfo, instagramUrl: e.target.value })}
              className="w-full bg-aesthique-ivory/50 border border-aesthique-beige p-2.5 text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
            />
          </div>
        </div>
      </form>

      {/* Shipping & Tax Configuration Form */}
      <form
        onSubmit={handleSaveShipping}
        className="bg-white border border-aesthique-beige p-6 shadow-sm space-y-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-aesthique-beige">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-aesthique-copper" />
            <h3 className="font-editorial text-base font-bold text-aesthique-espresso">
              Shipping Offer & Product-Wise GST Model
            </h3>
          </div>
          <button
            type="submit"
            disabled={isSavingShipping}
            className="inline-flex items-center gap-1.5 bg-aesthique-espresso text-aesthique-ivory px-4 py-2 text-[11px] uppercase tracking-wider font-semibold hover:bg-black disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5 text-aesthique-gold" />
            <span>{isSavingShipping ? 'Saving...' : 'Save Shipping'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="bg-aesthique-ivory p-3.5 border border-aesthique-beige space-y-1.5">
            <label className="text-aesthique-espresso/70 uppercase text-[10px] font-semibold block">
              Free Delivery Threshold (₹)
            </label>
            <input
              type="number"
              min={0}
              required
              value={shipping.freeShippingThreshold}
              onChange={(e) =>
                setShipping({ ...shipping, freeShippingThreshold: Number(e.target.value) })
              }
              className="w-full bg-white border border-aesthique-beige p-2 font-mono font-bold text-sm text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
            />
            <span className="text-[10px] text-emerald-800 block">
              Free when subtotal crosses ₹{shipping.freeShippingThreshold}
            </span>
          </div>

          <div className="bg-aesthique-ivory p-3.5 border border-aesthique-beige space-y-1.5">
            <label className="text-aesthique-espresso/70 uppercase text-[10px] font-semibold block">
              Standard Shipping Fee (₹)
            </label>
            <input
              type="number"
              min={0}
              required
              value={shipping.standardShippingFee}
              onChange={(e) =>
                setShipping({ ...shipping, standardShippingFee: Number(e.target.value) })
              }
              className="w-full bg-white border border-aesthique-beige p-2 font-mono font-bold text-sm text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
            />
            <span className="text-[10px] text-aesthique-espresso/60 block">
              Charged below threshold
            </span>
          </div>

          <div className="bg-aesthique-ivory p-3.5 border border-aesthique-beige space-y-1.5">
            <span className="text-aesthique-espresso/70 uppercase text-[10px] font-semibold block">
              GST Tax Architecture
            </span>
            <span className="font-mono font-bold text-sm text-aesthique-espresso block pt-1">
              Product-Wise (0%–28%)
            </span>
            <span className="text-[10px] text-aesthique-copper font-medium block">
              All retail prices are GST-inclusive; rate edited per product in Products Admin.
            </span>
          </div>
        </div>
      </form>

      {/* Honest Server Infrastructure Check */}
      <div className="bg-white border border-aesthique-beige p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-aesthique-beige">
          <ShieldCheck className="w-4 h-4 text-aesthique-copper" />
          <h3 className="font-editorial text-base font-bold text-aesthique-espresso">
            Live Environment Status
          </h3>
        </div>

        <div className="divide-y divide-aesthique-beige/50 text-xs">
          <div className="py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Database className="w-4 h-4 text-aesthique-copper" />
              <div>
                <span className="font-semibold block text-aesthique-espresso">
                  Supabase Database & Admin Writes
                </span>
                <span className="text-[11px] text-aesthique-espresso/60">
                  24 Relational Tables • RLS Enabled • Storage Bucket: product-images
                </span>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                envStatus.serviceRoleConfigured
                  ? 'text-emerald-800 bg-emerald-100'
                  : 'text-amber-800 bg-amber-100'
              }`}
            >
              {envStatus.serviceRoleConfigured ? 'Live & Writable' : 'Awaiting SUPABASE_SERVICE_ROLE_KEY'}
            </span>
          </div>

          <div className="py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CreditCard className="w-4 h-4 text-aesthique-copper" />
              <div>
                <span className="font-semibold block text-aesthique-espresso">
                  Razorpay Payment Gateway
                </span>
                <span className="text-[11px] text-aesthique-espresso/60">
                  HMAC-SHA256 Server Signature Verification & Webhook Auditing
                </span>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                envStatus.razorpayConfigured
                  ? 'text-emerald-800 bg-emerald-100'
                  : 'text-amber-800 bg-amber-100'
              }`}
            >
              {envStatus.razorpayConfigured ? 'Configured' : 'Awaiting Merchant Keys'}
            </span>
          </div>

          <div className="py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Truck className="w-4 h-4 text-aesthique-copper" />
              <div>
                <span className="font-semibold block text-aesthique-espresso">
                  Shiprocket Courier & Logistics
                </span>
                <span className="text-[11px] text-aesthique-espresso/60">
                  Pincode Serviceability & Shipment Tracking
                </span>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                envStatus.shiprocketConfigured
                  ? 'text-emerald-800 bg-emerald-100'
                  : 'text-amber-800 bg-amber-100'
              }`}
            >
              {envStatus.shiprocketConfigured ? 'Configured' : 'Awaiting Shiprocket Auth'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
