'use client';

import React, { useState, useMemo, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CATEGORIES, PRODUCTS } from '@/lib/data/mock-catalog';
import { ProductCard } from '@/components/storefront/product-card';
import {
  SlidersHorizontal,
  X,
  Sparkles,
  Search,
  Grid3X3,
  Grid2X2,
  ArrowUpDown,
  Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';

function ShopCatalogContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';
  const initialSearch = searchParams.get('search') || searchParams.get('q') || '';
  const initialSort = searchParams.get('sort') || 'featured';

  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [searchQuery, setSearchQuery] = useState<string>(initialSearch);
  const [priceRange, setPriceRange] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>(initialSort);
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [gridColumns, setGridColumns] = useState<3 | 4>(4);
  const [mobileColumns, setMobileColumns] = useState<1 | 2>(2);

  useEffect(() => {
    document.body.style.overflow = isFilterDrawerOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isFilterDrawerOpen]);

  // Filter & Sort calculation
  const filteredProducts = useMemo(() => {
    return PRODUCTS.filter((p) => {
      // Search term
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesDesc = p.shortDescription.toLowerCase().includes(q);
        const matchesSku = p.sku.toLowerCase().includes(q);
        const matchesCategory = p.categoryName?.toLowerCase().includes(q);
        if (!matchesName && !matchesDesc && !matchesSku && !matchesCategory) {
          return false;
        }
      }

      // Category filter
      if (selectedCategory !== 'all' && p.categorySlug !== selectedCategory) {
        return false;
      }

      // Price filter
      const effectivePrice = p.salePrice ?? p.regularPrice;
      if (priceRange === 'under-1500' && effectivePrice >= 1500) return false;
      if (priceRange === '1500-3000' && (effectivePrice < 1500 || effectivePrice > 3000)) return false;
      if (priceRange === 'above-3000' && effectivePrice <= 3000) return false;

      // In stock
      if (inStockOnly && p.stockQuantity <= 0) return false;

      return true;
    }).sort((a, b) => {
      const priceA = a.salePrice ?? a.regularPrice;
      const priceB = b.salePrice ?? b.regularPrice;

      if (sortBy === 'price-low') return priceA - priceB;
      if (sortBy === 'price-high') return priceB - priceA;
      if (sortBy === 'bestseller') return (b.isBestseller ? 1 : 0) - (a.isBestseller ? 1 : 0);
      if (sortBy === 'newest') return (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0);
      return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
    });
  }, [selectedCategory, searchQuery, priceRange, sortBy, inStockOnly]);

  const activeFiltersCount =
    (selectedCategory !== 'all' ? 1 : 0) +
    (searchQuery.trim() !== '' ? 1 : 0) +
    (priceRange !== 'all' ? 1 : 0) +
    (inStockOnly ? 1 : 0);

  const clearFilters = () => {
    setSelectedCategory('all');
    setSearchQuery('');
    setPriceRange('all');
    setInStockOnly(false);
    setSortBy('featured');
  };

  const currentCategoryObj = CATEGORIES.find((c) => c.slug === selectedCategory);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 space-y-8">
      {/* Editorial Page Header */}
      <div className="border-b border-[#E9DFD2] pb-6 space-y-2">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold">
          <Sparkles className="w-3.5 h-3.5 text-[#C99A68]" />
          <span>Curated Catalogue</span>
        </div>
        <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-bold text-[#30251F]">
          {selectedCategory === 'all'
            ? 'The Complete Collection'
            : currentCategoryObj?.name || 'Curated Category'}
        </h1>
        <p className="text-xs sm:text-sm text-[#30251F]/70 max-w-2xl leading-relaxed">
          {selectedCategory === 'all'
            ? 'Explore our full spectrum of hand-thrown stoneware ceramics, French waffle linens, solid brass pour-overs, and everyday luxuries.'
            : currentCategoryObj?.description || 'Thoughtfully selected pieces created for mindful everyday living.'}
        </p>
      </div>

      {/* Horizontal Category Navigation Scroll Pills */}
      <div className="flex items-center gap-2 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 no-scrollbar pb-2">
        <button
          onClick={() => setSelectedCategory('all')}
          className={cn(
            'min-h-[40px] px-4 py-2 rounded-full text-xs uppercase tracking-wider font-semibold whitespace-nowrap transition-all focus:outline-none flex-shrink-0 snap-start active:scale-95',
            selectedCategory === 'all'
              ? 'bg-[#1C1613] text-[#FAF7F2] shadow-sm'
              : 'bg-white border border-[#E9DFD2] text-[#30251F]/70 hover:text-[#30251F] hover:border-[#C99A68]'
          )}
        >
          All Items ({PRODUCTS.length})
        </button>
        {CATEGORIES.map((cat) => {
          const count = PRODUCTS.filter((p) => p.categorySlug === cat.slug).length;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.slug)}
              className={cn(
                'min-h-[40px] px-4 py-2 rounded-full text-xs uppercase tracking-wider font-semibold whitespace-nowrap transition-all focus:outline-none flex-shrink-0 snap-start active:scale-95',
                selectedCategory === cat.slug
                  ? 'bg-[#1C1613] text-[#FAF7F2] shadow-sm'
                  : 'bg-white border border-[#E9DFD2] text-[#30251F]/70 hover:text-[#30251F] hover:border-[#C99A68]'
              )}
            >
              {cat.name} {count > 0 && `(${count})`}
            </button>
          );
        })}
      </div>

      {/* Control Toolbar: Filter Trigger, Search & Sort */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E9DFD2] shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
        {/* Left: Filter Toggle & Active Tag Chips */}
        <div className="flex items-center flex-wrap gap-2">
          <button
            onClick={() => setIsFilterDrawerOpen(true)}
            className="min-h-[42px] inline-flex items-center gap-2 bg-[#FAF7F2] border border-[#E9DFD2] px-4 py-2 rounded-lg text-xs uppercase tracking-wider font-semibold text-[#30251F] hover:border-[#C99A68] transition-colors active:scale-95"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#B97852]" />
            <span>Filter</span>
            {activeFiltersCount > 0 && (
              <span className="w-4 h-4 bg-[#B97852] text-white rounded-full text-[9px] flex items-center justify-center font-bold">
                {activeFiltersCount}
              </span>
            )}
          </button>

          {/* Active Filter Chips */}
          {selectedCategory !== 'all' && (
            <span className="inline-flex items-center gap-1.5 bg-[#FAF7F2] text-[#30251F] text-[11px] px-2.5 py-1 rounded-full border border-[#E9DFD2]">
              <span>{currentCategoryObj?.name}</span>
              <button
                onClick={() => setSelectedCategory('all')}
                className="hover:text-red-700"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {priceRange !== 'all' && (
            <span className="inline-flex items-center gap-1.5 bg-[#FAF7F2] text-[#30251F] text-[11px] px-2.5 py-1 rounded-full border border-[#E9DFD2]">
              <span>
                {priceRange === 'under-1500'
                  ? '< ₹1,500'
                  : priceRange === '1500-3000'
                  ? '₹1.5k - ₹3k'
                  : '> ₹3,000'}
              </span>
              <button
                onClick={() => setPriceRange('all')}
                className="hover:text-red-700"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {inStockOnly && (
            <span className="inline-flex items-center gap-1.5 bg-[#FAF7F2] text-[#30251F] text-[11px] px-2.5 py-1 rounded-full border border-[#E9DFD2]">
              <span>In-Stock Only</span>
              <button
                onClick={() => setInStockOnly(false)}
                className="hover:text-red-700"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {activeFiltersCount > 0 && (
            <button
              onClick={clearFilters}
              className="text-xs text-[#B97852] hover:underline font-semibold ml-1"
            >
              Clear All
            </button>
          )}
        </div>

        {/* Center: Live Catalog Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#30251F]/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search this collection..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[42px] bg-[#FAF7F2] border border-[#E9DFD2] rounded-lg pl-9 pr-9 py-2 text-base sm:text-xs text-[#30251F] placeholder:text-[#30251F]/40 focus:outline-none focus:border-[#C99A68] transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#30251F]/40 hover:text-[#30251F]"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Right: Results Count & Sorting */}
        <div className="flex items-center justify-between sm:justify-end gap-2.5 text-xs">
          <span className="text-[#30251F]/60 hidden lg:inline">
            Showing <strong className="text-[#30251F]">{filteredProducts.length}</strong> pieces
          </span>

          {/* Mobile 1-Col / 2-Col Switcher */}
          <div className="flex sm:hidden items-center border border-[#E9DFD2] rounded-lg p-0.5 bg-[#FAF7F2]">
            <button
              onClick={() => setMobileColumns(1)}
              className={cn(
                'min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded transition-colors text-[10px] font-bold',
                mobileColumns === 1 ? 'bg-white shadow-sm text-[#30251F]' : 'text-[#30251F]/40 hover:text-[#30251F]'
              )}
              title="1 Column View"
              aria-label="Single column view"
            >
              1×
            </button>
            <button
              onClick={() => setMobileColumns(2)}
              className={cn(
                'min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded transition-colors text-[10px] font-bold',
                mobileColumns === 2 ? 'bg-white shadow-sm text-[#30251F]' : 'text-[#30251F]/40 hover:text-[#30251F]'
              )}
              title="2 Columns View"
              aria-label="Two column view"
            >
              2×
            </button>
          </div>

          {/* Desktop Grid Layout Switcher */}
          <div className="hidden sm:flex items-center border border-[#E9DFD2] rounded-lg p-0.5 bg-[#FAF7F2]">
            <button
              onClick={() => setGridColumns(3)}
              className={cn(
                'p-1.5 rounded transition-colors',
                gridColumns === 3 ? 'bg-white shadow-sm text-[#30251F]' : 'text-[#30251F]/40 hover:text-[#30251F]'
              )}
              title="3 Columns"
            >
              <Grid2X2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setGridColumns(4)}
              className={cn(
                'p-1.5 rounded transition-colors',
                gridColumns === 4 ? 'bg-white shadow-sm text-[#30251F]' : 'text-[#30251F]/40 hover:text-[#30251F]'
              )}
              title="4 Columns"
            >
              <Grid3X3 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-1 sm:flex-initial">
            <select
              id="sortSelect"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full sm:w-auto min-h-[42px] bg-[#FAF7F2] border border-[#E9DFD2] rounded-lg px-3 py-2 text-base sm:text-xs text-[#30251F] font-semibold focus:outline-none focus:border-[#C99A68] uppercase tracking-wider"
            >
              <option value="featured">Featured Curations</option>
              <option value="newest">Newest Arrivals</option>
              <option value="bestseller">Bestselling First</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Catalog Grid */}
      {filteredProducts.length === 0 ? (
        <div className="py-20 text-center bg-white border border-[#E9DFD2] rounded-xl p-8 space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#FAF7F2] flex items-center justify-center text-[#B97852]">
            <Search className="w-6 h-6 stroke-[1.5]" />
          </div>
          <h3 className="font-editorial text-xl font-semibold text-[#30251F]">
            No essentials match your current criteria
          </h3>
          <p className="text-xs text-[#30251F]/60 max-w-sm mx-auto">
            Try adjusting your search query, price filter, or selected living space.
          </p>
          <button
            onClick={clearFilters}
            className="inline-flex bg-[#1C1613] text-[#FAF7F2] text-xs uppercase tracking-widest px-6 py-3 rounded-lg font-semibold hover:bg-black transition-colors"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div
          className={cn(
            'grid gap-3 sm:gap-6 animate-fadeIn',
            mobileColumns === 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2',
            gridColumns === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
          )}
        >
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {/* Ergonomic Filter Bottom Sheet (Mobile) & Side Drawer (Desktop) */}
      {isFilterDrawerOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div
            onClick={() => setIsFilterDrawerOpen(false)}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-fadeIn"
          />
          <div className="fixed inset-x-0 bottom-0 sm:inset-y-0 sm:left-auto sm:right-0 flex justify-end max-w-full">
            <div className="w-full sm:max-w-xs max-h-[85vh] sm:max-h-full bg-white shadow-2xl p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col justify-between overflow-y-auto rounded-t-3xl sm:rounded-t-none sm:rounded-l-2xl animate-slideUp">
              {/* Mobile drag bar handle */}
              <div className="w-10 h-1 bg-[#E9DFD2] rounded-full mx-auto mb-3 sm:hidden flex-shrink-0" />
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-[#E9DFD2]">
                  <h3 className="font-editorial text-lg font-bold text-[#30251F]">
                    Refine Collection
                  </h3>
                  <button
                    onClick={() => setIsFilterDrawerOpen(false)}
                    className="p-1 text-[#30251F]/60 hover:text-[#30251F]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Categories */}
                <div className="space-y-2">
                  <h4 className="text-xs uppercase tracking-widest font-semibold text-[#B97852]">
                    Living Space
                  </h4>
                  <div className="space-y-1">
                    <button
                      onClick={() => setSelectedCategory('all')}
                      className={cn(
                        'block w-full text-left text-xs py-2 px-2.5 rounded transition-colors',
                        selectedCategory === 'all'
                          ? 'bg-[#FAF7F2] text-[#B97852] font-semibold'
                          : 'text-[#30251F]/80 hover:text-[#B97852]'
                      )}
                    >
                      All Collections ({PRODUCTS.length})
                    </button>
                    {CATEGORIES.map((cat) => {
                      const count = PRODUCTS.filter((p) => p.categorySlug === cat.slug).length;
                      return (
                        <button
                          key={cat.id}
                          onClick={() => setSelectedCategory(cat.slug)}
                          className={cn(
                            'block w-full text-left text-xs py-2 px-2.5 rounded transition-colors flex justify-between',
                            selectedCategory === cat.slug
                              ? 'bg-[#FAF7F2] text-[#B97852] font-semibold'
                              : 'text-[#30251F]/80 hover:text-[#B97852]'
                          )}
                        >
                          <span>{cat.name}</span>
                          <span className="text-[10px] text-[#30251F]/50">({count})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Price Range */}
                <div className="space-y-2 pt-4 border-t border-[#E9DFD2]">
                  <h4 className="text-xs uppercase tracking-widest font-semibold text-[#B97852]">
                    Price Budget
                  </h4>
                  <div className="space-y-1 text-xs">
                    {[
                      { id: 'all', label: 'All Budgets' },
                      { id: 'under-1500', label: 'Under ₹1,500' },
                      { id: '1500-3000', label: '₹1,500 - ₹3,000' },
                      { id: 'above-3000', label: 'Above ₹3,000' },
                    ].map((range) => (
                      <button
                        key={range.id}
                        onClick={() => setPriceRange(range.id)}
                        className={cn(
                          'block w-full text-left py-2 px-2.5 rounded transition-colors',
                          priceRange === range.id
                            ? 'bg-[#FAF7F2] text-[#B97852] font-semibold'
                            : 'text-[#30251F]/80 hover:text-[#B97852]'
                        )}
                      >
                        {range.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* In Stock Toggle */}
                <div className="pt-4 border-t border-[#E9DFD2] flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider font-medium text-[#30251F]">
                    In-Stock Items Only
                  </span>
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => setInStockOnly(e.target.checked)}
                    className="w-4 h-4 accent-[#C99A68] cursor-pointer"
                  />
                </div>
              </div>

              {/* Drawer Apply Button */}
              <div className="pt-6 border-t border-[#E9DFD2]">
                <button
                  onClick={() => setIsFilterDrawerOpen(false)}
                  className="w-full bg-[#1C1613] text-[#FAF7F2] text-xs uppercase tracking-widest font-semibold py-3.5 rounded-lg hover:bg-black transition-colors"
                >
                  View {filteredProducts.length} Results
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ShopAllPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-16 text-center text-xs text-[#30251F]/60 uppercase tracking-widest">
          Loading catalog...
        </div>
      }
    >
      <ShopCatalogContent />
    </Suspense>
  );
}
