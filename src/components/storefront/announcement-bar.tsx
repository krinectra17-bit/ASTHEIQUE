'use client';

import React from 'react';
import { Truck, Tag, Sparkles } from 'lucide-react';
import { useStore } from '@/context/store-context';

/**
 * Top pastel-warm announcement strip showing real free shipping threshold & offers.
 */
export const AnnouncementBar: React.FC = () => {
  const { storeSettings } = useStore();
  const threshold = storeSettings?.freeShippingThreshold ?? 999;

  return (
    <aside
      aria-label="Promotional Announcements"
      className="bg-[#9C573A] text-[#FFF9F7] text-[10px] sm:text-xs py-2 px-3 sm:px-6 relative z-40"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-center md:justify-between gap-4 text-center">
        <span className="inline-flex items-center gap-1.5 font-medium tracking-wide">
          <Truck className="w-3.5 h-3.5 text-[#FCD9D0] shrink-0" />
          <span>Free Delivery on Orders Above ₹{threshold.toLocaleString('en-IN')}</span>
        </span>

        <span className="hidden md:inline-flex items-center gap-1.5 font-medium tracking-wide border-x border-white/20 px-6">
          <Tag className="w-3.5 h-3.5 text-[#FCD9D0] shrink-0" />
          <span>
            Use Code <strong className="text-white">WELCOME10</strong> for 10% OFF Your First Order
          </span>
        </span>

        <span className="hidden lg:inline-flex items-center gap-1.5 font-medium tracking-wide">
          <Sparkles className="w-3.5 h-3.5 text-[#FCD9D0] shrink-0" />
          <span>{storeSettings?.tagline || 'The cutest things, just a click away'} ♡</span>
        </span>
      </div>
    </aside>
  );
};
