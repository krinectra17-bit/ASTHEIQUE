'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useStore } from '@/context/store-context';
import { Home, Grid, Search, Heart, ShoppingBag } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Ergonomic thumb-zone bottom navigation bar for mobile & tablet (< lg).
 * Automatically hides on admin routes, PDP (which uses Sticky Mobile Purchase Bar),
 * and distraction-free checkout.
 */
export const MobileBottomNav: React.FC = () => {
  const pathname = usePathname();
  const { cart, wishlist, setIsCartOpen, setIsSearchOpen } = useStore();

  const shouldHide =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/product/') ||
    pathname.startsWith('/checkout');

  if (shouldHide) return null;

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const wishlistCount = wishlist.length;

  const isHome = pathname === '/';
  const isShop = pathname.startsWith('/shop') || pathname.startsWith('/category');
  const isWishlist = pathname.startsWith('/wishlist');

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 luxury-glass border-t border-[#E9DFD2] pb-[env(safe-area-inset-bottom)] shadow-elevated"
    >
      <div className="grid grid-cols-5 items-stretch max-w-lg mx-auto">
        <Link
          href="/"
          className={cn(
            'flex flex-col items-center justify-center min-h-[56px] gap-1 transition-all active:scale-95 relative',
            isHome ? 'text-[#B97852]' : 'text-[#30251F]/70 hover:text-[#30251F]'
          )}
        >
          <Home className={cn('w-5 h-5 stroke-[1.75]', isHome && 'stroke-[2.25]')} />
          <span className="text-[10px] font-semibold tracking-wider uppercase">Home</span>
          {isHome && (
            <span className="absolute top-1 w-1 h-1 rounded-full bg-[#B97852]" />
          )}
        </Link>

        <Link
          href="/shop"
          className={cn(
            'flex flex-col items-center justify-center min-h-[56px] gap-1 transition-all active:scale-95 relative',
            isShop ? 'text-[#B97852]' : 'text-[#30251F]/70 hover:text-[#30251F]'
          )}
        >
          <Grid className={cn('w-5 h-5 stroke-[1.75]', isShop && 'stroke-[2.25]')} />
          <span className="text-[10px] font-semibold tracking-wider uppercase">Shop</span>
          {isShop && (
            <span className="absolute top-1 w-1 h-1 rounded-full bg-[#B97852]" />
          )}
        </Link>

        <button
          type="button"
          onClick={() => setIsSearchOpen(true)}
          className="flex flex-col items-center justify-center min-h-[56px] gap-1 text-[#30251F]/70 hover:text-[#30251F] transition-all active:scale-95 focus:outline-none"
          aria-label="Search essentials"
        >
          <Search className="w-5 h-5 stroke-[1.75]" />
          <span className="text-[10px] font-semibold tracking-wider uppercase">Search</span>
        </button>

        <Link
          href="/wishlist"
          className={cn(
            'flex flex-col items-center justify-center min-h-[56px] gap-1 transition-all active:scale-95 relative',
            isWishlist ? 'text-[#B97852]' : 'text-[#30251F]/70 hover:text-[#30251F]'
          )}
        >
          <div className="relative">
            <Heart
              className={cn(
                'w-5 h-5 stroke-[1.75]',
                isWishlist && 'fill-[#B97852] stroke-[#B97852]'
              )}
            />
            {wishlistCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 bg-[#B97852] text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                {wishlistCount}
              </span>
            )}
          </div>
          <span className="text-[10px] font-semibold tracking-wider uppercase">Saved</span>
        </Link>

        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          className="flex flex-col items-center justify-center min-h-[56px] gap-1 text-[#30251F]/80 hover:text-[#30251F] transition-all active:scale-95 focus:outline-none"
          aria-label="Open Shopping Bag"
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5 stroke-[1.75]" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 bg-[#1C1613] text-[#C99A68] border border-[#C99A68] text-[9px] font-bold rounded-full flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </div>
          <span className="text-[10px] font-semibold tracking-wider uppercase">Bag</span>
        </button>
      </div>
    </nav>
  );
};
