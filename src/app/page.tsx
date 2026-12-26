import React from 'react';
import {
  getCategories,
  getProducts,
  getPublicBanners,
  getStorePublicSettings,
} from '@/lib/data/catalog-service';
import { HomeClient } from '@/components/storefront/home-client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [categories, products, banners, storeSettings] = await Promise.all([
    getCategories(),
    getProducts({ limit: 48 }),
    getPublicBanners(),
    getStorePublicSettings(),
  ]);

  return (
    <HomeClient
      categories={categories}
      products={products}
      banners={banners}
      storeSettings={storeSettings}
    />
  );
}
