'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Product } from '@/types';
import { useStore } from '@/context/store-context';
import { formatPrice, calculateDiscount, cn } from '@/lib/utils';
import { Heart, ShoppingBag, Plus, Check } from 'lucide-react';

interface ProductCardProps {
  product: Product;
  className?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, className }) => {
  const { addToCart, toggleWishlist, isInWishlist } = useStore();
  const [justAdded, setJustAdded] = useState(false);

  const effectivePrice = product.salePrice ?? product.regularPrice;
  const discount = product.salePrice
    ? calculateDiscount(product.regularPrice, product.salePrice)
    : 0;
  const wishlisted = isInWishlist(product.id);
  const inStock = product.stockQuantity > 0;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inStock) return;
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
    <article
      className={cn(
        'group relative flex flex-col bg-white rounded-2xl border border-[#F4DDE4] p-2.5 sm:p-3 transition-all duration-300 hover:shadow-[0_12px_28px_-8px_rgba(232,122,150,0.22)] hover:border-[#F0B8C7]',
        className
      )}
    >
      {/* Cute Pastel Rounded Image Area */}
      <Link
        href={`/product/${product.slug}`}
        className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#FFF4F6] block"
      >
        <Image
          src={product.primaryImage}
          alt={product.name}
          fill
          className="object-contain p-2 sm:p-3 transition-transform duration-500 ease-out group-hover:scale-105"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
        />

        {/* Upper Right Wishlist Heart */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className={cn(
            'absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center transition-all shadow-sm active:scale-90 z-10',
            wishlisted
              ? 'bg-[#E86487] text-white'
              : 'bg-white/95 text-[#30251F]/70 hover:text-[#E86487]'
          )}
        >
          <Heart className={cn('w-4 h-4', wishlisted && 'fill-white')} />
        </button>

        {/* Subtle Tag Top Left */}
        {(product.isNewArrival || !inStock) && (
          <span
            className={cn(
              'absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider shadow-xs',
              !inStock
                ? 'bg-[#30251F]/80 text-white'
                : 'bg-[#FFF0F4] text-[#C94D71] border border-[#F6C8D6]'
            )}
          >
            {!inStock ? 'Sold Out' : 'New'}
          </span>
        )}

        {/* Quick Add Pill Button */}
        {inStock && (
          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label={`Add ${product.name} to cart`}
            className={cn(
              'absolute bottom-2 right-2 sm:left-2 sm:right-2 py-2 px-3 rounded-full text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all duration-300 shadow-sm active:scale-95 z-10',
              justAdded
                ? 'bg-emerald-600 text-white'
                : 'bg-white/95 text-[#30251F] border border-[#F2D5DB] hover:bg-[#9C573A] hover:text-white hover:border-[#9C573A] sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0'
            )}
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Added!</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5 sm:hidden" />
                <ShoppingBag className="w-3.5 h-3.5 hidden sm:inline" />
                <span className="hidden sm:inline">Quick Add</span>
              </>
            )}
          </button>
        )}
      </Link>

      {/* Clean Typography Info Area */}
      <div className="pt-2.5 px-1 flex-1 flex flex-col justify-between gap-1.5">
        <Link href={`/product/${product.slug}`} className="block">
          <h3 className="text-xs sm:text-sm font-semibold text-[#30251F] line-clamp-2 leading-snug group-hover:text-[#A65E3E] transition-colors">
            {product.name}
          </h3>
        </Link>

        {/* Price + Regular Price + Soft Rose Discount Badge */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-sm sm:text-base font-bold text-[#30251F]">
            {formatPrice(effectivePrice)}
          </span>
          {product.salePrice && (
            <span className="text-[11px] text-[#30251F]/45 line-through">
              {formatPrice(product.regularPrice)}
            </span>
          )}
          {discount > 0 && (
            <span className="ml-auto bg-[#FDE4EB] text-[#D24B72] text-[10px] font-bold px-2 py-0.5 rounded-full">
              -{discount}%
            </span>
          )}
        </div>
      </div>
    </article>
  );
};
