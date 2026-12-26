'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useStore } from '@/context/store-context';
import {
  Search,
  User,
  Heart,
  ShoppingBag,
  Menu,
  X,
  ChevronRight,
  ChevronDown,
  Phone,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const Header: React.FC = () => {
  const pathname = usePathname();
  const { cart, wishlist, categories, storeSettings, setIsCartOpen, setIsSearchOpen } = useStore();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const wishlistCount = wishlist.length;
  const activeCategories = categories.filter((c) => c.isActive !== false);
  const topNavCategories = activeCategories.slice(0, 6);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#F5DCE3] shadow-[0_2px_14px_rgba(48,37,31,0.03)]">
        {/* Layer 1: Hamburger Left | Prominent Centered AESTHIQUE Logo + Tagline | Icons Right */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[76px] flex items-center justify-between gap-3">
          {/* Left: Hamburger Drawer Trigger + Search quick button on desktop */}
          <div className="flex items-center gap-2 min-w-[44px] sm:min-w-[140px]">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open category navigation menu"
              className="w-10 h-10 -ml-2 inline-flex items-center justify-center rounded-full text-[#30251F] hover:bg-[#FFF0F3] transition-colors active:scale-95"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link
              href="/shop"
              className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-[#30251F]/80 hover:text-[#A65E3E] px-2.5 py-1.5 rounded-full hover:bg-[#FFF5F7] transition-colors"
            >
              <span>Shop All</span>
            </Link>
          </div>

          {/* Center: Blended AESTHIQUE Emblem + Editorial Brand Title + New Tagline */}
          <Link
            href="/"
            className="flex flex-col items-center justify-center text-center group"
          >
            <div className="flex items-center gap-2">
              <div className="relative w-7 h-7 sm:w-8 sm:h-8 rounded-full overflow-hidden bg-[#FFF0F3] border border-[#F3D5DF] flex-shrink-0">
                <Image
                  src="/brand/aesthique-mark.png"
                  alt="AESTHIQUE Logo"
                  fill
                  className="object-contain p-0.5 mix-blend-multiply"
                  sizes="32px"
                />
              </div>
              <span className="font-editorial text-xl sm:text-[26px] font-bold tracking-[0.14em] text-[#30251F] group-hover:text-[#9C573A] transition-colors">
                {storeSettings.storeName || 'AESTHIQUE'}
              </span>
            </div>
            <span className="text-[8.5px] sm:text-[10px] tracking-[0.08em] sm:tracking-[0.14em] text-[#9C573A] font-medium -mt-0.5 whitespace-nowrap">
              {storeSettings.tagline || 'The cutest things, just a click away'}
            </span>
          </Link>

          {/* Right: Search, Account, Wishlist, Cart */}
          <div className="flex items-center justify-end gap-0.5 sm:gap-2 min-w-[44px] sm:min-w-[140px]">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Search products"
              className="w-9 h-9 sm:w-10 sm:h-10 inline-flex items-center justify-center rounded-full text-[#30251F] hover:bg-[#FFF0F3] hover:text-[#A65E3E] transition-colors"
            >
              <Search className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
            </button>

            <Link
              href="/account"
              aria-label="My Account"
              className="hidden sm:inline-flex w-10 h-10 items-center justify-center rounded-full text-[#30251F] hover:bg-[#FFF0F3] hover:text-[#A65E3E] transition-colors"
            >
              <User className="w-5 h-5" />
            </Link>

            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className="relative w-9 h-9 sm:w-10 sm:h-10 inline-flex items-center justify-center rounded-full text-[#30251F] hover:bg-[#FFF0F3] hover:text-[#E86487] transition-colors"
            >
              <Heart className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
              {wishlistCount > 0 && (
                <span className="absolute top-1 right-1 bg-[#E86487] text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="Open shopping bag"
              className="relative w-9 h-9 sm:w-10 sm:h-10 inline-flex items-center justify-center rounded-full text-[#30251F] hover:bg-[#FFF0F3] hover:text-[#A65E3E] transition-colors"
            >
              <ShoppingBag className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
              <span className="absolute top-1 right-1 bg-[#9C573A] text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Layer 2: Dynamic Category Navigation Bar */}
        <nav
          aria-label="Main Store Categories"
          className="hidden lg:block border-t border-[#FAF0F3] bg-[#FFFDFC]"
        >
          <div className="max-w-7xl mx-auto px-6 flex items-center justify-center gap-6 py-2.5 text-xs font-medium text-[#30251F]">
            <Link
              href="/"
              className={cn(
                'hover:text-[#A65E3E] transition-colors',
                pathname === '/' && 'text-[#A65E3E] font-bold'
              )}
            >
              Home
            </Link>
            <Link
              href="/shop"
              className={cn(
                'hover:text-[#A65E3E] transition-colors',
                pathname === '/shop' && 'text-[#A65E3E] font-bold'
              )}
            >
              Shop All
            </Link>

            {topNavCategories.map((cat) => (
              <Link
                key={cat.id}
                href={`/category/${cat.slug}`}
                className={cn(
                  'inline-flex items-center gap-1 hover:text-[#A65E3E] transition-colors',
                  pathname === `/category/${cat.slug}` && 'text-[#A65E3E] font-bold'
                )}
              >
                <span>{cat.name}</span>
                <ChevronDown className="w-3 h-3 opacity-50" />
              </Link>
            ))}

            <Link
              href="/shop?sort=newest"
              className="hover:text-[#A65E3E] transition-colors"
            >
              New Arrivals
            </Link>

            <Link
              href="/shop?sort=bestseller"
              className="bg-[#9C573A] hover:bg-[#30251F] text-white px-3.5 py-1 rounded-full text-[11px] font-semibold transition-colors shadow-xs"
            >
              Sale
            </Link>
          </div>
        </nav>
      </header>

      {/* Mobile & Quick Navigation Slide-Over Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm animate-fadeIn"
          />
          <aside className="relative w-[84vw] max-w-sm bg-[#FFF9F7] h-full shadow-2xl flex flex-col justify-between z-10 overflow-y-auto border-r border-[#F3DCE3]">
            <div>
              <div className="p-5 bg-white border-b border-[#F3DCE3] flex items-center justify-between">
                <div>
                  <span className="font-editorial text-lg font-bold tracking-widest text-[#30251F] block">
                    {storeSettings.storeName || 'AESTHIQUE'}
                  </span>
                  <span className="text-[10px] text-[#9C573A]">
                    {storeSettings.tagline || 'The cutest things, just a click away'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-9 h-9 rounded-full bg-[#FFF0F3] flex items-center justify-center text-[#30251F]"
                  aria-label="Close navigation menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-1.5 text-sm">
                <Link
                  href="/"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl font-semibold text-[#30251F] hover:bg-white"
                >
                  <span>Home</span>
                  <ChevronRight className="w-4 h-4 text-[#B97852]" />
                </Link>
                <Link
                  href="/shop"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl font-semibold text-[#30251F] hover:bg-white"
                >
                  <span>Shop All Finds</span>
                  <ChevronRight className="w-4 h-4 text-[#B97852]" />
                </Link>
                <Link
                  href="/shop?sort=newest"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl font-semibold text-[#30251F] hover:bg-white"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#E86487]" />
                    <span>New Arrivals</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#B97852]" />
                </Link>
                <Link
                  href="/shop?sort=bestseller"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl font-semibold bg-[#9C573A] text-white"
                >
                  <span>Sale & Bestsellers</span>
                  <ChevronRight className="w-4 h-4" />
                </Link>

                <div className="pt-4 pb-1 px-2 text-[10px] uppercase tracking-widest text-[#9C573A] font-bold">
                  Categories
                </div>
                {activeCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/category/${cat.slug}`}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium text-[#30251F]/85 hover:bg-white"
                  >
                    <span>{cat.name}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#30251F]/40" />
                  </Link>
                ))}
              </div>
            </div>

            <div className="p-4 border-t border-[#F3DCE3] bg-white space-y-2.5 text-xs">
              <div className="flex items-center gap-2 text-[#30251F]">
                <Phone className="w-3.5 h-3.5 text-[#9C573A]" />
                <span>Customer Care:</span>
                <a
                  href={`tel:${(storeSettings.supportPhone || '7852030852').replace(/\s+/g, '')}`}
                  className="font-bold text-[#9C573A] underline"
                >
                  {storeSettings.supportPhone || '7852030852'}
                </a>
              </div>
              <div className="flex gap-3 text-[11px] text-[#30251F]/70">
                <Link href="/account" onClick={() => setIsMobileMenuOpen(false)} className="hover:underline">
                  My Account
                </Link>
                <span>•</span>
                <Link href="/contact" onClick={() => setIsMobileMenuOpen(false)} className="hover:underline">
                  Contact
                </Link>
                <span>•</span>
                <Link href="/faq" onClick={() => setIsMobileMenuOpen(false)} className="hover:underline">
                  FAQ
                </Link>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
