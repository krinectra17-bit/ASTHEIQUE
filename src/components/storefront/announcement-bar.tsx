'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Sparkles, ChevronLeft, ChevronRight, X, Truck, Tag, ShieldCheck } from 'lucide-react';

const MESSAGES = [
  {
    icon: Truck,
    text: 'Complimentary shipping across India on orders over ₹1,999',
    shortText: 'Free India shipping over ₹1,999',
    link: '/shop',
    linkText: 'Shop All',
  },
  {
    icon: Tag,
    text: 'Welcome to AESTHIQUE — Use code WELCOME10 for 10% off',
    shortText: 'Use code WELCOME10 for 10% off',
    link: '/shop',
    linkText: 'Apply Code',
  },
  {
    icon: ShieldCheck,
    text: 'Handcrafted stoneware, French linens & heirloom brass accents',
    shortText: 'Handcrafted stoneware, linens & brass',
    link: '/about',
    linkText: 'Our Craft',
  },
];

export const AnnouncementBar: React.FC = () => {
  const [isVisible, setIsVisible] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % MESSAGES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  if (!isVisible) return null;

  const current = MESSAGES[currentIndex];
  const Icon = current.icon;

  return (
    <aside aria-label="Store Announcements" className="bg-[#1C1613] text-[#FAF7F2] text-[10px] sm:text-xs tracking-wider uppercase py-1.5 sm:py-2 px-3 sm:px-6 relative z-40 border-b border-[#C99A68]/20 transition-all duration-300">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        {/* Navigation arrows for desktop */}
        <button
          onClick={() => setCurrentIndex((prev) => (prev - 1 + MESSAGES.length) % MESSAGES.length)}
          className="hidden sm:inline-flex p-1 text-[#FAF7F2]/40 hover:text-[#C99A68] transition-colors focus:outline-none"
          aria-label="Previous announcement"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        {/* Center message with icon & clean single-line fit on mobile */}
        <div className="flex-1 min-w-0 flex items-center justify-center gap-1.5 sm:gap-2 text-center animate-fadeIn transition-all">
          <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#C99A68] flex-shrink-0" />
          <span className="font-normal text-[#FAF7F2]/90 truncate sm:hidden">
            {current.shortText}
          </span>
          <span className="hidden sm:inline font-normal text-[#FAF7F2]/90">
            {current.text}
          </span>
          <Link
            href={current.link}
            className="text-[#C99A68] hover:text-white font-medium underline underline-offset-4 ml-1 hidden sm:inline whitespace-nowrap transition-colors"
          >
            {current.linkText} →
          </Link>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={() => setCurrentIndex((prev) => (prev + 1) % MESSAGES.length)}
            className="hidden sm:inline-flex p-1 text-[#FAF7F2]/40 hover:text-[#C99A68] transition-colors focus:outline-none"
            aria-label="Next announcement"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsVisible(false)}
            className="p-1 text-[#FAF7F2]/40 hover:text-[#FAF7F2] transition-colors focus:outline-none"
            aria-label="Dismiss announcement bar"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
};
