'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Tag, Truck, Gift } from 'lucide-react';

const PROMO_MESSAGES = [
  {
    icon: Tag,
    text: 'Use code WELCOME10 and enjoy an INSTANT 10% OFF on your first gift order!',
    shortText: 'Use code WELCOME10 for 10% OFF!',
    href: '/shop',
  },
  {
    icon: Truck,
    text: 'Complimentary tracked Pan-India shipping on all orders above ₹1,999',
    shortText: 'Free India shipping above ₹1,999',
    href: '/shop',
  },
  {
    icon: Gift,
    text: 'Signature satin ribbon gift wrapping included on festive & gift orders',
    shortText: 'Complimentary luxury gift wrapping ✨',
    href: '/category/gifts-and-collections',
  },
];

/**
 * Satin Champagne-Gold promo ticker strip positioned directly underneath
 * the minimalist boutique header, mirroring the two-band framing layout.
 */
export const PromoRibbon: React.FC = () => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % PROMO_MESSAGES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const current = PROMO_MESSAGES[index];
  const Icon = current.icon;

  return (
    <div
      role="region"
      aria-label="Promotional Offers"
      className="bg-gradient-to-r from-[#C99A68] via-[#D4A97A] to-[#C99A68] text-[#1C1613] py-1.5 sm:py-2 px-3 sm:px-6 border-b border-[#B97852]/40 relative z-30"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIndex((prev) => (prev - 1 + PROMO_MESSAGES.length) % PROMO_MESSAGES.length)}
          className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded-full text-[#1C1613]/70 hover:text-[#1C1613] hover:bg-black/5 transition-colors focus:outline-none"
          aria-label="Previous offer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <Link
          href={current.href}
          className="flex-1 min-w-0 flex items-center justify-center gap-1.5 sm:gap-2 text-center text-[11px] sm:text-xs font-medium tracking-wide hover:underline underline-offset-4"
        >
          <Icon className="w-3.5 h-3.5 text-[#30251F] flex-shrink-0" />
          <span className="truncate sm:hidden">{current.shortText}</span>
          <span className="hidden sm:inline truncate">{current.text}</span>
        </Link>

        <button
          type="button"
          onClick={() => setIndex((prev) => (prev + 1) % PROMO_MESSAGES.length)}
          className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded-full text-[#1C1613]/70 hover:text-[#1C1613] hover:bg-black/5 transition-colors focus:outline-none"
          aria-label="Next offer"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
