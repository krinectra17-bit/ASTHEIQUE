'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { AnnouncementBar } from '@/components/storefront/announcement-bar';
import { Header } from '@/components/storefront/header';
import { Footer } from '@/components/storefront/footer';
import { CartDrawer } from '@/components/storefront/cart-drawer';
import { SearchModal } from '@/components/storefront/search-modal';
import { MobileBottomNav } from '@/components/storefront/mobile-bottom-nav';
import { ToastNotification } from '@/components/ui/toast';
import { cn } from '@/lib/utils';

/**
 * Separates storefront chrome (header, announcement, footer, drawers, mobile thumb nav)
 * cleanly from dedicated workspaces like /admin while reserving safe bottom space on mobile.
 */
export const StorefrontShell: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith('/admin');
  const hasBottomBar =
    !isAdmin && !pathname.startsWith('/checkout');

  if (isAdmin) {
    return (
      <>
        <main className="flex-1 min-h-screen flex flex-col">{children}</main>
        <ToastNotification />
      </>
    );
  }

  return (
    <>
      <div className={cn('flex-1 flex flex-col', hasBottomBar && 'pb-[64px] lg:pb-0')}>
        <AnnouncementBar />
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
      <CartDrawer />
      <SearchModal />
      <MobileBottomNav />
      <ToastNotification />
    </>
  );
};
