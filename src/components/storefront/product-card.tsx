'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Product } from '@/types';
import { useStore } from '@/context/store-context';
import { formatPrice, calculateDiscount } from '@/lib/utils';
import { Heart, ShoppingBag, Star, Check, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ProductCardProps {
  product: Product;
  priority?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, priority = false }) => {
  const { addToCart, toggleWishlist, isInWishlist } = useStore();
  const [isHovered, setIsHovered] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const isWishlisted = isInWishlist(product.id);
  const discountPercent = calculateDiscount(product.regularPrice, product.salePrice);
  const secondaryImage = product.galleryImages?.[1] || product.primaryImage;
  const isLowStock = product.stockQuantity > 0 && product.stockQuantity <= 15;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  const handleWishlistToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product);
  };

  return (
    <div
      className="group flex flex-col bg-white border border-[#E9DFD2]/70 hover:border-[#C99A68]/60 rounded-xl overflow-hidden transition-all duration-300 shadow-sm hover:shadow-card relative"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Product Image Container (Editorial 4:5 aspect ratio) */}
      <div className="relative aspect-[4/5] w-full bg-[#FAF7F2] overflow-hidden">
        <Link href={`/product/${product.slug}`} className="block w-full h-full relative">
          {/* Primary Image */}
          <Image
            src={product.primaryImage}
            alt={product.name}
            fill
            priority={priority}
            className={cn(
              'object-cover transition-all duration-700 ease-out',
              isHovered && secondaryImage !== product.primaryImage
                ? 'opacity-0 scale-105'
                : 'opacity-100 scale-100'
            )}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          />

          {/* Secondary Image for smooth hover crossfade */}
          {secondaryImage && secondaryImage !== product.primaryImage && (
            <Image
              src={secondaryImage}
              alt={`${product.name} view 2`}
              fill
              className={cn(
                'object-cover transition-all duration-700 ease-out absolute inset-0',
                isHovered ? 'opacity-100 scale-105' : 'opacity-0 scale-100'
              )}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            />
          )}
        </Link>

        {/* Floating Minimal Badges */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 z-10 pointer-events-none">
          {product.isBestseller && (
            <span className="bg-[#1C1613] text-[#FAF7F2] text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 rounded-sm shadow-sm">
              Bestseller
            </span>
          )}
          {product.isNewArrival && (
            <span className="bg-[#C99A68] text-white text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 rounded-sm shadow-sm">
              New In
            </span>
          )}
          {discountPercent > 0 && (
            <span className="bg-[#B97852] text-white text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 rounded-sm shadow-sm">
              -{discountPercent}%
            </span>
          )}
        </div>

        {/* Wishlist Button (Generous 36x36 hit area) */}
        <button
          onClick={handleWishlistToggle}
          className={cn(
            'absolute top-2.5 right-2.5 w-9 h-9 inline-flex items-center justify-center rounded-full transition-all duration-300 z-10 shadow-sm focus:outline-none active:scale-90',
            isWishlisted
              ? 'bg-[#1C1613] text-[#C99A68]'
              : 'bg-white/85 hover:bg-white text-[#30251F]/70 hover:text-[#B97852] backdrop-blur-sm'
          )}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
        >
          <Heart className={cn('w-4 h-4 transition-transform duration-200', isWishlisted && 'fill-[#C99A68]')} />
        </button>

        {/* Desktop Quick Add To Bag Overlay Button */}
        <div className="absolute bottom-2.5 inset-x-2.5 opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-y-2 group-hover:translate-y-0 hidden sm:block z-10">
          <button
            onClick={handleQuickAdd}
            disabled={product.stockQuantity <= 0}
            className={cn(
              'w-full flex items-center justify-center gap-2 text-xs uppercase tracking-widest font-semibold py-2.5 rounded-lg shadow-lg backdrop-blur-md transition-all',
              justAdded
                ? 'bg-emerald-900 text-white'
                : 'bg-[#1C1613]/90 hover:bg-[#1C1613] text-[#FAF7F2]'
            )}
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-300" />
                <span>Added to Bag</span>
              </>
            ) : product.stockQuantity <= 0 ? (
              <span>Sold Out</span>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5 text-[#C99A68]" />
                <span>Quick Add</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Product Content Details */}
      <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between space-y-2">
        <div className="space-y-1">
          {/* Category Tag */}
          <span className="text-[9px] sm:text-[10px] uppercase tracking-widest text-[#B97852] font-semibold block truncate">
            {product.categoryName}
          </span>

          {/* Product Title */}
          <Link href={`/product/${product.slug}`} className="block group/title">
            <h3 className="font-editorial text-[13px] sm:text-base font-semibold text-[#30251F] group-hover/title:text-[#B97852] transition-colors line-clamp-2 sm:line-clamp-1 leading-snug">
              {product.name}
            </h3>
          </Link>

          {/* Variants info if available */}
          {product.variants && product.variants.length > 0 && (
            <p className="text-[10px] sm:text-[11px] text-[#30251F]/60">
              {product.variants.length} {product.variants[0].variantType.toLowerCase()} options
            </p>
          )}

          {/* Rating */}
          {product.rating && (
            <div className="flex items-center gap-1.5 pt-0.5">
              <div className="flex items-center text-[#C99A68]">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={cn(
                      'w-3 h-3',
                      i < Math.floor(product.rating!)
                        ? 'fill-[#C99A68] text-[#C99A68]'
                        : 'text-[#E9DFD2] fill-[#E9DFD2]'
                    )}
                  />
                ))}
              </div>
              <span className="text-[10px] text-[#30251F]/60 font-medium">
                ({product.reviewCount ?? 0})
              </span>
            </div>
          )}
        </div>

        {/* Pricing & Mobile Quick Add */}
        <div className="pt-2 border-t border-[#E9DFD2]/50 flex items-center justify-between gap-2">
          <div className="flex flex-col xs:flex-row xs:items-baseline gap-0.5 xs:gap-1.5 min-w-0">
            <span className="text-sm sm:text-base font-semibold text-[#30251F]">
              {formatPrice(product.salePrice ?? product.regularPrice)}
            </span>
            {product.salePrice && (
              <span className="text-[11px] sm:text-xs text-[#30251F]/40 line-through">
                {formatPrice(product.regularPrice)}
              </span>
            )}
          </div>

          {/* Mobile Quick Add Button (Ergonomic 38x38 tap target) */}
          <button
            onClick={handleQuickAdd}
            disabled={product.stockQuantity <= 0}
            className={cn(
              'sm:hidden min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl transition-all border active:scale-90 flex-shrink-0',
              justAdded
                ? 'bg-emerald-800 text-white border-emerald-800'
                : 'bg-[#FAF7F2] text-[#30251F] hover:bg-[#30251F] hover:text-white border-[#E9DFD2]'
            )}
            aria-label={`Add ${product.name} to cart`}
          >
            {justAdded ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
          </button>
        </div>

        {/* Low Stock Urgency Pill */}
        {isLowStock && (
          <div className="pt-1 flex items-center gap-1 text-[10px] text-amber-800 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse" />
            <span>Only {product.stockQuantity} pieces remaining</span>
          </div>
        )}
      </div>
    </div>
  );
};
