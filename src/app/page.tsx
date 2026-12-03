'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { CATEGORIES, PRODUCTS, VERIFIED_REVIEWS } from '@/lib/data/mock-catalog';
import { ProductCard } from '@/components/storefront/product-card';
import { Button } from '@/components/ui/button';
import {
  ArrowRight,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Star,
  ShieldCheck,
  Truck,
  Heart,
  Instagram,
  Compass,
  Clock,
  Feather,
  ShoppingBag,
  CheckCircle2,
  Tag,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Multi-slide Hero Campaigns
const HERO_SLIDES = [
  {
    id: 1,
    tag: 'Editorial Campaign 01 • Serene Living',
    headline: 'Make Everyday Living Beautiful.',
    subheadline:
      'Thoughtfully selected lifestyle essentials for a more comfortable, grounded and effortless everyday life. Elevate your spaces through tactile French linens, raw stoneware ceramics, and heirloom brass.',
    imageUrl:
      'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=2000&q=85',
    primaryLink: '/shop',
    primaryCta: 'Explore Collection',
    secondaryLink: '/category/home-and-living',
    secondaryCta: 'Shop Living Space',
  },
  {
    id: 2,
    tag: 'Artisanal Craft • The Morning Ritual',
    headline: 'Begin Each Day with Intention.',
    subheadline:
      'Solid cast brass coffee pour-overs and organic stoneware mugs engineered for slow, mindful extractions and peaceful sunrise moments.',
    imageUrl:
      'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=2000&q=85',
    primaryLink: '/category/kitchen-essentials',
    primaryCta: 'Discover Kitchen Craft',
    secondaryLink: '/shop?sort=bestseller',
    secondaryCta: 'Explore Bestsellers',
  },
  {
    id: 3,
    tag: 'Sensory Sanctuary • Botanical Care',
    headline: 'Grounding Scents & Tactile Calm.',
    subheadline:
      'Hand-poured coconut-soy candles with crackling wood wicks, paired with restorative botanical sandalwood washes that comfort the senses.',
    imageUrl:
      'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=2000&q=85',
    primaryLink: '/category/beauty-and-wellness',
    primaryCta: 'Shop Sensory Wellness',
    secondaryLink: '/about',
    secondaryCta: 'Our Philosophy',
  },
];

// Curated Lifestyle Themes
const CURATED_SERIES = [
  {
    id: 'series-1',
    title: 'The Morning Brew',
    subtitle: 'Cast brass drippers, filter carafes & ceramic cups',
    slug: 'kitchen-essentials',
    imageUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80',
    itemCount: '6 Essentials',
  },
  {
    id: 'series-2',
    title: 'Restful Sanctuaries',
    subtitle: 'Pure honeycomb waffle throws & linen bedroom accents',
    slug: 'home-and-living',
    imageUrl: 'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?auto=format&fit=crop&w=800&q=80',
    itemCount: '8 Essentials',
  },
  {
    id: 'series-3',
    title: 'Sculptural Stillness',
    subtitle: 'Hand-thrown raw stoneware & architectural wall clocks',
    slug: 'home-decor',
    imageUrl: 'https://images.unsplash.com/photo-1616046229478-9901c5536a45?auto=format&fit=crop&w=800&q=80',
    itemCount: '10 Essentials',
  },
  {
    id: 'series-4',
    title: 'The Organized Desk',
    subtitle: 'Solid American walnut valet trays & leather portfolios',
    slug: 'storage-and-organisation',
    imageUrl: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80',
    itemCount: '5 Essentials',
  },
];

export default function HomePage() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [selectedBestsellerTab, setSelectedBestsellerTab] = useState('all');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);
  const trendingCarouselRef = useRef<HTMLDivElement>(null);
  const heroTouchStartX = useRef<number | null>(null);

  // Auto-advance hero slides
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  const handlePrevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const handleNextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const handleHeroTouchStart = (e: React.TouchEvent) => {
    heroTouchStartX.current = e.touches[0].clientX;
  };

  const handleHeroTouchEnd = (e: React.TouchEvent) => {
    if (heroTouchStartX.current === null) return;
    const diff = heroTouchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 45) {
      if (diff > 0) handleNextSlide();
      else handlePrevSlide();
    }
    heroTouchStartX.current = null;
  };

  const scrollTrending = (direction: 'left' | 'right') => {
    if (trendingCarouselRef.current) {
      const scrollAmount = direction === 'left' ? -340 : 340;
      trendingCarouselRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  // Filtered Bestsellers by tab
  const filteredBestsellers = PRODUCTS.filter((p) => {
    if (selectedBestsellerTab === 'all') return p.isBestseller || p.isFeatured;
    if (selectedBestsellerTab === 'living') return p.categorySlug === 'home-and-living';
    if (selectedBestsellerTab === 'kitchen') return p.categorySlug === 'kitchen-essentials';
    if (selectedBestsellerTab === 'decor') return p.categorySlug === 'home-decor';
    if (selectedBestsellerTab === 'wellness') return p.categorySlug === 'beauty-and-wellness' || p.categorySlug === 'personal-care';
    return true;
  });

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail || !newsletterEmail.includes('@')) return;
    setNewsletterSubscribed(true);
    setNewsletterEmail('');
  };

  return (
    <div className="space-y-12 sm:space-y-20 pb-14 sm:pb-16 overflow-x-clip">
      {/* ============================================================
          SECTION 1: HERO CAMPAIGN CAROUSEL (Touch-Swipeable Editorial)
          ============================================================ */}
      <section
        onTouchStart={handleHeroTouchStart}
        onTouchEnd={handleHeroTouchEnd}
        className="relative min-h-[70svh] sm:min-h-[78vh] lg:min-h-[86vh] flex items-center justify-center bg-[#1C1613] overflow-hidden touch-pan-y"
      >
        {/* Slides */}
        {HERO_SLIDES.map((slide, index) => (
          <div
            key={slide.id}
            className={cn(
              'absolute inset-0 transition-opacity duration-1000 ease-in-out',
              index === currentSlide ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            )}
          >
            {/* Background Image */}
            <Image
              src={slide.imageUrl}
              alt={slide.headline}
              fill
              priority={index === 0}
              className="object-cover object-center filter brightness-[0.88] transform scale-100 transition-transform duration-[8000ms] ease-out"
              sizes="100vw"
            />
            {/* Editorial Multi-layer Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#1C1613]/90 via-[#1C1613]/60 sm:via-[#1C1613]/50 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1C1613]/80 via-transparent to-transparent" />

            {/* Slide Content */}
            <div className="relative h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center">
              <div className="max-w-2xl text-left space-y-4 sm:space-y-6 pt-8 pb-24 sm:pt-12 sm:pb-16">
                {/* Badge Tag */}
                <div className="inline-flex items-center gap-2 bg-[#FAF7F2]/15 backdrop-blur-md border border-[#C99A68]/50 px-3 py-1 rounded-full text-[#C99A68] text-[10px] sm:text-xs uppercase tracking-[0.2em] sm:tracking-[0.25em] font-semibold animate-fadeIn">
                  <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#C99A68] flex-shrink-0" />
                  <span>{slide.tag}</span>
                </div>

                {/* Main Headline */}
                <h1 className="font-editorial text-[2rem] leading-[1.1] sm:text-5xl lg:text-6xl text-[#FAF7F2] font-bold sm:leading-[1.12] tracking-tight">
                  {slide.headline}
                </h1>

                {/* Subtitle */}
                <p className="text-xs sm:text-base text-[#FAF7F2]/90 leading-relaxed font-normal max-w-xl line-clamp-3 sm:line-clamp-none">
                  {slide.subheadline}
                </p>

                {/* Dual CTAs */}
                <div className="pt-2 flex flex-col xs:flex-row sm:flex-row gap-3 sm:gap-4">
                  <Link href={slide.primaryLink} className="w-full sm:w-auto">
                    <Button variant="gold" size="lg" className="w-full sm:w-auto shadow-lg hover:shadow-xl min-h-[48px]">
                      <span>{slide.primaryCta}</span>
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                  <Link href={slide.secondaryLink} className="w-full sm:w-auto">
                    <Button
                      variant="outline"
                      size="lg"
                      className="w-full sm:w-auto text-white border-white/80 hover:bg-white hover:text-[#1C1613] backdrop-blur-sm min-h-[48px]"
                    >
                      {slide.secondaryCta}
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ))}

        {/* Slide Indicators & Navigation Arrows */}
        <div className="absolute bottom-5 sm:bottom-8 inset-x-4 sm:inset-x-auto sm:right-12 z-20 flex items-center justify-between sm:justify-end gap-4">
          <div className="flex items-center gap-2">
            {HERO_SLIDES.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentSlide(idx)}
                className={cn(
                  'h-1.5 transition-all duration-300 rounded-full focus:outline-none',
                  idx === currentSlide ? 'w-8 bg-[#C99A68]' : 'w-2 bg-white/40 hover:bg-white/70'
                )}
                aria-label={`Go to slide ${idx + 1}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2 ml-2">
            <button
              onClick={handlePrevSlide}
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full bg-black/45 hover:bg-black/75 text-white/90 hover:text-white backdrop-blur-sm border border-white/25 transition-colors focus:outline-none active:scale-95"
              aria-label="Previous slide"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={handleNextSlide}
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full bg-black/45 hover:bg-black/75 text-white/90 hover:text-white backdrop-blur-sm border border-white/25 transition-colors focus:outline-none active:scale-95"
              aria-label="Next slide"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 2: SHOP BY CATEGORY (Thumb-Swipe Strip on Mobile, 5-Col Desktop)
          ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-row justify-between items-end mb-6 sm:mb-8 border-b border-[#E9DFD2] pb-3.5 sm:pb-4 gap-2">
          <div>
            <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold block">
              Curated Spaces
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#30251F] mt-1">
              Shop by Category
            </h2>
          </div>
          <Link
            href="/shop"
            className="text-[11px] sm:text-xs uppercase tracking-widest text-[#B97852] hover:text-[#30251F] font-semibold flex items-center gap-1 group whitespace-nowrap pb-0.5"
          >
            <span>View All</span>
            <span className="transition-transform group-hover:translate-x-1">→</span>
          </Link>
        </div>

        {/* Visual Category Grid (Snap-Scroll Strip on Mobile -> 5-Col Desktop Grid) */}
        <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 pb-2 lg:mx-0 lg:px-0 lg:pb-0 lg:grid lg:grid-cols-5 lg:gap-5 no-scrollbar">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.id}
              href={`/category/${cat.slug}`}
              className="w-[43vw] sm:w-[29vw] lg:w-auto flex-shrink-0 snap-start group relative overflow-hidden bg-white border border-[#E9DFD2]/70 hover:border-[#C99A68] rounded-xl transition-all duration-300 shadow-sm hover:shadow-card flex flex-col active:scale-[0.99]"
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#FAF7F2]">
                <Image
                  src={cat.imageUrl || 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=600&q=80'}
                  alt={cat.name}
                  fill
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 20vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1C1613]/70 via-transparent to-transparent opacity-60 group-hover:opacity-80 transition-opacity" />
              </div>
              <div className="p-2.5 sm:p-3 bg-white flex flex-col items-center text-center">
                <h3 className="font-editorial text-xs sm:text-sm font-semibold text-[#30251F] group-hover:text-[#B97852] transition-colors line-clamp-1">
                  {cat.name}
                </h3>
                <span className="text-[9px] uppercase tracking-wider text-[#B97852] mt-0.5 font-medium group-hover:underline">
                  Explore →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ============================================================
          SECTION 3: CURATED THEMATIC COLLECTIONS (Snap-Scroll Lookbook on Mobile)
          ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-xl mx-auto mb-7 sm:mb-10 space-y-2">
          <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold">
            Artisanal Stories
          </span>
          <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#30251F]">
            Curated Living Series
          </h2>
          <p className="text-xs text-[#30251F]/70">
            Harmonious pairings designed to cultivate beauty, stillness and joy in your daily environments.
          </p>
        </div>

        <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 pb-2 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-5 no-scrollbar">
          {CURATED_SERIES.map((series) => (
            <Link
              key={series.id}
              href={`/category/${series.slug}`}
              className="w-[74vw] sm:w-auto flex-shrink-0 snap-start group relative bg-white border border-[#E9DFD2] rounded-xl overflow-hidden shadow-sm hover:shadow-card transition-all active:scale-[0.99]"
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#FAF7F2]">
                <Image
                  src={series.imageUrl}
                  alt={series.title}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                  sizes="(max-width: 640px) 75vw, (max-width: 1024px) 50vw, 25vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1C1613]/85 via-black/20 to-transparent" />
                <div className="absolute top-3 left-3 bg-[#1C1613]/80 backdrop-blur-sm text-[#C99A68] text-[9px] uppercase tracking-widest font-bold px-2.5 py-1 rounded-full border border-[#C99A68]/30">
                  {series.itemCount}
                </div>
                <div className="absolute bottom-4 inset-x-4 text-white space-y-1">
                  <h3 className="font-editorial text-lg font-bold leading-tight group-hover:text-[#C99A68] transition-colors">
                    {series.title}
                  </h3>
                  <p className="text-[11px] text-white/80 line-clamp-1 font-normal">
                    {series.subtitle}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ============================================================
          SECTION 4: BESTSELLERS WITH INTERACTIVE CATEGORY TABS
          ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-6 border-b border-[#E9DFD2] pb-4 gap-3.5 sm:gap-4">
          <div>
            <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold block">
              Customer Favorites
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#30251F] mt-1">
              Bestsellers
            </h2>
          </div>

          {/* Interactive Single-Row Scrollable Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar w-full sm:w-auto pb-0.5">
            {[
              { id: 'all', label: 'All Essentials' },
              { id: 'living', label: 'Living' },
              { id: 'kitchen', label: 'Kitchen Craft' },
              { id: 'decor', label: 'Decor' },
              { id: 'wellness', label: 'Self-Care' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedBestsellerTab(tab.id)}
                className={cn(
                  'min-h-[38px] px-4 py-1.5 rounded-full text-xs uppercase tracking-wider font-semibold whitespace-nowrap flex-shrink-0 transition-all focus:outline-none active:scale-95',
                  selectedBestsellerTab === tab.id
                    ? 'bg-[#1C1613] text-[#FAF7F2] shadow-sm'
                    : 'bg-white border border-[#E9DFD2] text-[#30251F]/70 hover:text-[#30251F] hover:border-[#C99A68]'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Product Cards Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 animate-fadeIn">
          {filteredBestsellers.slice(0, 8).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        <div className="pt-7 sm:pt-8 text-center">
          <Link href="/shop?sort=bestseller">
            <Button variant="outline" size="md" className="border-[#30251F] text-[#30251F] hover:bg-[#30251F] hover:text-white min-h-[44px] px-6 rounded-full">
              <span>View All Bestselling Essentials</span>
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </section>

      {/* ============================================================
          SECTION 5: HIGH-IMPACT EDITORIAL LOOKBOOK SPLIT BANNER
          ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative bg-[#1C1613] text-[#FAF7F2] rounded-2xl overflow-hidden border border-[#C99A68]/30 shadow-luxury">
          <div className="grid grid-cols-1 lg:grid-cols-2 items-center">
            {/* Text story */}
            <div className="p-8 sm:p-14 lg:p-16 space-y-6 z-10">
              <span className="text-xs uppercase tracking-[0.3em] text-[#C99A68] font-bold flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5" />
                Editorial Feature
              </span>
              <h2 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight">
                The Quiet Luxury of Everyday Function.
              </h2>
              <p className="text-xs sm:text-sm text-[#FAF7F2]/80 leading-relaxed font-normal">
                True elegance is not loud or ornamental. It lives in the pieces you reach for every morning —
                the balanced heft of a hand-cast brass dripper, the breathability of European waffle linen,
                and the subtle earthy scent of cedarwood candle wax.
              </p>

              {/* Bullet Features */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs text-[#FAF7F2]/90">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C99A68]" />
                  <span>Pure Natural Materials</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C99A68]" />
                  <span>Subtle Tactile Textures</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C99A68]" />
                  <span>Non-Toxic & Plastic-Free</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C99A68]" />
                  <span>Plastic-Conscious Packaging</span>
                </div>
              </div>

              <div className="pt-4 flex items-center gap-4">
                <Link href="/category/home-decor">
                  <Button variant="gold" size="md">
                    Shop The Lookbook
                  </Button>
                </Link>
                <Link href="/about" className="text-xs text-[#C99A68] hover:underline font-semibold uppercase tracking-wider">
                  Read Philosophy →
                </Link>
              </div>
            </div>

            {/* Lookbook photography */}
            <div className="relative min-h-[360px] lg:min-h-[500px] w-full">
              <Image
                src="https://images.unsplash.com/photo-1616046229478-9901c5536a45?auto=format&fit=crop&w=1200&q=80"
                alt="AESTHIQUE Editorial Decor"
                fill
                className="object-cover object-center"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1C1613] lg:bg-gradient-to-r lg:from-[#1C1613] lg:via-transparent to-transparent opacity-80 lg:opacity-100" />
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 6: TRENDING PRODUCTS HORIZONTAL REEL
          ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-end mb-6 border-b border-[#E9DFD2] pb-4">
          <div>
            <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold block">
              Trending Now
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#30251F] mt-1">
              Popular in Studio
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => scrollTrending('left')}
              className="p-2 rounded-full border border-[#E9DFD2] bg-white text-[#30251F] hover:bg-[#30251F] hover:text-white transition-colors"
              aria-label="Scroll carousel left"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => scrollTrending('right')}
              className="p-2 rounded-full border border-[#E9DFD2] bg-white text-[#30251F] hover:bg-[#30251F] hover:text-white transition-colors"
              aria-label="Scroll carousel right"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Carousel Container */}
        <div
          ref={trendingCarouselRef}
          className="flex gap-3.5 sm:gap-6 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 no-scrollbar scroll-smooth pb-4"
        >
          {PRODUCTS.map((product) => (
            <div key={product.id} className="w-[68vw] sm:w-[280px] flex-shrink-0 snap-start">
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </section>

      {/* ============================================================
          SECTION 7: WHY AESTHIQUE — BRAND PILLARS
          ============================================================ */}
      <section className="bg-white border-y border-[#E9DFD2] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-14 space-y-2">
            <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold">
              The AESTHIQUE Standard
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#30251F]">
              Why AESTHIQUE
            </h2>
            <p className="text-xs text-[#30251F]/70">
              Every piece in our catalog is created to stand the test of time and daily rituals.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            <div className="text-center p-6 bg-[#FAF7F2] rounded-xl border border-[#E9DFD2] space-y-3 shadow-sm hover:shadow-card transition-all">
              <div className="w-12 h-12 mx-auto rounded-full bg-white border border-[#C99A68]/40 flex items-center justify-center text-[#B97852] shadow-sm">
                <Compass className="w-5 h-5 stroke-[1.5]" />
              </div>
              <h3 className="font-editorial text-base font-bold text-[#30251F]">
                Thoughtfully Selected
              </h3>
              <p className="text-xs text-[#30251F]/70 leading-relaxed">
                Curated with intentionality. We produce only pieces that serve a genuine daily purpose with understated poise.
              </p>
            </div>

            <div className="text-center p-6 bg-[#FAF7F2] rounded-xl border border-[#E9DFD2] space-y-3 shadow-sm hover:shadow-card transition-all">
              <div className="w-12 h-12 mx-auto rounded-full bg-white border border-[#C99A68]/40 flex items-center justify-center text-[#B97852] shadow-sm">
                <Clock className="w-5 h-5 stroke-[1.5]" />
              </div>
              <h3 className="font-editorial text-base font-bold text-[#30251F]">
                Everyday Functionality
              </h3>
              <p className="text-xs text-[#30251F]/70 leading-relaxed">
                Beauty without utility is mere ornament. Our goods are engineered to withstand daily handling and dishwasher cycles.
              </p>
            </div>

            <div className="text-center p-6 bg-[#FAF7F2] rounded-xl border border-[#E9DFD2] space-y-3 shadow-sm hover:shadow-card transition-all">
              <div className="w-12 h-12 mx-auto rounded-full bg-white border border-[#C99A68]/40 flex items-center justify-center text-[#B97852] shadow-sm">
                <Feather className="w-5 h-5 stroke-[1.5]" />
              </div>
              <h3 className="font-editorial text-base font-bold text-[#30251F]">
                Artisanal Tactility
              </h3>
              <p className="text-xs text-[#30251F]/70 leading-relaxed">
                Natural raw clay finishes, European flax linen knits, and brushed solid brass that develop a richer patina with age.
              </p>
            </div>

            <div className="text-center p-6 bg-[#FAF7F2] rounded-xl border border-[#E9DFD2] space-y-3 shadow-sm hover:shadow-card transition-all">
              <div className="w-12 h-12 mx-auto rounded-full bg-white border border-[#C99A68]/40 flex items-center justify-center text-[#B97852] shadow-sm">
                <ShieldCheck className="w-5 h-5 stroke-[1.5]" />
              </div>
              <h3 className="font-editorial text-base font-bold text-[#30251F]">
                Mindful Pan-India Care
              </h3>
              <p className="text-xs text-[#30251F]/70 leading-relaxed">
                Complimentary tracked dispatch on orders above ₹1,999, plastic-free protective wrapping, and dedicated concierge support.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 8: AUTHENTIC CUSTOMER REVIEWS
          ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-xl mx-auto mb-10 space-y-2">
          <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold">
            Patron Experiences
          </span>
          <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#30251F]">
            Voices from Mindful Homes
          </h2>
          <p className="text-xs text-[#30251F]/70">
            Read verified customer feedback from discerning households across India.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {VERIFIED_REVIEWS.map((rev) => (
            <div
              key={rev.id}
              className="bg-white border border-[#E9DFD2] rounded-xl p-6 sm:p-7 space-y-4 shadow-sm flex flex-col justify-between hover:shadow-card transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-1 text-[#C99A68]">
                  {[...Array(rev.rating)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-[#C99A68] text-[#C99A68]" />
                  ))}
                </div>
                <h4 className="font-editorial text-base font-semibold text-[#30251F]">
                  &quot;{rev.headline}&quot;
                </h4>
                <p className="text-xs text-[#30251F]/80 leading-relaxed">
                  {rev.reviewText}
                </p>
              </div>

              <div className="pt-4 border-t border-[#E9DFD2]/60 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#30251F]">{rev.authorName}</span>
                {rev.isVerifiedPurchase && (
                  <span className="text-[10px] text-emerald-800 uppercase tracking-wider font-semibold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                    Verified Buyer
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ============================================================
          SECTION 9: INSTAGRAM & COMMUNITY LOOKBOOK
          ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-xl mx-auto mb-8 space-y-2">
          <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold flex items-center justify-center gap-1.5">
            <Instagram className="w-3.5 h-3.5" />
            @aesthique.living
          </span>
          <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#30251F]">
            Living With AESTHIQUE
          </h2>
          <p className="text-xs text-[#30251F]/70">
            Tag us in your home rituals to be featured in our seasonal journal.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {[
            'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=600&q=80',
            'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80',
            'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?auto=format&fit=crop&w=600&q=80',
            'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=600&q=80',
            'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80',
            'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=600&q=80',
          ].map((imgUrl, idx) => (
            <div
              key={idx}
              className="relative aspect-square overflow-hidden rounded-xl bg-[#FAF7F2] group border border-[#E9DFD2]"
            >
              <Image
                src={imgUrl}
                alt={`AESTHIQUE Living Space ${idx + 1}`}
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-110"
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
              />
              <div className="absolute inset-0 bg-[#1C1613]/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                <Instagram className="w-5 h-5" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ============================================================
          SECTION 10: HIGH-CONVERTING NEWSLETTER SIGNUP
          ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#FAF7F2] border border-[#E9DFD2] rounded-2xl p-8 sm:p-14 text-center max-w-3xl mx-auto space-y-6 shadow-sm">
          <div className="w-12 h-12 mx-auto rounded-full bg-white border border-[#C99A68]/40 flex items-center justify-center text-[#C99A68] shadow-sm">
            <Tag className="w-5 h-5" />
          </div>

          <div className="space-y-2">
            <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold">
              The AESTHIQUE Circle
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#30251F]">
              Enjoy 10% Off Your First Ritual
            </h2>
            <p className="text-xs text-[#30251F]/70 max-w-md mx-auto leading-relaxed">
              Subscribe for private release invitations, seasonal styling lookbooks, and an instant 10% welcome privilege code.
            </p>
          </div>

          {newsletterSubscribed ? (
            <div className="bg-emerald-900/10 border border-emerald-800/30 p-4 rounded-lg text-emerald-800 text-xs font-medium flex items-center justify-center gap-2 max-w-md mx-auto">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Welcome to our circle. Use coupon code <strong>WELCOME10</strong> at checkout!</span>
            </div>
          ) : (
            <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-2 max-w-md mx-auto">
              <input
                type="email"
                required
                placeholder="Enter your email address"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                className="flex-1 bg-white border border-[#E9DFD2] px-4 py-3 rounded-lg text-base sm:text-xs text-[#30251F] placeholder:text-[#30251F]/40 focus:outline-none focus:border-[#C99A68]"
              />
              <button
                type="submit"
                className="bg-[#1C1613] hover:bg-[#30251F] text-white px-6 py-3 min-h-[46px] rounded-lg text-xs uppercase tracking-wider font-semibold transition-colors active:scale-[0.98]"
              >
                Join Circle
              </button>
            </form>
          )}

          <p className="text-[10px] text-[#30251F]/50">
            No spam, ever. Unsubscribe at any time with a single click.
          </p>
        </div>
      </section>
    </div>
  );
}
