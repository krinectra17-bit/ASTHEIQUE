'use client';

import React, { useState } from 'react';
import { Coupon } from '@/types';
import { createAdminCoupon, toggleCouponActive } from '../actions';
import { formatPrice } from '@/lib/utils';
import { Plus, Ticket, AlertCircle, CheckCircle2, X } from 'lucide-react';

interface CouponsClientProps {
  initialCoupons: Coupon[];
}

export function CouponsClient({ initialCoupons }: CouponsClientProps) {
  const [coupons, setCoupons] = useState<Coupon[]>(initialCoupons);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    discountType: 'percentage' as 'percentage' | 'fixed',
    discountValue: 10,
    minOrderValue: 999,
    maxDiscountAmount: 500,
    usageLimit: 500,
  });

  const handleToggleActive = async (couponId: string, currentStatus: boolean) => {
    const nextStatus = !currentStatus;
    const res = await toggleCouponActive(couponId, nextStatus);
    if (!res.success) {
      setBanner({ tone: 'error', text: res.error || 'Failed to toggle coupon.' });
      return;
    }
    setCoupons((prev) =>
      prev.map((c) => (c.id === couponId ? { ...c, isActive: nextStatus } : c))
    );
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCoupon.code.trim()) return;
    setIsSaving(true);
    setBanner(null);

    try {
      const res = await createAdminCoupon({
        code: newCoupon.code,
        discountType: newCoupon.discountType,
        discountValue: Number(newCoupon.discountValue),
        minOrderValue: Number(newCoupon.minOrderValue),
        maxDiscountAmount: newCoupon.maxDiscountAmount ? Number(newCoupon.maxDiscountAmount) : null,
        usageLimit: newCoupon.usageLimit ? Number(newCoupon.usageLimit) : null,
      });

      if (!res.success || !res.coupon) {
        setBanner({ tone: 'error', text: res.error || 'Failed to save coupon.' });
        return;
      }

      setCoupons((prev) => [res.coupon!, ...prev]);
      setBanner({ tone: 'success', text: `Coupon "${res.coupon.code}" created and active.` });
      setIsModalOpen(false);
      setNewCoupon({
        code: '',
        discountType: 'percentage',
        discountValue: 10,
        minOrderValue: 999,
        maxDiscountAmount: 500,
        usageLimit: 500,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {banner && (
        <div
          className={`p-3.5 border text-xs flex items-center justify-between gap-2 ${
            banner.tone === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.tone === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{banner.text}</span>
          </div>
          <button type="button" onClick={() => setBanner(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex items-center justify-between bg-white p-4 border border-aesthique-beige shadow-sm">
        <div className="text-xs text-aesthique-espresso/70">
          Database coupons: <strong className="text-aesthique-espresso">{coupons.length}</strong>
        </div>
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-1.5 bg-aesthique-espresso text-aesthique-ivory text-xs uppercase tracking-wider font-semibold px-4 py-2 hover:bg-black transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Promo Code</span>
        </button>
      </div>

      <div className="bg-white border border-aesthique-beige shadow-sm overflow-hidden">
        {coupons.length === 0 ? (
          <div className="p-12 text-center text-xs text-aesthique-espresso/60 space-y-1">
            <Ticket className="w-7 h-7 mx-auto text-aesthique-copper/50 mb-1" />
            <p className="font-semibold text-aesthique-espresso">No promotional coupons yet</p>
            <p className="text-[11px]">Click &ldquo;New Promo Code&rdquo; to create your first offer.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-aesthique-ivory/60 text-aesthique-espresso/70 uppercase tracking-wider text-[10px] font-semibold border-b border-aesthique-beige">
                <tr>
                  <th className="py-3 px-6">Promo Code</th>
                  <th className="py-3 px-6">Type</th>
                  <th className="py-3 px-6">Discount</th>
                  <th className="py-3 px-6">Min Order</th>
                  <th className="py-3 px-6">Max Cap</th>
                  <th className="py-3 px-6">Redemptions</th>
                  <th className="py-3 px-6">Status</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aesthique-beige/50">
                {coupons.map((c) => (
                  <tr key={c.id} className="hover:bg-aesthique-ivory/30 transition-colors">
                    <td className="py-4 px-6 font-mono font-bold text-sm text-aesthique-copper">{c.code}</td>
                    <td className="py-4 px-6 uppercase font-medium text-aesthique-espresso/70">{c.discountType}</td>
                    <td className="py-4 px-6 font-bold text-aesthique-espresso">
                      {c.discountType === 'percentage' ? `${c.discountValue}% OFF` : formatPrice(c.discountValue)}
                    </td>
                    <td className="py-4 px-6 font-mono text-aesthique-espresso/80">{formatPrice(c.minOrderValue)}</td>
                    <td className="py-4 px-6 font-mono text-aesthique-espresso/60">
                      {c.maxDiscountAmount ? formatPrice(c.maxDiscountAmount) : 'No Limit'}
                    </td>
                    <td className="py-4 px-6 font-mono">
                      <span className="font-bold text-aesthique-espresso">{c.timesUsed}</span>
                      {c.usageLimit && <span className="text-aesthique-espresso/50"> / {c.usageLimit}</span>}
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          c.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {c.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(c.id, c.isActive)}
                        className="text-xs uppercase tracking-wider font-semibold text-aesthique-copper hover:underline"
                      >
                        {c.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-aesthique-beige max-w-md w-full p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-aesthique-beige pb-3">
              <h3 className="font-editorial text-lg font-bold text-aesthique-espresso">Create Coupon</h3>
              <button type="button" onClick={() => setIsModalOpen(false)}>
                <X className="w-4 h-4 text-aesthique-espresso/60" />
              </button>
            </div>
            <form onSubmit={handleCreateCoupon} className="space-y-3">
              <div>
                <label className="uppercase font-semibold block mb-1">Coupon Code *</label>
                <input
                  type="text"
                  required
                  placeholder="WELCOME10"
                  value={newCoupon.code}
                  onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })}
                  className="w-full p-2 bg-aesthique-ivory/50 border border-aesthique-beige font-mono uppercase"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="uppercase font-semibold block mb-1">Type</label>
                  <select
                    value={newCoupon.discountType}
                    onChange={(e) =>
                      setNewCoupon({ ...newCoupon, discountType: e.target.value as 'percentage' | 'fixed' })
                    }
                    className="w-full p-2 bg-aesthique-ivory/50 border border-aesthique-beige"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="uppercase font-semibold block mb-1">Value *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={newCoupon.discountValue}
                    onChange={(e) => setNewCoupon({ ...newCoupon, discountValue: Number(e.target.value) })}
                    className="w-full p-2 bg-aesthique-ivory/50 border border-aesthique-beige font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="uppercase font-semibold block mb-1">Min Order (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={newCoupon.minOrderValue}
                    onChange={(e) => setNewCoupon({ ...newCoupon, minOrderValue: Number(e.target.value) })}
                    className="w-full p-2 bg-aesthique-ivory/50 border border-aesthique-beige font-mono"
                  />
                </div>
                <div>
                  <label className="uppercase font-semibold block mb-1">Usage Limit</label>
                  <input
                    type="number"
                    min={1}
                    value={newCoupon.usageLimit}
                    onChange={(e) => setNewCoupon({ ...newCoupon, usageLimit: Number(e.target.value) })}
                    className="w-full p-2 bg-aesthique-ivory/50 border border-aesthique-beige font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-aesthique-beige">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-3 py-2">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="bg-aesthique-espresso text-white px-5 py-2 uppercase tracking-wider font-semibold hover:bg-black"
                >
                  {isSaving ? 'Saving...' : 'Save Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
