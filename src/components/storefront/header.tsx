'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useStore } from '@/context/store-context';
import { CATEGORIES, PRODUCTS } from '@/lib/data/mock-catalog';
import {
  Search,
  Heart,
  ShoppingBag,
  User,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  ArrowRight,
  Compass,
  Package,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { BrandMark } from '@/components/ui/brand-mark';

export const Header: React.FC = () => {
  const pathname = usePathname();
  const { cart, wishlist, setIsCartOpen, setIsSearchOpen } = useStore();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMegaMenuOpen, setIsMegaMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const megaMenuTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const wishlistCount = wishlist.length;

  // Header background transition on scroll
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 25);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close menus on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsMegaMenuOpen(false);
  }, [pathname]);

  // Prevent background page scroll while mobile drawer is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  const handleMouseEnterMega = () => {
    if (megaMenuTimeoutRef.current) clearTimeout(megaMenuTimeoutRef.current);
    setIsMegaMenuOpen(true);
  };

  const handleMouseLeaveMega = () => {
    megaMenuTimeoutRef.current = setTimeout(() => {
      setIsMegaMenuOpen(false);
    }, 200);
  };

  // Spotlights for the mega menu
  const spotlightProduct = PRODUCTS[0]; // Solace Vase
  const secondarySpotlight = PRODUCTS[1]; // Brass Dripper

  return (
    <header
      className={cn(
        'sticky top-0 z-40 transition-all duration-300 w-full',
        isScrolled
          ? 'bg-[#FAF7F2]/95 backdrop-blur-md shadow-sm border-b border-[#E9DFD2] py-2 sm:py-2.5'
          : 'bg-[#FAF7F2] border-b border-[#E9DFD2]/60 py-3 sm:py-3.5'
      )}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="grid grid-cols-3 lg:grid-cols-12 items-center gap-2 sm:gap-4">
          {/* Mobile left cluster: Menu + Search (44x44 touch targets) */}
          <div className="flex items-center justify-start lg:hidden">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="min-w-[44px] min-h-[44px] -ml-2 inline-flex items-center justify-center text-[#30251F] hover:text-[#B97852] focus:outline-none transition-colors rounded-full active:scale-95"
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
            <button
              onClick={() => setIsSearchOpen(true)}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#30251F] hover:text-[#B97852] focus:outline-none transition-colors rounded-full active:scale-95"
              aria-label="Search catalog"
            >
              <Search className="w-5 h-5" />
            </button>
          </div>

          {/* Desktop Left Navigation with Curated Mega Menu (5 cols) */}
          <nav className="hidden lg:flex lg:col-span-5 items-center space-x-6 xl:space-x-7 text-xs uppercase tracking-widest font-medium">
            <Link
              href="/"
              className={cn(
                'transition-colors hover:text-[#B97852] py-2 relative',
                pathname === '/' ? 'text-[#B97852] font-semibold' : 'text-[#30251F]'
              )}
            >
              Home
            </Link>
            <Link
              href="/shop"
              className={cn(
                'transition-colors hover:text-[#B97852] py-2',
                pathname === '/shop' ? 'text-[#B97852] font-semibold' : 'text-[#30251F]'
              )}
            >
              Shop All
            </Link>

            {/* Mega Menu Trigger */}
            <div
              className="relative"
              onMouseEnter={handleMouseEnterMega}
              onMouseLeave={handleMouseLeaveMega}
            >
              <button
                className={cn(
                  'flex items-center gap-1 transition-colors hover:text-[#B97852] py-2 focus:outline-none uppercase',
                  isMegaMenuOpen || pathname.startsWith('/category')
                    ? 'text-[#B97852] font-semibold'
                    : 'text-[#30251F]'
                )}
                aria-expanded={isMegaMenuOpen}
              >
                <span>Curated Living</span>
                <ChevronDown
                  className={cn(
                    'w-3.5 h-3.5 transition-transform duration-200',
                    isMegaMenuOpen && 'rotate-180 text-[#B97852]'
                  )}
                />
              </button>

              {/* Mega Dropdown Panel */}
              {isMegaMenuOpen && (
                <div className="absolute top-full -left-12 w-[840px] bg-white border border-[#E9DFD2] shadow-2xl p-6 animate-fadeIn z-50 rounded-lg">
                  <div className="grid grid-cols-12 gap-8">
                    {/* Column 1: Main Living Taxonomy (5 cols) */}
                    <div className="col-span-5 space-y-4 border-r border-[#E9DFD2]/60 pr-6">
                      <div className="flex items-center justify-between pb-2 border-b border-[#E9DFD2]">
                        <span className="text-[10px] tracking-widest uppercase font-semibold text-[#C99A68] flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#C99A68]" />
                          Explore by Space
                        </span>
                        <Link
                          href="/shop"
                          className="text-[10px] text-[#B97852] hover:underline font-normal capitalize"
                        >
                          View all (10)
                        </Link>
                      </div>
                      <div className="grid grid-cols-1 gap-1">
                        {CATEGORIES.slice(0, 6).map((cat) => (
                          <Link
                            key={cat.id}
                            href={`/category/${cat.slug}`}
                            className="group flex items-center justify-between p-2 rounded hover:bg-[#FAF7F2] transition-colors"
                          >
                            <div>
                              <p className="text-xs font-semibold text-[#30251F] group-hover:text-[#B97852] tracking-wider uppercase">
                                {cat.name}
                              </p>
                              <p className="text-[10px] text-[#30251F]/60 normal-case line-clamp-1">
                                {cat.description}
                              </p>
                            </div>
                            <span className="text-[11px] text-[#C99A68] opacity-0 group-hover:opacity-100 transition-opacity">
                              →
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>

                    {/* Column 2: Lifestyle Themes (3 cols) */}
                    <div className="col-span-3 space-y-4 border-r border-[#E9DFD2]/60 pr-6">
                      <span className="text-[10px] tracking-widest uppercase font-semibold text-[#C99A68] block pb-2 border-b border-[#E9DFD2]">
                        Thematic Rituals
                      </span>
                      <div className="space-y-3 pt-1">
                        {[
                          { title: 'The Morning Brew', slug: 'kitchen-essentials', desc: 'Brass pour-overs & stone mugs' },
                          { title: 'Restful Sanctuaries', slug: 'home-and-living', desc: 'Pre-washed French waffle linens' },
                          { title: 'Sculptural Stillness', slug: 'home-decor', desc: 'Raw stoneware ceramics & lighting' },
                          { title: 'Mindful Desk EDC', slug: 'storage-and-organisation', desc: 'Solid walnut & brass organizers' },
                        ].map((theme, i) => (
                          <Link
                            key={i}
                            href={`/category/${theme.slug}`}
                            className="block p-2 rounded hover:bg-[#FAF7F2] transition-colors group"
                          >
                            <span className="text-xs font-medium text-[#30251F] group-hover:text-[#B97852] block">
                              {theme.title}
                            </span>
                            <span className="text-[10px] text-[#30251F]/60 normal-case block">
                              {theme.desc}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>

                    {/* Column 3: Featured Visual Product Spotlight (4 cols) */}
                    <div className="col-span-4 space-y-3">
                      <span className="text-[10px] tracking-widest uppercase font-semibold text-[#C99A68] block pb-2 border-b border-[#E9DFD2]">
                        Featured Object
                      </span>
                      <Link
                        href={`/product/${spotlightProduct.slug}`}
                        className="group block relative bg-[#FAF7F2] rounded-md overflow-hidden border border-[#E9DFD2] p-3 hover:border-[#C99A68] transition-all"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden rounded bg-white mb-2.5">
                          <Image
                            src={spotlightProduct.primaryImage}
                            alt={spotlightProduct.name}
                            fill
                            className="object-cover group-hover:scale-105 transition-transform duration-500"
                            sizes="240px"
                          />
                          <span className="absolute top-2 left-2 bg-[#30251F] text-white text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 rounded-sm">
                            Artisanal Highlight
                          </span>
                        </div>
                        <h4 className="font-editorial text-xs font-bold text-[#30251F] group-hover:text-[#B97852] line-clamp-1">
                          {spotlightProduct.name}
                        </h4>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-xs font-semibold text-[#30251F]">
                            ₹{spotlightProduct.salePrice || spotlightProduct.regularPrice}
                          </span>
                          <span className="text-[10px] text-[#B97852] uppercase font-semibold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                            Discover →
                          </span>
                        </div>
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/about"
              className={cn(
                'transition-colors hover:text-[#B97852] py-2',
                pathname === '/about' ? 'text-[#B97852] font-semibold' : 'text-[#30251F]'
              )}
            >
              Our Story
            </Link>
            <Link
              href="/contact"
              className={cn(
                'transition-colors hover:text-[#B97852] py-2',
                pathname === '/contact' ? 'text-[#B97852] font-semibold' : 'text-[#30251F]'
              )}
            >
              Concierge
            </Link>
          </nav>

          {/* Center Brand Identity (Transparent Blended Emblem + Editorial Wordmark) */}
          <div className="flex justify-center lg:col-span-2">
            <Link href="/" className="flex flex-col items-center group py-0.5 text-center">
              <BrandMark
                tone="dark"
                size="md"
                priority
                className="transition-transform duration-300 group-hover:scale-105"
              />
              <span className="font-editorial text-base sm:text-xl font-bold tracking-[0.2em] sm:tracking-[0.22em] text-[#30251F] mt-1 leading-none">
                AESTHIQUE
              </span>
              <span className="text-[7px] sm:text-[9px] uppercase tracking-[0.22em] sm:tracking-[0.28em] text-[#B97852] font-medium mt-0.5 whitespace-nowrap">
                Little Things, Better Living.
              </span>
            </Link>
          </div>

          {/* Right Action Icons: Search, Account, Wishlist, Cart */}
          <div className="flex items-center justify-end lg:col-span-5 space-x-1 sm:space-x-2.5">
            {/* Desktop Search Button */}
            <button
              onClick={() => setIsSearchOpen(true)}
              className="hidden lg:flex items-center gap-2 text-xs uppercase tracking-wider text-[#30251F] hover:text-[#B97852] bg-white/70 hover:bg-white border border-[#E9DFD2] rounded-full py-1.5 px-3.5 transition-all shadow-sm focus:outline-none"
              aria-label="Search catalog"
            >
              <Search className="w-3.5 h-3.5 text-[#C99A68]" />
              <span className="text-[11px] text-[#30251F]/70 font-normal">Search essentials...</span>
              <kbd className="text-[9px] bg-[#FAF7F2] border border-[#E9DFD2] px-1.5 py-0.2 rounded text-[#30251F]/60 ml-2">
                ⌘K
              </kbd>
            </button>

            {/* Account Link */}
            <Link
              href="/account"
              className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] inline-flex items-center justify-center text-[#30251F] hover:text-[#B97852] hover:bg-white/60 rounded-full transition-all focus:outline-none relative group active:scale-95"
              aria-label="Customer Account"
            >
              <User className="w-5 h-5 stroke-[1.75]" />
              <span className="sr-only">Account</span>
            </Link>

            {/* Wishlist Link (hidden on < sm since mobile bottom nav holds Saved) */}
            <Link
              href="/wishlist"
              className="hidden sm:inline-flex min-w-[44px] min-h-[44px] items-center justify-center text-[#30251F] hover:text-[#B97852] hover:bg-white/60 rounded-full transition-all focus:outline-none relative active:scale-95"
              aria-label="Wishlist"
            >
              <Heart className="w-5 h-5 stroke-[1.75]" />
              {wishlistCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-[#B97852] text-white text-[9px] font-bold rounded-full flex items-center justify-center animate-fadeIn shadow-sm">
                  {wishlistCount}
                </span>
              )}
            </Link>

            {/* Shopping Bag Trigger */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] px-1.5 sm:px-2.5 text-[#30251F] hover:text-[#B97852] hover:bg-white/60 rounded-full transition-all focus:outline-none relative inline-flex items-center justify-center gap-1.5 active:scale-95"
              aria-label="Open Shopping Bag"
            >
              <div className="relative">
                <ShoppingBag className="w-5 h-5 stroke-[1.75]" />
                {totalCartCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-[#1C1613] text-[#C99A68] text-[9px] font-bold rounded-full flex items-center justify-center border border-[#C99A68] shadow-sm">
                    {totalCartCount}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline text-xs uppercase font-medium tracking-wider text-[#30251F]">
                Bag
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Full-Height Mobile Off-Canvas Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden animate-fadeIn flex">
          {/* Dimmed backdrop */}
          <div
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            aria-hidden="true"
          />

          <div className="relative z-10 bg-[#FAF7F2] w-[86%] max-w-sm h-full shadow-2xl overflow-y-auto flex flex-col justify-between border-r border-[#E9DFD2]">
            <div>
              {/* Dedicated Drawer Header */}
              <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E9DFD2] sticky top-0 z-10">
                <Link href="/" className="flex items-center gap-2.5" onClick={() => setIsMobileMenuOpen(false)}>
                  <BrandMark tone="dark" size="sm" />
                  <div>
                    <span className="font-editorial text-base font-bold tracking-[0.18em] text-[#30251F] block leading-none">
                      AESTHIQUE
                    </span>
                    <span className="text-[8px] uppercase tracking-[0.2em] text-[#B97852] font-medium block mt-0.5">
                      Little Things, Better Living.
                    </span>
                  </div>
                </Link>
                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#30251F]/70 hover:text-[#30251F] rounded-full hover:bg-[#FAF7F2] transition-colors"
                  aria-label="Close navigation menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-6">
                {/* Mobile Search input trigger */}
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsSearchOpen(true);
                  }}
                  className="w-full flex items-center justify-between bg-white border border-[#E9DFD2] p-3.5 rounded-xl text-xs text-[#30251F]/70 shadow-sm active:scale-[0.99] transition-transform"
                >
                  <span className="flex items-center gap-2.5">
                    <Search className="w-4 h-4 text-[#C99A68]" />
                    <span>Search our collections...</span>
                  </span>
                  <span className="text-[10px] text-[#C99A68] font-semibold uppercase tracking-wider">Find</span>
                </button>

                {/* Main Nav Links */}
                <div className="space-y-1">
                  <div className="text-[10px] uppercase tracking-[0.25em] text-[#C99A68] font-bold pb-2 border-b border-[#E9DFD2]">
                    Storefront
                  </div>
                  <nav className="flex flex-col text-sm uppercase tracking-wider font-medium text-[#30251F] divide-y divide-[#E9DFD2]/40">
                    <Link href="/" className="min-h-[46px] hover:text-[#B97852] flex items-center justify-between">
                      <span>Home</span>
                      <span className="text-xs text-[#C99A68]">→</span>
                    </Link>
                    <Link href="/shop" className="min-h-[46px] hover:text-[#B97852] flex items-center justify-between">
                      <span>Shop All Pieces</span>
                      <span className="text-xs text-[#C99A68]">→</span>
                    </Link>
                    <Link href="/wishlist" className="min-h-[46px] hover:text-[#B97852] flex items-center justify-between">
                      <span>Saved Wishlist</span>
                      {wishlistCount > 0 ? (
                        <span className="bg-[#B97852] text-white text-[10px] px-2.5 py-0.5 rounded-full font-bold">
                          {wishlistCount}
                        </span>
                      ) : (
                        <span className="text-xs text-[#C99A68]">→</span>
                      )}
                    </Link>
                    <Link href="/account" className="min-h-[46px] hover:text-[#B97852] flex items-center justify-between">
                      <span>My Account &amp; Orders</span>
                      <span className="text-xs text-[#C99A68]">→</span>
                    </Link>
                    <Link href="/about" className="min-h-[46px] hover:text-[#B97852] flex items-center justify-between">
                      <span>About AESTHIQUE</span>
                      <span className="text-xs text-[#C99A68]">→</span>
                    </Link>
                    <Link href="/contact" className="min-h-[46px] hover:text-[#B97852] flex items-center justify-between">
                      <span>Contact Concierge</span>
                      <span className="text-xs text-[#C99A68]">→</span>
                    </Link>
                  </nav>
                </div>

                {/* Category Links */}
                <div className="pt-1">
                  <div className="text-[10px] uppercase tracking-[0.25em] text-[#C99A68] font-bold mb-2">
                    Browse by Space
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    {CATEGORIES.map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/category/${cat.slug}`}
                        className="min-h-[40px] text-xs text-[#30251F]/90 hover:text-[#B97852] py-2 px-3 rounded-lg hover:bg-white flex items-center justify-between transition-colors"
                      >
                        <span>{cat.name}</span>
                        <span className="text-[10px] text-[#C99A68]/80 font-medium">Explore</span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile Footer assurance */}
            <div className="p-5 border-t border-[#E9DFD2] bg-white/60 text-xs text-center space-y-1">
              <p className="font-editorial text-sm font-semibold text-[#30251F]">AESTHIQUE Studio</p>
              <p className="text-[10px] text-[#B97852] uppercase tracking-widest font-medium">
                Little Things, Better Living.
              </p>
              <p className="text-[10px] text-[#30251F]/60">
                Complimentary Shipping Above ₹1,999
              </p>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
