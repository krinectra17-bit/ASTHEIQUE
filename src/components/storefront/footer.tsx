'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Phone, Truck, ShieldCheck, Instagram } from 'lucide-react';
import { useStore } from '@/context/store-context';

export const Footer: React.FC = () => {
  const { categories, storeSettings } = useStore();
  const displayCategories = categories.filter((c) => c.isActive !== false).slice(0, 6);
  const supportPhone = storeSettings.supportPhone || '7852030852';

  return (
    <footer className="bg-[#FAF0F2] text-[#30251F] border-t border-[#F2D5DB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="relative w-9 h-9 rounded-full overflow-hidden bg-white border border-[#F2D5DB]">
                <Image
                  src="/brand/aesthique-mark.png"
                  alt="AESTHIQUE Mark"
                  fill
                  className="object-contain p-1 mix-blend-multiply"
                  sizes="36px"
                />
              </div>
              <div>
                <span className="font-editorial text-xl font-bold tracking-[0.14em] text-[#30251F] block">
                  {storeSettings.storeName || 'AESTHIQUE'}
                </span>
                <span className="text-[11px] text-[#9C573A] font-medium block">
                  {storeSettings.tagline || 'The cutest things, just a click away'}
                </span>
              </div>
            </Link>

            <p className="text-xs text-[#30251F]/75 leading-relaxed max-w-sm">
              Your cheerful destination for adorable plushies, pastel drinkware, kawaii stationery, trendy bags, and heartfelt gifts across India.
            </p>

            {/* Clickable Customer Care Phone */}
            <div className="inline-flex items-center gap-2.5 bg-white border border-[#F2D5DB] rounded-2xl px-4 py-2.5 text-xs shadow-xs">
              <div className="w-8 h-8 rounded-full bg-[#FFF0F3] flex items-center justify-center text-[#9C573A]">
                <Phone className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[#30251F]/60 block">
                  Customer Care
                </span>
                <a
                  href={`tel:${supportPhone.replace(/\s+/g, '')}`}
                  className="text-sm font-bold text-[#9C573A] hover:text-[#30251F] transition-colors"
                >
                  {supportPhone}
                </a>
              </div>
            </div>

            {storeSettings.instagramUrl && (
              <div className="pt-1">
                <a
                  href={storeSettings.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9C573A] hover:text-[#30251F]"
                >
                  <Instagram className="w-4 h-4" />
                  <span>{storeSettings.instagramHandle || 'Follow on Instagram'}</span>
                </a>
              </div>
            )}
          </div>

          {/* Categories Column (Dynamic) */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="font-editorial text-sm font-bold text-[#30251F]">
              Shop by Category
            </h4>
            <ul className="space-y-2 text-xs text-[#30251F]/75">
              <li>
                <Link href="/shop" className="hover:text-[#9C573A] transition-colors">
                  All Collections
                </Link>
              </li>
              {displayCategories.map((cat) => (
                <li key={cat.id}>
                  <Link
                    href={`/category/${cat.slug}`}
                    className="hover:text-[#9C573A] transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Support Column */}
          <div className="lg:col-span-2 space-y-3">
            <h4 className="font-editorial text-sm font-bold text-[#30251F]">
              Customer Care
            </h4>
            <ul className="space-y-2 text-xs text-[#30251F]/75">
              <li>
                <Link href="/contact" className="hover:text-[#9C573A] transition-colors">
                  Contact Support
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-[#9C573A] transition-colors">
                  Help &amp; FAQ
                </Link>
              </li>
              <li>
                <Link href="/account" className="hover:text-[#9C573A] transition-colors">
                  Track Your Order
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#9C573A] transition-colors">
                  Our Brand Story
                </Link>
              </li>
            </ul>
          </div>

          {/* Policies & Highlights Column */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="font-editorial text-sm font-bold text-[#30251F]">
              Store Policies
            </h4>
            <ul className="space-y-2 text-xs text-[#30251F]/75">
              <li>
                <Link href="/policies/shipping" className="hover:text-[#9C573A] transition-colors">
                  Shipping &amp; Free Delivery Info
                </Link>
              </li>
              <li>
                <Link href="/policies/privacy" className="hover:text-[#9C573A] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/policies/terms" className="hover:text-[#9C573A] transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
            </ul>

            <div className="pt-2 space-y-1.5 text-[11px] text-[#30251F]/70">
              <div className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#9C573A]" />
                <span>Free delivery on orders above ₹{storeSettings.freeShippingThreshold || 999}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#9C573A]" />
                <span>100% Secure Razorpay &amp; COD Checkout</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#F0CCD5] flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#30251F]/65">
          <p>
            © {new Date().getFullYear()} {storeSettings.storeName || 'AESTHIQUE'}. All rights reserved.
          </p>
          <p>{storeSettings.tagline || 'The cutest things, just a click away'}</p>
        </div>
      </div>
    </footer>
  );
};
