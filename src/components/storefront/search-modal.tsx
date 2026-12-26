'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useStore } from '@/context/store-context';
import { Product } from '@/types';
import { formatPrice } from '@/lib/utils';
import { Search, X, ArrowRight, Sparkles, ShoppingBag, CornerDownLeft } from 'lucide-react';

const POPULAR_SEARCHES = [
  'Hello Kitty',
  'Plush Toy',
  'Tumbler',
  'Stationery',
  'Gift Box',
  'Ceramic Mug',
  'Keychain',
  'Bottle',
];

export const SearchModal: React.FC = () => {
  const router = useRouter();
  const { isSearchOpen, setIsSearchOpen, addToCart } = useStore();
  const [query, setQuery] = useState('');
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(!isSearchOpen);
      }
      if (e.key === 'Escape' && isSearchOpen) {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchOpen, setIsSearchOpen]);

  useEffect(() => {
    if (isSearchOpen && catalogProducts.length === 0) {
      fetch('/api/products?limit=60')
        .then((r) => r.json())
        .then((d) => {
          if (d?.success && Array.isArray(d.data)) {
            setCatalogProducts(d.data);
          }
        })
        .catch(() => {});
    }
  }, [isSearchOpen, catalogProducts.length]);

  const searchResults = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return catalogProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.categoryName?.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
    );
  }, [query, catalogProducts]);

  useEffect(() => {
    document.body.style.overflow = isSearchOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isSearchOpen]);

  if (!isSearchOpen) return null;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setIsSearchOpen(false);
    router.push(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div
        onClick={() => setIsSearchOpen(false)}
        className="fixed inset-0 bg-black/55 backdrop-blur-sm transition-opacity animate-fadeIn"
      />

      <div className="relative min-h-screen flex items-start justify-center pt-6 sm:pt-20 px-3 sm:px-4 pb-12">
        <div className="relative w-full max-w-2xl bg-[#FFF9F7] shadow-2xl border border-[#F2D5DB] rounded-3xl animate-slideUp overflow-hidden">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center gap-2 sm:gap-3 p-3.5 sm:p-5 border-b border-[#F2D5DB] bg-white"
          >
            <Search className="w-5 h-5 text-[#9C573A] flex-shrink-0" />
            <input
              type="text"
              autoFocus
              placeholder="Search cute plushies, tumblers, stationery, gifts..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 bg-transparent text-base sm:text-sm text-[#30251F] placeholder:text-[#30251F]/40 focus:outline-none font-medium"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[#30251F]/40 hover:text-[#30251F] transition-colors"
                aria-label="Clear search input"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              className="hidden sm:flex items-center gap-1 text-[11px] uppercase tracking-wider text-[#9C573A] hover:text-[#30251F] font-semibold bg-[#FFF0F3] px-3 py-1.5 rounded-full border border-[#F2D5DB] transition-colors"
            >
              <span>Search</span>
              <CornerDownLeft className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setIsSearchOpen(false)}
              className="min-h-[38px] px-2.5 text-xs uppercase tracking-wider text-[#30251F]/60 hover:text-[#30251F] font-semibold transition-colors"
            >
              Close
            </button>
          </form>

          <div className="p-5 max-h-[60vh] overflow-y-auto">
            {!query.trim() ? (
              <div className="space-y-4">
                <div className="flex items-center gap-1.5 text-xs uppercase tracking-widest text-[#9C573A] font-semibold">
                  <Sparkles className="w-3.5 h-3.5 text-[#E86487]" />
                  <span>Popular Cute Searches</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_SEARCHES.map((term) => (
                    <button
                      key={term}
                      onClick={() => setQuery(term)}
                      className="px-3.5 py-1.5 bg-white border border-[#F2D5DB] hover:border-[#9C573A] rounded-full text-xs text-[#30251F] hover:text-[#9C573A] transition-colors"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            ) : searchResults.length === 0 ? (
              <div className="py-12 text-center text-[#30251F]/60 space-y-2">
                <p className="font-editorial text-base text-[#30251F]">
                  No matches found for &quot;{query}&quot;
                </p>
                <p className="text-xs">Try searching by category, item name, or gift keyword.</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex justify-between items-center text-xs uppercase tracking-wider text-[#30251F]/60 pb-2 border-b border-[#F2D5DB]">
                  <span>
                    Found {searchResults.length} {searchResults.length === 1 ? 'Item' : 'Items'}
                  </span>
                  <Link
                    href={`/search?q=${encodeURIComponent(query)}`}
                    onClick={() => setIsSearchOpen(false)}
                    className="text-[#9C573A] hover:underline font-semibold flex items-center gap-1"
                  >
                    <span>View All Results</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
                <div className="divide-y divide-[#F2D5DB]/60">
                  {searchResults.slice(0, 6).map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between py-2.5 px-2 hover:bg-white rounded-xl transition-colors group"
                    >
                      <Link
                        href={`/product/${product.slug}`}
                        onClick={() => setIsSearchOpen(false)}
                        className="flex items-center gap-3 flex-1 min-w-0"
                      >
                        <div className="relative w-12 h-12 bg-[#FFF4F6] rounded-xl overflow-hidden flex-shrink-0 border border-[#F2D5DB]">
                          <Image
                            src={product.primaryImage}
                            alt={product.name}
                            fill
                            className="object-contain p-1 group-hover:scale-105 transition-transform"
                            sizes="48px"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-editorial text-xs sm:text-sm font-semibold text-[#30251F] truncate group-hover:text-[#9C573A] transition-colors">
                            {product.name}
                          </h4>
                          <p className="text-[11px] text-[#9C573A]">{product.categoryName}</p>
                        </div>
                      </Link>

                      <div className="flex items-center gap-3 flex-shrink-0 ml-3">
                        <div className="text-right">
                          <span className="text-xs font-bold text-[#30251F]">
                            {formatPrice(product.salePrice ?? product.regularPrice)}
                          </span>
                          {product.salePrice && (
                            <span className="block text-[10px] text-[#30251F]/40 line-through">
                              {formatPrice(product.regularPrice)}
                            </span>
                          )}
                        </div>
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            addToCart(product, 1);
                          }}
                          className="p-2 text-[#30251F] hover:text-white hover:bg-[#9C573A] rounded-full transition-colors border border-[#F2D5DB]"
                          title="Quick Add to Bag"
                          aria-label={`Add ${product.name} to cart`}
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
