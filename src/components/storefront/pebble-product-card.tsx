'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Product } from '@/types';
import { useStore } from '@/context/store-context';
import { formatPrice } from '@/lib/utils';
import { Heart, ShoppingBag, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PebbleProductCardProps {
  product: Product;
  shapeIndex?: number;
  priority?: boolean;
}

const PEBBLE_RADIUS_STYLES: string[] = [
  'rounded-[44%_56%_48%_52%/46%_44%_56%_54%]',
  'rounded-[52%_48%_44%_56%/48%_54%_46%_52%]',
  'rounded-[46%_54%_52%_48%/54%_46%_54%_46%]',
  'rounded-[54%_46%_46%_54%/44%_52%_48%_56%]',
  'rounded-[48%_52%_54%_46%/50%_44%_56%_50%]',
  'rounded-[42%_58%_48%_52%/52%_46%_54%_48%]',
];

/**
 * Sculpted organic pebble-masked card for "New Arrivals", paired with minimal
 * bottom-left Sale/New badge and uncluttered left-aligned pricing caption.
 */
export const PebbleProductCard: React.FC<PebbleProductCardProps> = ({
  product,
  shapeIndex = 0,
  priority = false,
}) => {
  const { addToCart, toggleWishlist, isInWishlist } = useStore();
  const [justAdded, setJustAdded] = useState(false);

  const isWishlisted = isInWishlist(product.id);
  const shapeClass = PEBBLE_RADIUS_STYLES[shapeIndex % PEBBLE_RADIUS_STYLES.length];
  const hasSale = product.salePrice !== null && product.salePrice !== undefined && product.salePrice < product.regularPrice;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1600);
  };

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product);
  };

  return (
    <div className="group flex flex-col">
      {/* Organic Pebble Visual Frame */}
      <div className="relative mb-2.5 sm:mb-3">
        <Link
          href={`/product/${product.slug}`}
          className={cn(
            'block relative aspect-square w-full overflow-hidden bg-[#FAF7F2] ring-1 ring-[#E9DFD2] group-hover:ring-[#C99A68] shadow-soft group-hover:shadow-card transition-all duration-500',
            shapeClass
          )}
        >
          <Image
            src={product.primaryImage}
            alt={product.name}
            fill
            priority={priority}
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 16vw"
          />
        </Link>

        {/* Bottom-left compact badge pill overlapping frame edge */}
        <div className="absolute bottom-1.5 left-1.5 z-10 pointer-events-none">
          {hasSale ? (
            <span className="inline-block bg-[#B97852] text-white text-[9px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full shadow-sm">
              Sale
            </span>
          ) : (
            <span className="inline-block bg-[#30251F] text-[#FAF7F2] text-[9px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full shadow-sm">
              New
            </span>
          )}
        </div>

        {/* Wishlist toggle button (top-right subtle pill) */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          className={cn(
            'absolute top-2 right-2 z-10 w-8 h-8 rounded-full inline-flex items-center justify-center shadow-sm transition-all duration-200 focus:outline-none active:scale-90',
            isWishlisted
              ? 'bg-[#1C1613] text-[#C99A68]'
              : 'bg-white/90 text-[#30251F]/70 hover:text-[#B97852] sm:opacity-0 sm:group-hover:opacity-100'
          )}
        >
          <Heart className={cn('w-3.5 h-3.5', isWishlisted && 'fill-[#C99A68]')} />
        </button>

        {/* Quick Add circular CTA (bottom-right) */}
        <button
          type="button"
          onClick={handleQuickAdd}
          disabled={product.stockQuantity <= 0}
          aria-label={`Add ${product.name} to bag`}
          className={cn(
            'absolute bottom-1.5 right-1.5 z-10 w-8 h-8 rounded-full inline-flex items-center justify-center shadow-sm transition-all duration-200 focus:outline-none active:scale-90',
            justAdded
              ? 'bg-emerald-800 text-white'
              : 'bg-[#1C1613]/90 hover:bg-[#1C1613] text-[#FAF7F2] sm:opacity-0 sm:group-hover:opacity-100'
          )}
        >
          {justAdded ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5 text-[#C99A68]" />}
        </button>
      </div>

      {/* Minimal Left-Aligned Caption */}
      <Link href={`/product/${product.slug}`} className="block space-y-0.5 px-0.5">
        <h3 className="text-xs font-medium text-[#30251F] group-hover:text-[#B97852] transition-colors truncate">
          {product.name}
        </h3>
        <div className="flex items-baseline gap-1.5">
          <span className="text-xs font-semibold text-[#30251F]">
            {formatPrice(product.salePrice ?? product.regularPrice)}
          </span>
          {hasSale && (
            <span className="text-[10px] text-[#30251F]/40 line-through">
              {formatPrice(product.regularPrice)}
            </span>
          )}
        </div>
      </Link>
    </div>
  );
};
