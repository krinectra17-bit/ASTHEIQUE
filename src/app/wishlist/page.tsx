'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useStore } from '@/context/store-context';
import { formatPrice } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Heart, ShoppingBag, Trash2, ArrowRight, Sparkles } from 'lucide-react';
import { PRODUCTS } from '@/lib/data/mock-catalog';
import { ProductCard } from '@/components/storefront/product-card';

export default function WishlistPage() {
  const { wishlist, moveToCart, toggleWishlist, addToCart } = useStore();

  const curatedSuggestions = PRODUCTS.slice(0, 4);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 space-y-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between border-b border-aesthique-beige pb-6 gap-4">
        <div>
          <span className="text-[10px] uppercase tracking-[0.25em] text-aesthique-copper font-semibold flex items-center gap-1.5 mb-1.5">
            <Heart className="w-3.5 h-3.5 text-aesthique-gold fill-aesthique-gold" />
            <span>Curated Sanctuary</span>
          </span>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-aesthique-espresso">
            Saved Wishlist
          </h1>
          <p className="text-xs text-aesthique-espresso/70 mt-1">
            {wishlist.length} item{wishlist.length === 1 ? '' : 's'} preserved for your living ritual.
          </p>
        </div>

        {wishlist.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              wishlist.forEach((item) => addToCart(item, 1));
            }}
            className="self-start sm:self-auto rounded-full text-xs font-medium"
          >
            Add All to Bag
          </Button>
        )}
      </div>

      {/* Wishlist Items Grid or Empty State */}
      {wishlist.length === 0 ? (
        <div className="space-y-14">
          <div className="py-16 px-6 text-center bg-white border border-aesthique-beige/80 rounded-2xl p-8 space-y-4 max-w-xl mx-auto shadow-sm">
            <div className="w-16 h-16 mx-auto rounded-full bg-aesthique-ivory flex items-center justify-center text-aesthique-copper">
              <Heart className="w-7 h-7 stroke-[1.5]" />
            </div>
            <h2 className="font-editorial text-2xl font-bold text-aesthique-espresso">
              Your Sanctuary is Empty
            </h2>
            <p className="text-xs text-aesthique-espresso/70 leading-relaxed max-w-sm mx-auto">
              Explore our handcrafted collections and tap the heart icon on any essential to preserve it here for later.
            </p>
            <div className="pt-2">
              <Link href="/shop">
                <Button variant="primary" size="md" className="rounded-full px-7">
                  Explore Catalog
                </Button>
              </Link>
            </div>
          </div>

          {/* Curated Recommendations for empty wishlist */}
          <div className="space-y-6 pt-6">
            <div className="flex items-center justify-between border-b border-aesthique-beige/60 pb-3">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-aesthique-copper font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-aesthique-gold" />
                  <span>Curated Discovery</span>
                </span>
                <h3 className="font-editorial text-xl font-bold text-aesthique-espresso">
                  Patron Favorites You Might Love
                </h3>
              </div>
              <Link
                href="/shop"
                className="text-xs uppercase tracking-wider text-aesthique-copper hover:text-aesthique-espresso font-semibold flex items-center gap-1"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {curatedSuggestions.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {wishlist.map((product) => (
            <div
              key={product.id}
              className="bg-white border border-aesthique-beige/80 rounded-2xl overflow-hidden flex flex-col justify-between group shadow-sm hover:shadow-luxury hover:border-aesthique-gold/50 transition-all duration-300"
            >
              <div className="relative aspect-[4/5] w-full bg-aesthique-ivory overflow-hidden">
                <Link href={`/product/${product.slug}`}>
                  <Image
                    src={product.primaryImage}
                    alt={product.name}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                    sizes="(max-width: 640px) 100vw, 25vw"
                  />
                </Link>
                <button
                  onClick={() => toggleWishlist(product)}
                  className="absolute top-3 right-3 p-2 bg-white/90 hover:bg-white text-rose-500 hover:text-rose-600 rounded-full shadow-sm transition-all hover:scale-105"
                  aria-label="Remove from wishlist"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] uppercase tracking-widest text-aesthique-copper font-medium">
                    {product.categoryName}
                  </span>
                  <Link href={`/product/${product.slug}`}>
                    <h3 className="font-editorial text-sm font-semibold text-aesthique-espresso hover:text-aesthique-copper transition-colors line-clamp-1 mt-0.5">
                      {product.name}
                    </h3>
                  </Link>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-xs font-bold text-aesthique-espresso">
                      {formatPrice(product.salePrice ?? product.regularPrice)}
                    </span>
                    {product.salePrice && product.salePrice < product.regularPrice && (
                      <span className="text-[10px] text-aesthique-espresso/40 line-through">
                        {formatPrice(product.regularPrice)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-aesthique-beige/50">
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full rounded-full flex items-center justify-center gap-2 py-2 text-xs"
                    onClick={() => moveToCart(product)}
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-aesthique-gold" />
                    <span>Move to Bag</span>
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
