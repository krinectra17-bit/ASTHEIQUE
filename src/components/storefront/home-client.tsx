'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Category, Product, HomepageBanner } from '@/types';
import { PublicStoreSettings } from '@/lib/data/catalog-service';
import { ProductCard } from '@/components/storefront/product-card';
import {
  Truck,
  ShieldCheck,
  RotateCcw,
  Headphones,
  ArrowRight,
  Heart,
  Gift,
  Sparkles,
  Award,
  Instagram,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface HomeClientProps {
  categories: Category[];
  products: Product[];
  banners: HomepageBanner[];
  storeSettings: PublicStoreSettings;
}

export function HomeClient({
  categories,
  products,
  banners,
  storeSettings,
}: HomeClientProps) {
  const heroBanners = banners.filter((b) => b.bannerType === 'hero');
  const promoBanners = banners.filter((b) => b.bannerType === 'promo');
  const [heroIndex, setHeroIndex] = useState(0);

  const activeHero =
    heroBanners.length > 0
      ? heroBanners[heroIndex % heroBanners.length]
      : {
          id: 'default-hero',
          bannerType: 'hero' as const,
          title: 'Cute Finds, Happy Vibes!',
          subtitle: `${storeSettings.tagline} — Discover adorable plushies, pastel tumblers, stationery and everyday gifts.`,
          imageUrl: '/brand/hero-cute.jpg',
          linkUrl: '/shop',
          buttonText: 'Shop Now',
          displayOrder: 1,
          isActive: true,
        };

  const newArrivals = products
    .filter((p) => p.isNewArrival)
    .concat(products.filter((p) => !p.isNewArrival))
    .slice(0, 8);

  const trendingProducts = products
    .filter((p) => p.isBestseller || p.isFeatured)
    .concat(products.filter((p) => !p.isBestseller && !p.isFeatured))
    .slice(0, 8);

  const showcaseImages = products.slice(0, 7);

  // Three promotional cards (populated by admin promo banners first, otherwise curated defaults with real product cutouts)
  const promoCards = [
    promoBanners[0] || {
      id: 'promo-1',
      title: 'New Arrivals',
      subtitle: 'Fresh & trendy picks just for you!',
      buttonText: 'Shop Now',
      linkUrl: '/shop?sort=newest',
      imageUrl: products[0]?.primaryImage || '/products/actual/webp/hello-kitty-tutu-plush.webp',
    },
    promoBanners[1] || {
      id: 'promo-2',
      title: 'Best Sellers',
      subtitle: 'Our most loved customer favorites!',
      buttonText: 'Shop Now',
      linkUrl: '/shop?sort=bestseller',
      imageUrl: products[1]?.primaryImage || '/products/actual/webp/pink-insulated-tumbler.webp',
    },
    promoBanners[2] || {
      id: 'promo-3',
      title: 'Gifts Under ₹499',
      subtitle: 'Cute gifts for every occasion!',
      buttonText: 'Explore',
      linkUrl: '/shop?maxPrice=499',
      imageUrl: products[2]?.primaryImage || '/products/actual/webp/sanrio-spiral-notebooks.webp',
    },
  ];

  const freeThreshold = storeSettings.freeShippingThreshold ?? 999;
  const supportPhone = storeSettings.supportPhone || '7852030852';

  return (
    <div className="bg-[#FFF9F7] text-[#30251F] pb-12 space-y-10 sm:space-y-14">
      {/* 1. CUTE PASTEL HERO BANNER */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-5">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#FFF5F7] via-[#FDEBF0] to-[#FFF2ED] border border-[#F4D9E1] shadow-[0_14px_38px_-14px_rgba(185,120,82,0.18)]">
          <div className="grid grid-cols-1 md:grid-cols-12 items-center min-h-[340px] sm:min-h-[420px] lg:min-h-[460px]">
            {/* Left Copy & CTA */}
            <div className="md:col-span-6 p-6 sm:p-10 lg:p-14 space-y-4 relative z-10 text-center md:text-left">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-[#F3D5DF] text-[10px] sm:text-xs font-semibold text-[#9C573A] shadow-xs">
                <Sparkles className="w-3.5 h-3.5 text-[#E86487]" />
                <span>{storeSettings.tagline || 'The cutest things, just a click away'}</span>
              </span>

              <h1 className="font-editorial text-3xl sm:text-5xl lg:text-[54px] font-bold text-[#30251F] leading-[1.08]">
                {activeHero.title} <span className="text-[#E86487]">♡</span>
              </h1>

              <p className="text-xs sm:text-sm text-[#30251F]/80 max-w-md mx-auto md:mx-0 leading-relaxed">
                {activeHero.subtitle}
              </p>

              <div className="pt-1 flex flex-wrap items-center justify-center md:justify-start gap-3">
                <Link
                  href={activeHero.linkUrl || '/shop'}
                  className="inline-flex items-center gap-2 bg-[#9C573A] hover:bg-[#30251F] text-white text-xs sm:text-sm font-semibold px-7 py-3 rounded-full shadow-md hover:shadow-lg transition-all active:scale-95"
                >
                  <span>{activeHero.buttonText || 'Shop Now'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/shop?sort=newest"
                  className="inline-flex items-center gap-1.5 bg-white/90 hover:bg-white text-[#30251F] border border-[#F2D5DB] text-xs sm:text-sm font-semibold px-5 py-3 rounded-full transition-all"
                >
                  <span>New Arrivals</span>
                </Link>
              </div>
            </div>

            {/* Right Lifestyle Visual */}
            <div className="md:col-span-6 relative h-60 sm:h-80 md:h-[440px] lg:h-[470px] w-full">
              <Image
                src={activeHero.imageUrl || '/brand/hero-cute.jpg'}
                alt={activeHero.title}
                fill
                priority
                className="object-cover object-center"
                sizes="(max-width: 768px) 100vw, 55vw"
              />
              <div className="hidden md:block absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-[#FDEBF0] to-transparent pointer-events-none" />
            </div>
          </div>

          {/* Optional Hero Slider Dots */}
          {heroBanners.length > 1 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 z-20 bg-white/80 backdrop-blur-xs px-3 py-1.5 rounded-full border border-[#F3DCE3]">
              <button
                type="button"
                onClick={() => setHeroIndex((i) => (i - 1 + heroBanners.length) % heroBanners.length)}
                aria-label="Previous banner"
                className="p-0.5 text-[#30251F]/70 hover:text-[#30251F]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              {heroBanners.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setHeroIndex(i)}
                  aria-label={`View slide ${i + 1}`}
                  className={cn(
                    'w-2 h-2 rounded-full transition-all',
                    i === heroIndex % heroBanners.length ? 'bg-[#9C573A] w-5' : 'bg-[#30251F]/25'
                  )}
                />
              ))}
              <button
                type="button"
                onClick={() => setHeroIndex((i) => (i + 1) % heroBanners.length)}
                aria-label="Next banner"
                className="p-0.5 text-[#30251F]/70 hover:text-[#30251F]"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 2. SHOPPING BENEFITS STRIP */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="bg-white rounded-2xl border border-[#F4DDE4] px-4 py-4 sm:py-5 grid grid-cols-2 lg:grid-cols-4 gap-4 shadow-xs">
          <div className="flex items-center gap-3 justify-start lg:justify-center">
            <div className="w-10 h-10 rounded-full bg-[#FFF0F3] text-[#9C573A] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#30251F]">Free Delivery</p>
              <p className="text-[11px] text-[#30251F]/70">Above ₹{freeThreshold}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 justify-start lg:justify-center">
            <div className="w-10 h-10 rounded-full bg-[#FFF0F3] text-[#9C573A] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#30251F]">Secure Payments</p>
              <p className="text-[11px] text-[#30251F]/70">100% Safe &amp; Easy</p>
            </div>
          </div>

          <div className="flex items-center gap-3 justify-start lg:justify-center">
            <div className="w-10 h-10 rounded-full bg-[#FFF0F3] text-[#9C573A] flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#30251F]">Easy Returns</p>
              <p className="text-[11px] text-[#30251F]/70">Transit Protection</p>
            </div>
          </div>

          <a
            href={`tel:${supportPhone.replace(/\s+/g, '')}`}
            className="flex items-center gap-3 justify-start lg:justify-center group"
          >
            <div className="w-10 h-10 rounded-full bg-[#FFF0F3] text-[#9C573A] flex items-center justify-center shrink-0 group-hover:bg-[#9C573A] group-hover:text-white transition-colors">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#30251F]">Customer Care</p>
              <p className="text-[11px] text-[#9C573A] font-semibold group-hover:underline">
                {supportPhone} ♡
              </p>
            </div>
          </a>
        </div>
      </section>

      {/* 3. CIRCULAR PASTEL SHOP BY CATEGORY ROW (100% DYNAMIC) */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-5">
        <div className="text-center space-y-1">
          <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#30251F] flex items-center justify-center gap-2">
            <Sparkles className="w-4 h-4 text-[#C99A68]" />
            <span>Shop by Category</span>
            <Sparkles className="w-4 h-4 text-[#C99A68]" />
          </h2>
          <p className="text-xs text-[#30251F]/65">
            Explore adorable essentials curated by category
          </p>
        </div>

        <div className="flex sm:flex-wrap sm:justify-center gap-4 sm:gap-6 lg:gap-7 overflow-x-auto no-scrollbar pb-2">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/category/${cat.slug}`}
              className="group flex flex-col items-center text-center gap-2.5 w-[92px] sm:w-[116px] shrink-0"
            >
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#FCEBF0] border-2 border-[#F4D0DC] overflow-hidden shadow-sm group-hover:scale-105 group-hover:border-[#9C573A] transition-all duration-300">
                <Image
                  src={cat.imageUrl || '/products/actual/webp/hello-kitty-tutu-plush.webp'}
                  alt={cat.name}
                  fill
                  className="object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  sizes="112px"
                />
              </div>
              <span className="text-[11px] sm:text-xs font-semibold text-[#30251F] group-hover:text-[#9C573A] line-clamp-2 leading-tight px-1">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. THREE ROUNDED PROMOTIONAL COLLECTION CARDS */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {promoCards.map((card, idx) => (
            <Link
              key={card.id || idx}
              href={card.linkUrl || '/shop'}
              className={cn(
                'group rounded-3xl p-5 sm:p-6 border border-[#F3DCE3] flex items-center justify-between gap-4 transition-all hover:shadow-md',
                idx === 0
                  ? 'bg-gradient-to-br from-[#FFF4F6] to-[#FCEAF0]'
                  : idx === 1
                  ? 'bg-gradient-to-br from-[#FFF7F3] to-[#FDE8DF]'
                  : 'bg-gradient-to-br from-[#FDF2F6] to-[#FAE2EB]'
              )}
            >
              <div className="space-y-2 max-w-[58%]">
                <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#30251F] leading-tight">
                  {card.title} <span className="text-[#E86487] text-base">♡</span>
                </h3>
                {card.subtitle && (
                  <p className="text-xs text-[#30251F]/75 leading-snug">{card.subtitle}</p>
                )}
                <span className="inline-flex items-center gap-1.5 bg-[#9C573A] group-hover:bg-[#30251F] text-white text-[11px] font-semibold px-4 py-1.5 rounded-full transition-colors mt-1">
                  <span>{card.buttonText || 'Explore'}</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </div>

              <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-2xl bg-white/80 border border-white overflow-hidden shadow-xs">
                <Image
                  src={card.imageUrl || '/products/actual/webp/hello-kitty-tutu-plush.webp'}
                  alt={card.title}
                  fill
                  className="object-contain p-2 group-hover:scale-105 transition-transform duration-300"
                  sizes="112px"
                />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. NEW ARRIVALS & TRENDING NOW PRODUCT SHOWCASE */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-10">
        {/* New Arrivals */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[#F3DCE3] pb-3">
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#30251F] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C99A68]" />
              <span>New Arrivals</span>
            </h2>
            <Link
              href="/shop?sort=newest"
              className="text-xs font-semibold text-[#9C573A] hover:text-[#30251F] flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {newArrivals.slice(0, 4).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>

        {/* Trending Now */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[#F3DCE3] pb-3">
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#30251F] flex items-center gap-2">
              <span>Trending Now</span>
              <Heart className="w-4 h-4 text-[#E86487] fill-[#FCE4EC]" />
            </h2>
            <Link
              href="/shop?sort=bestseller"
              className="text-xs font-semibold text-[#9C573A] hover:text-[#30251F] flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {trendingProducts.slice(0, 4).map((product) => (
              <ProductCard key={`trending-${product.id}`} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* 6. BRAND STORY BANNER */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-gradient-to-r from-white via-[#FFF4F6] to-[#FCEAF0] border border-[#F3DCE3] overflow-hidden shadow-xs grid grid-cols-1 md:grid-cols-12 items-center">
          <div className="md:col-span-6 p-6 sm:p-10 lg:p-12 space-y-4">
            <div className="flex items-center gap-3">
              <div className="relative w-12 h-12 rounded-full bg-white border border-[#F2D5DB] overflow-hidden shrink-0">
                <Image
                  src="/brand/aesthique-mark.png"
                  alt="AESTHIQUE Brand"
                  fill
                  className="object-contain p-1.5 mix-blend-multiply"
                  sizes="48px"
                />
              </div>
              <div>
                <span className="font-editorial text-lg font-bold tracking-widest text-[#30251F] block">
                  {storeSettings.storeName || 'AESTHIQUE'}
                </span>
                <span className="text-[11px] text-[#9C573A] font-semibold">
                  {storeSettings.tagline || 'The cutest things, just a click away'}
                </span>
              </div>
            </div>

            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#30251F] leading-snug">
              Little Things Make a Happier You <span className="text-[#E86487]">♡</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#30251F]/80 leading-relaxed max-w-lg">
              At AESTHIQUE, we bring cute, cozy, and trendy everyday essentials—from ultra-soft plushies and pastel drinkware to charming desk accessories and gift sets that brighten your day.
            </p>
            <div>
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9C573A] hover:text-[#30251F] underline underline-offset-4"
              >
                <span>Read Our Story</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="md:col-span-6 relative h-56 sm:h-72 md:h-80 w-full">
            <Image
              src="/brand/story-banner.jpg"
              alt="AESTHIQUE Cute Gift Collection"
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 50vw"
            />
          </div>
        </div>
      </section>

      {/* 7. SOCIAL / PRODUCT PHOTO SHOWCASE (Shows Instagram CTA only if configured) */}
      {showcaseImages.length > 0 && (
        <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {storeSettings.instagramUrl ? (
                <>
                  <Instagram className="w-5 h-5 text-[#E86487]" />
                  <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#30251F]">
                    Follow Us on Instagram
                  </h2>
                  {storeSettings.instagramHandle && (
                    <span className="text-xs font-semibold text-[#9C573A]">
                      {storeSettings.instagramHandle}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5 text-[#E86487]" />
                  <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#30251F]">
                    Curated Highlights Gallery
                  </h2>
                </>
              )}
            </div>

            {storeSettings.instagramUrl ? (
              <a
                href={storeSettings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white border border-[#F2D5DB] text-xs font-semibold text-[#30251F] hover:border-[#9C573A]"
              >
                <span>See Our Instagram ♡</span>
              </a>
            ) : (
              <Link
                href="/shop"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white border border-[#F2D5DB] text-xs font-semibold text-[#30251F] hover:border-[#9C573A]"
              >
                <span>Browse Full Catalog ♡</span>
              </Link>
            )}
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-2.5 sm:gap-3">
            {showcaseImages.map((prod) => (
              <Link
                key={`gallery-${prod.id}`}
                href={`/product/${prod.slug}`}
                className="group relative aspect-square rounded-2xl bg-[#FFF4F6] border border-[#F4DDE4] overflow-hidden"
              >
                <Image
                  src={prod.primaryImage}
                  alt={prod.name}
                  fill
                  className="object-contain p-2 group-hover:scale-105 transition-transform duration-300"
                  sizes="180px"
                />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 8. TRUST & GIFTING STRIP */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="bg-[#FDF5F7] border border-[#F3DCE3] rounded-2xl px-5 py-5 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-[#9C573A] shrink-0" />
            <span className="font-semibold text-[#30251F]">Trendy &amp; Quality Picks</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Heart className="w-5 h-5 text-[#E86487] shrink-0" />
            <span className="font-semibold text-[#30251F]">Cute &amp; Thoughtful Gifts</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Gift className="w-5 h-5 text-[#9C573A] shrink-0" />
            <span className="font-semibold text-[#30251F]">Free Delivery Above ₹{freeThreshold}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[#C99A68] shrink-0" />
            <span className="font-semibold text-[#30251F]">New Arrivals Every Week</span>
          </div>
        </div>
      </section>
    </div>
  );
}
