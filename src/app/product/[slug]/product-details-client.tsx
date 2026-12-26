'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Product } from '@/types';
import { useStore } from '@/context/store-context';
import { formatPrice, calculateDiscount } from '@/lib/utils';
import { splitProductVariants } from '@/lib/variants/presets';
import { Button } from '@/components/ui/button';
import { PincodeChecker } from '@/components/storefront/pincode-checker';
import { ProductCard } from '@/components/storefront/product-card';
import { PRODUCTS } from '@/lib/data/mock-catalog';
import {
  Heart,
  ShoppingBag,
  Star,
  Check,
  ShieldCheck,
  Truck,
  RotateCcw,
  Sparkles,
  ChevronRight,
  Maximize2,
  X,
  Plus,
  Minus,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ProductDetailsClientProps {
  product: Product;
  relatedProducts: Product[];
}

export const ProductDetailsClient: React.FC<ProductDetailsClientProps> = ({
  product,
  relatedProducts,
}) => {
  const router = useRouter();
  const { addToCart, toggleWishlist, isInWishlist } = useStore();

  const { colors: colorVariants, sizes: sizeVariants, others: otherVariants } = useMemo(
    () => splitProductVariants(product.variants),
    [product.variants]
  );

  const [selectedImage, setSelectedImage] = useState<string>(product.primaryImage);
  const [selectedColor, setSelectedColor] = useState<{ name: string; hex?: string | null } | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    otherVariants[0]?.id || null
  );
  const [variantError, setVariantError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'details' | 'specs' | 'shipping' | 'care'>('details');
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [addedAnimation, setAddedAnimation] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState<Product[]>([]);
  const touchStartX = useRef<number | null>(null);

  const uniqueImages = useMemo(() => {
    const imgs = [product.primaryImage, ...(product.galleryImages || [])].filter(Boolean);
    return Array.from(new Set(imgs));
  }, [product.primaryImage, product.galleryImages]);

  const activeImageIndex = Math.max(0, uniqueImages.indexOf(selectedImage));

  const handleGalleryTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleGalleryTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || uniqueImages.length <= 1) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 40) {
      const nextIdx =
        diff > 0
          ? (activeImageIndex + 1) % uniqueImages.length
          : (activeImageIndex - 1 + uniqueImages.length) % uniqueImages.length;
      setSelectedImage(uniqueImages[nextIdx]);
    }
    touchStartX.current = null;
  };

  const isWishlisted = isInWishlist(product.id);
  const selectedVariant = product.variants?.find((v) => v.id === selectedVariantId);
  const effectivePrice =
    (product.salePrice ?? product.regularPrice) + (selectedVariant?.priceAdjustment ?? 0);
  const originalPrice = product.regularPrice + (selectedVariant?.priceAdjustment ?? 0);
  const discountPercent = calculateDiscount(originalPrice, product.salePrice ? effectivePrice : null);
  const maxStock = selectedVariant ? selectedVariant.stockQuantity : product.stockQuantity;

  // Track recently viewed products in localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('aesthique_recently_viewed');
      let list: string[] = stored ? JSON.parse(stored) : [];
      list = list.filter((id) => id !== product.id);
      list.unshift(product.id);
      list = list.slice(0, 5);
      localStorage.setItem('aesthique_recently_viewed', JSON.stringify(list));

      const found = list
        .filter((id) => id !== product.id)
        .map((id) => PRODUCTS.find((p) => p.id === id))
        .filter(Boolean) as Product[];

      setRecentlyViewed(found);
    } catch {
      // Ignore localStorage issues
    }
  }, [product.id]);

  const validateRequiredVariants = (): boolean => {
    if (colorVariants.length > 0 && !selectedColor) {
      setVariantError('Please select a colour before adding to bag.');
      return false;
    }
    if (sizeVariants.length > 0 && !selectedSize) {
      setVariantError('Please select a size before adding to bag.');
      return false;
    }
    setVariantError(null);
    return true;
  };

  const handleAddToCart = () => {
    if (!validateRequiredVariants()) return;
    addToCart(product, quantity, selectedVariantId, {
      color: selectedColor,
      size: selectedSize,
    });
    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 2000);
  };

  const handleBuyNow = () => {
    if (!validateRequiredVariants()) return;
    addToCart(product, quantity, selectedVariantId, {
      color: selectedColor,
      size: selectedSize,
    });
    router.push('/checkout');
  };

  const handleVariantSelect = (variantId: string) => {
    setSelectedVariantId(variantId);
    const variant = product.variants?.find((v) => v.id === variantId);
    if (variant?.imageUrl) {
      setSelectedImage(variant.imageUrl);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-12 pb-24 sm:pb-12 space-y-10 sm:space-y-16">
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center gap-1.5 text-xs text-[#30251F]/60 uppercase tracking-widest font-medium overflow-x-auto no-scrollbar">
        <Link href="/" className="hover:text-[#B97852] transition-colors whitespace-nowrap">
          Home
        </Link>
        <ChevronRight className="w-3 h-3 text-[#B97852] flex-shrink-0" />
        <Link href="/shop" className="hover:text-[#B97852] transition-colors whitespace-nowrap">
          Shop
        </Link>
        <ChevronRight className="w-3 h-3 text-[#B97852] flex-shrink-0" />
        <Link
          href={`/category/${product.categorySlug}`}
          className="hover:text-[#B97852] transition-colors whitespace-nowrap"
        >
          {product.categoryName}
        </Link>
        <ChevronRight className="w-3 h-3 text-[#B97852] flex-shrink-0" />
        <span className="text-[#30251F] font-semibold truncate max-w-[200px]">{product.name}</span>
      </nav>

      {/* Main PDP Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-start">
        {/* Left Column: Touch-Swipeable Gallery */}
        <div className="space-y-3 sm:space-y-4">
          {/* Main Visual with Zoom Icon & Mobile Swipe */}
          <div
            onTouchStart={handleGalleryTouchStart}
            onTouchEnd={handleGalleryTouchEnd}
            className="relative aspect-[4/5] sm:aspect-square w-full bg-[#FAF7F2] border border-[#E9DFD2] rounded-2xl overflow-hidden group shadow-sm touch-pan-y"
          >
            <Image
              src={selectedImage}
              alt={product.name}
              fill
              priority
              className="object-cover transition-transform duration-500 group-hover:scale-105"
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
            <button
              onClick={() => setIsZoomOpen(true)}
              className="absolute top-3.5 right-3.5 min-w-[40px] min-h-[40px] inline-flex items-center justify-center bg-white/90 hover:bg-white text-[#30251F] rounded-full shadow-md transition-transform hover:scale-110 focus:outline-none active:scale-95"
              aria-label="Enlarge image"
            >
              <Maximize2 className="w-4 h-4" />
            </button>

            {/* Mobile slide dots & index pill when multiple images exist */}
            {uniqueImages.length > 1 && (
              <div className="absolute bottom-3 inset-x-3 flex items-center justify-between sm:hidden pointer-events-none">
                <span className="bg-[#1C1613]/75 backdrop-blur-sm text-white text-[10px] font-semibold px-2.5 py-0.5 rounded-full">
                  {activeImageIndex + 1} / {uniqueImages.length}
                </span>
                <div className="flex items-center gap-1.5 bg-[#1C1613]/60 backdrop-blur-sm px-2.5 py-1.5 rounded-full pointer-events-auto">
                  {uniqueImages.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedImage(img)}
                      className={cn(
                        'h-1.5 rounded-full transition-all',
                        activeImageIndex === idx ? 'w-4 bg-[#C99A68]' : 'w-1.5 bg-white/60'
                      )}
                      aria-label={`View image ${idx + 1}`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Badges */}
            <div className="absolute top-3.5 left-3.5 flex flex-col gap-1.5 pointer-events-none">
              {product.isBestseller && (
                <span className="bg-[#1C1613] text-[#FAF7F2] text-[9px] uppercase font-bold tracking-widest px-2.5 py-0.5 rounded-sm shadow-sm">
                  Bestseller
                </span>
              )}
              {product.isNewArrival && (
                <span className="bg-[#C99A68] text-white text-[9px] uppercase font-bold tracking-widest px-2.5 py-0.5 rounded-sm shadow-sm">
                  New Arrival
                </span>
              )}
              {discountPercent > 0 && (
                <span className="bg-[#B97852] text-white text-[9px] uppercase font-bold tracking-widest px-2.5 py-0.5 rounded-sm shadow-sm">
                  Save {discountPercent}%
                </span>
              )}
            </div>
          </div>

          {/* Deduplicated Thumbnails Row */}
          {uniqueImages.length > 1 && (
            <div className="flex gap-2.5 sm:gap-3 overflow-x-auto no-scrollbar pb-1">
              {uniqueImages.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedImage(img)}
                  className={cn(
                    'relative w-16 h-16 sm:w-20 sm:h-20 flex-shrink-0 bg-[#FAF7F2] rounded-xl border transition-all overflow-hidden active:scale-95',
                    selectedImage === img
                      ? 'border-[#B97852] ring-2 ring-[#B97852]/40 shadow-sm'
                      : 'border-[#E9DFD2] hover:border-[#C99A68] opacity-75 hover:opacity-100'
                  )}
                >
                  <Image
                    src={img}
                    alt={`${product.name} view ${idx + 1}`}
                    fill
                    className="object-cover"
                    sizes="80px"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Product Information & Purchase Actions */}
        <div className="space-y-6">
          <div className="space-y-2 border-b border-[#E9DFD2] pb-6">
            <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold block">
              {product.categoryName} • SKU: {product.sku}
            </span>
            <h1 className="font-editorial text-2xl sm:text-3xl lg:text-4xl font-bold text-[#30251F] leading-tight">
              {product.name}
            </h1>

            {/* Star Ratings */}
            <div className="flex items-center gap-3 pt-1">
              <div className="flex items-center text-[#C99A68]">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={cn(
                      'w-4 h-4',
                      i < Math.floor(product.rating || 5)
                        ? 'fill-[#C99A68] text-[#C99A68]'
                        : 'text-[#E9DFD2] fill-[#E9DFD2]'
                    )}
                  />
                ))}
              </div>
              <span className="text-xs text-[#30251F]/70 font-medium">
                {product.rating} ({product.reviewCount} verified reviews)
              </span>
            </div>

            {/* Price block */}
            <div className="pt-3 flex items-baseline gap-3">
              <span className="text-2xl sm:text-3xl font-bold text-[#30251F]">
                {formatPrice(effectivePrice)}
              </span>
              {product.salePrice && (
                <span className="text-base text-[#30251F]/40 line-through">
                  {formatPrice(originalPrice)}
                </span>
              )}
              {discountPercent > 0 && (
                <span className="text-xs text-amber-900 font-bold uppercase tracking-wider bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                  Save {discountPercent}%
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#30251F]/60">
              Inclusive of {product.gstRate ?? 18}% GST. Free delivery across India on orders above ₹999.
            </p>
          </div>

          {/* Short Description */}
          <p className="text-xs sm:text-sm text-[#30251F]/80 leading-relaxed font-normal">
            {product.shortDescription}
          </p>

          {/* Independent Colour Variants Selector */}
          {colorVariants.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex justify-between items-center text-xs">
                <span className="uppercase tracking-wider font-semibold text-[#30251F]">
                  Colour: <span className="text-rose-600">*</span>
                </span>
                <span className="text-[#B97852] font-semibold">
                  {selectedColor ? selectedColor.name : 'Select a colour'}
                </span>
              </div>
              <div className="flex flex-wrap gap-3">
                {colorVariants.map((c) => {
                  const isSelected = selectedColor?.name === c.variantValue;
                  const swatchHex = c.hexCode || '#F4B8C8';
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedColor({ name: c.variantValue, hex: swatchHex });
                        setVariantError(null);
                        if (c.imageUrl) setSelectedImage(c.imageUrl);
                      }}
                      title={c.variantValue}
                      aria-label={`Select colour ${c.variantValue}`}
                      className={cn(
                        'flex items-center gap-2 px-3 py-2 rounded-full border transition-all text-xs font-medium focus:outline-none',
                        isSelected
                          ? 'border-[#30251F] bg-[#1C1613] text-[#FAF7F2] ring-2 ring-[#C99A68]/40 shadow-sm'
                          : 'border-[#E9DFD2] bg-white text-[#30251F] hover:border-[#C99A68]'
                      )}
                    >
                      <span
                        className="w-5 h-5 rounded-full border border-black/20 flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: swatchHex }}
                      >
                        {isSelected && (
                          <Check className="w-3 h-3 text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]" />
                        )}
                      </span>
                      <span>{c.variantValue}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Independent Size Variants Selector */}
          {sizeVariants.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex justify-between items-center text-xs">
                <span className="uppercase tracking-wider font-semibold text-[#30251F]">
                  Size: <span className="text-rose-600">*</span>
                </span>
                <span className="text-[#B97852] font-semibold">
                  {selectedSize ? selectedSize : 'Select a size'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {sizeVariants.map((s) => {
                  const isSelected = selectedSize === s.variantValue;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSelectedSize(s.variantValue);
                        setVariantError(null);
                      }}
                      className={cn(
                        'min-w-[48px] px-4 py-2.5 text-xs uppercase tracking-wider rounded-lg transition-all border font-semibold focus:outline-none',
                        isSelected
                          ? 'border-[#30251F] bg-[#1C1613] text-[#FAF7F2] shadow-sm'
                          : 'border-[#E9DFD2] bg-white text-[#30251F] hover:border-[#C99A68]'
                      )}
                    >
                      {s.variantValue}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {variantError && (
            <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {variantError}
            </p>
          )}

          {/* Legacy Single-Attribute Style/Material Variants */}
          {otherVariants.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex justify-between items-center text-xs">
                <span className="uppercase tracking-wider font-semibold text-[#30251F]">
                  Select {otherVariants[0].variantType}:
                </span>
                <span className="text-[#B97852] font-semibold">
                  {selectedVariant?.variantValue}
                </span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {otherVariants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleVariantSelect(v.id)}
                    className={cn(
                      'px-4 py-2.5 text-xs uppercase tracking-wider rounded-lg transition-all border font-medium flex items-center gap-2 focus:outline-none',
                      selectedVariantId === v.id
                        ? 'border-[#30251F] bg-[#1C1613] text-[#FAF7F2] shadow-sm'
                        : 'border-[#E9DFD2] bg-white text-[#30251F] hover:border-[#C99A68]'
                    )}
                  >
                    <span>{v.variantValue}</span>
                    {v.priceAdjustment > 0 && (
                      <span className="text-[10px] opacity-75">
                        (+{formatPrice(v.priceAdjustment)})
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity Selector & Stock Indicator */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between text-xs">
              <span className="uppercase tracking-wider font-semibold text-[#30251F]">
                Quantity
              </span>
              <span
                className={cn(
                  'text-[11px] font-medium flex items-center gap-1.5',
                  maxStock > 5 ? 'text-emerald-800' : 'text-amber-800 font-bold'
                )}
              >
                <span className={cn('w-2 h-2 rounded-full', maxStock > 5 ? 'bg-emerald-600' : 'bg-amber-600 animate-pulse')} />
                {maxStock > 5 ? 'In Stock — Ready for Dispatch' : `Only ${maxStock} pieces left in studio`}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center border border-[#E9DFD2] bg-white rounded-xl overflow-hidden shadow-sm">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#30251F] hover:bg-[#FAF7F2] transition-colors focus:outline-none active:scale-95"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 py-2 text-sm font-bold text-[#30251F] min-w-[2.75rem] text-center">
                  {quantity}
                </span>
                <button
                  onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                  disabled={quantity >= maxStock}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#30251F] hover:bg-[#FAF7F2] disabled:opacity-30 transition-colors focus:outline-none active:scale-95"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Wishlist Button */}
              <button
                onClick={() => toggleWishlist(product)}
                className={cn(
                  'min-h-[44px] px-4 rounded-xl border transition-all inline-flex items-center justify-center gap-2 text-xs uppercase tracking-wider font-semibold focus:outline-none active:scale-95',
                  isWishlisted
                    ? 'border-[#B97852] bg-[#B97852]/10 text-[#B97852]'
                    : 'border-[#E9DFD2] bg-white text-[#30251F] hover:border-[#C99A68]'
                )}
                aria-label={isWishlisted ? 'Saved in wishlist' : 'Add to wishlist'}
              >
                <Heart className={cn('w-4 h-4', isWishlisted && 'fill-[#B97852]')} />
                <span className="hidden sm:inline">
                  {isWishlisted ? 'Saved' : 'Wishlist'}
                </span>
              </button>
            </div>
          </div>

          {/* Action CTA Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <Button
              variant="primary"
              size="lg"
              onClick={handleAddToCart}
              className={cn(
                'w-full flex items-center justify-center gap-2 rounded-xl transition-all',
                addedAnimation && 'bg-emerald-900 text-white'
              )}
            >
              {addedAnimation ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  <span>Added to Bag</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4 text-[#C99A68]" />
                  <span>Add to Bag</span>
                </>
              )}
            </Button>
            <Button
              variant="gold"
              size="lg"
              onClick={handleBuyNow}
              className="w-full rounded-xl"
            >
              Buy Now
            </Button>
          </div>

          {/* Delivery Pincode Checker */}
          <div className="pt-2">
            <PincodeChecker />
          </div>

          {/* Trust Guarantees */}
          <div className="grid grid-cols-3 gap-2.5 pt-4 border-t border-[#E9DFD2] text-center">
            <div className="p-3 bg-white border border-[#E9DFD2] rounded-xl space-y-1 shadow-sm">
              <Truck className="w-4 h-4 mx-auto text-[#B97852] stroke-[1.5]" />
              <span className="text-[10px] uppercase font-semibold text-[#30251F] block">
                Pan-India Express
              </span>
              <span className="text-[9px] text-[#30251F]/60 block">Free over ₹1,999</span>
            </div>
            <div className="p-3 bg-white border border-[#E9DFD2] rounded-xl space-y-1 shadow-sm">
              <ShieldCheck className="w-4 h-4 mx-auto text-[#B97852] stroke-[1.5]" />
              <span className="text-[10px] uppercase font-semibold text-[#30251F] block">
                Artisanal Guarantee
              </span>
              <span className="text-[9px] text-[#30251F]/60 block">Handcrafted Quality</span>
            </div>
            <div className="p-3 bg-white border border-[#E9DFD2] rounded-xl space-y-1 shadow-sm">
              <RotateCcw className="w-4 h-4 mx-auto text-[#B97852] stroke-[1.5]" />
              <span className="text-[10px] uppercase font-semibold text-[#30251F] block">
                Transit Shield
              </span>
              <span className="text-[9px] text-[#30251F]/60 block">7-Day Replacement</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs: Details, Specifications, Shipping, Care */}
      <div className="bg-white border border-[#E9DFD2] rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="flex border-b border-[#E9DFD2] gap-6 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('details')}
            className={cn(
              'pb-3 text-xs uppercase tracking-widest font-semibold transition-colors relative whitespace-nowrap focus:outline-none',
              activeTab === 'details'
                ? 'text-[#B97852] border-b-2 border-[#B97852]'
                : 'text-[#30251F]/60 hover:text-[#30251F]'
            )}
          >
            Editorial Details
          </button>
          <button
            onClick={() => setActiveTab('specs')}
            className={cn(
              'pb-3 text-xs uppercase tracking-widest font-semibold transition-colors relative whitespace-nowrap focus:outline-none',
              activeTab === 'specs'
                ? 'text-[#B97852] border-b-2 border-[#B97852]'
                : 'text-[#30251F]/60 hover:text-[#30251F]'
            )}
          >
            Specifications
          </button>
          <button
            onClick={() => setActiveTab('shipping')}
            className={cn(
              'pb-3 text-xs uppercase tracking-widest font-semibold transition-colors relative whitespace-nowrap focus:outline-none',
              activeTab === 'shipping'
                ? 'text-[#B97852] border-b-2 border-[#B97852]'
                : 'text-[#30251F]/60 hover:text-[#30251F]'
            )}
          >
            Shipping & Returns
          </button>
          <button
            onClick={() => setActiveTab('care')}
            className={cn(
              'pb-3 text-xs uppercase tracking-widest font-semibold transition-colors relative whitespace-nowrap focus:outline-none',
              activeTab === 'care'
                ? 'text-[#B97852] border-b-2 border-[#B97852]'
                : 'text-[#30251F]/60 hover:text-[#30251F]'
            )}
          >
            Care Guide
          </button>
        </div>

        {/* Tab Content */}
        <div className="text-xs sm:text-sm text-[#30251F]/80 leading-relaxed max-w-3xl">
          {activeTab === 'details' && (
            <div className="space-y-4">
              <p>{product.fullDescription}</p>
              <div className="p-4 bg-[#FAF7F2] rounded-xl border border-[#E9DFD2] text-xs space-y-1">
                <span className="font-semibold text-[#30251F] block">
                  Dimensions & Package Weight
                </span>
                <p>
                  Length: {product.dimensionsCm.length} cm • Breadth: {product.dimensionsCm.breadth}{' '}
                  cm • Height: {product.dimensionsCm.height} cm
                </p>
                <p>Standard Package Weight: {product.weightInGrams} grams</p>
              </div>
            </div>
          )}

          {activeTab === 'specs' && (
            <div className="divide-y divide-[#E9DFD2]">
              {product.specifications.map((spec, i) => (
                <div key={i} className="py-2.5 flex justify-between text-xs">
                  <span className="font-semibold text-[#30251F]">{spec.label}</span>
                  <span className="text-[#30251F]/70">{spec.value}</span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'shipping' && (
            <div className="space-y-3 text-xs text-[#30251F]/80">
              <p>
                <strong>Dispatch:</strong> All orders are dispatched within 24 to 48 hours from our central New Delhi studio warehouse.
              </p>
              <p>
                <strong>Delivery Timelines:</strong> Metro cities (Delhi, Mumbai, Bengaluru, Hyderabad, Chennai, Kolkata): 2-4 business days. Rest of India: 4-6 business days.
              </p>
              <p>
                <strong>Free Shipping:</strong> Automatically applied at checkout on all orders above ₹999.
              </p>
              <p>
                <strong>Transit Guarantee:</strong> In the rare event of transit damage, notify our concierge with photos within 7 days for an immediate replacement.
              </p>
            </div>
          )}

          {activeTab === 'care' && (
            <div className="space-y-2">
              <p>{product.careInstructions || 'Wipe gently with a dry or lightly dampened microfiber cloth.'}</p>
              <p className="text-xs text-[#B97852]">
                For prolonged life, avoid aggressive chemical detergents or prolonged immersion in water.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <div className="space-y-6 pt-6">
          <div className="flex justify-between items-end pb-3 border-b border-[#E9DFD2]">
            <div>
              <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold block">
                Harmonious Pairings
              </span>
              <h2 className="font-editorial text-2xl font-bold text-[#30251F]">
                Complete The Look
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {relatedProducts.slice(0, 4).map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </div>
      )}

      {/* Recently Viewed Products */}
      {recentlyViewed.length > 0 && (
        <div className="space-y-6 pt-6 border-t border-[#E9DFD2]">
          <div className="flex justify-between items-end pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold block">
                Browsing History
              </span>
              <h2 className="font-editorial text-2xl font-bold text-[#30251F]">
                Recently Viewed
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {recentlyViewed.slice(0, 4).map((rec) => (
              <ProductCard key={rec.id} product={rec} />
            ))}
          </div>
        </div>
      )}

      {/* STICKY MOBILE BOTTOM BAR (Thumb-Zone Purchase Bar with Safe-Area Support) */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 luxury-glass border-t border-[#E9DFD2] px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] z-30 shadow-elevated flex items-center justify-between gap-2.5 animate-slideUp">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative w-10 h-10 rounded-lg bg-[#FAF7F2] overflow-hidden border border-[#E9DFD2] flex-shrink-0">
            <Image
              src={selectedImage}
              alt={product.name}
              fill
              className="object-cover"
              sizes="40px"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#30251F] truncate leading-tight">
              {product.name}
            </p>
            <p className="text-xs font-bold text-[#B97852]">
              {formatPrice(effectivePrice)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            onClick={handleAddToCart}
            className={cn(
              'min-h-[42px] text-[11px] uppercase tracking-wider font-semibold px-3.5 rounded-xl flex items-center gap-1.5 shadow-md active:scale-95 transition-all',
              addedAnimation
                ? 'bg-emerald-900 text-white'
                : 'bg-[#1C1613] hover:bg-black text-[#FAF7F2]'
            )}
          >
            {addedAnimation ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-300" />
                <span>Added</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5 text-[#C99A68]" />
                <span>Add</span>
              </>
            )}
          </button>
          <button
            onClick={handleBuyNow}
            className="min-h-[42px] bg-[#C99A68] hover:bg-[#B97852] text-white text-[11px] uppercase tracking-wider font-semibold px-3.5 rounded-xl shadow-md active:scale-95 transition-all"
          >
            Buy
          </button>
        </div>
      </div>

      {/* Image Zoom Modal */}
      {isZoomOpen && (
        <div
          onClick={() => setIsZoomOpen(false)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out animate-fadeIn"
        >
          <button
            onClick={() => setIsZoomOpen(false)}
            className="absolute top-6 right-6 text-white hover:text-[#C99A68] p-2 focus:outline-none"
            aria-label="Close zoomed image"
          >
            <X className="w-8 h-8" />
          </button>
          <div className="relative max-w-4xl max-h-[85vh] w-full aspect-square">
            <Image
              src={selectedImage}
              alt={product.name}
              fill
              className="object-contain"
              sizes="100vw"
            />
          </div>
        </div>
      )}
    </div>
  );
};
