'use client';

import React, { useState, useMemo, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CATEGORIES, PRODUCTS } from '@/lib/data/mock-catalog';
import { Category, Product } from '@/types';
import { ProductCard } from '@/components/storefront/product-card';
import {
  SlidersHorizontal,
  X,
  Sparkles,
  Search,
  Grid3X3,
  Grid2X2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

function ShopCatalogContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';
  const initialSearch = searchParams.get('search') || searchParams.get('q') || '';
  const initialSort = searchParams.get('sort') || 'featured';
  const initialMaxPrice = searchParams.get('maxPrice');

  const [allProducts, setAllProducts] = useState<Product[]>(PRODUCTS);
  const [allCategories, setAllCategories] = useState<Category[]>(CATEGORIES);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [searchQuery, setSearchQuery] = useState<string>(initialSearch);
  const [priceRange, setPriceRange] = useState<string>(
    initialMaxPrice === '499' ? 'under-499' : 'all'
  );
  const [sortBy, setSortBy] = useState<string>(initialSort);
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [gridColumns, setGridColumns] = useState<3 | 4>(4);
  const [mobileColumns, setMobileColumns] = useState<1 | 2>(2);

  useEffect(() => {
    fetch('/api/products?limit=100')
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && Array.isArray(d.data)) setAllProducts(d.data);
      })
      .catch(() => {});

    fetch('/api/categories')
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && Array.isArray(d.data)) setAllCategories(d.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    document.body.style.overflow = isFilterDrawerOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isFilterDrawerOpen]);

  const filteredProducts = useMemo(() => {
    return allProducts
      .filter((p) => {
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

        if (selectedCategory !== 'all' && p.categorySlug !== selectedCategory) {
          return false;
        }

        const effectivePrice = p.salePrice ?? p.regularPrice;
        if (priceRange === 'under-499' && effectivePrice > 499) return false;
        if (priceRange === 'under-999' && effectivePrice > 999) return false;
        if (priceRange === '1000-2000' && (effectivePrice < 1000 || effectivePrice > 2000))
          return false;
        if (priceRange === 'above-2000' && effectivePrice <= 2000) return false;

        if (inStockOnly && p.stockQuantity <= 0) return false;

        return true;
      })
      .sort((a, b) => {
        const priceA = a.salePrice ?? a.regularPrice;
        const priceB = b.salePrice ?? b.regularPrice;

        if (sortBy === 'price-low') return priceA - priceB;
        if (sortBy === 'price-high') return priceB - priceA;
        if (sortBy === 'bestseller') return (b.isBestseller ? 1 : 0) - (a.isBestseller ? 1 : 0);
        if (sortBy === 'newest') return (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0);
        return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
      });
  }, [allProducts, selectedCategory, searchQuery, priceRange, sortBy, inStockOnly]);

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

  const currentCategoryObj = allCategories.find((c) => c.slug === selectedCategory);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-7">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#FFF0F3] via-[#FCEAF0] to-[#FFF6F2] rounded-3xl border border-[#F3DCE3] p-6 sm:p-8 space-y-2">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-[#9C573A] font-semibold">
          <Sparkles className="w-3.5 h-3.5 text-[#E86487]" />
          <span>The cutest things, just a click away</span>
        </div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#30251F]">
          {selectedCategory === 'all'
            ? 'Shop All Cute Finds'
            : currentCategoryObj?.name || 'Collection'}
        </h1>
        <p className="text-xs sm:text-sm text-[#30251F]/75 max-w-2xl leading-relaxed">
          {selectedCategory === 'all'
            ? 'Explore plushies, pastel drinkware, stationery, bags & heartfelt gifts — with free delivery on orders above ₹999.'
            : currentCategoryObj?.description || 'Cute, trendy & everyday essentials selected for your daily joy.'}
        </p>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 no-scrollbar pb-1">
        <button
          onClick={() => setSelectedCategory('all')}
          className={cn(
            'min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all flex-shrink-0 snap-start',
            selectedCategory === 'all'
              ? 'bg-[#9C573A] text-white shadow-sm'
              : 'bg-white border border-[#F2D5DB] text-[#30251F]/80 hover:border-[#9C573A]'
          )}
        >
          All ({allProducts.length})
        </button>
        {allCategories.map((cat) => {
          const count = allProducts.filter((p) => p.categorySlug === cat.slug).length;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.slug)}
              className={cn(
                'min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all flex-shrink-0 snap-start',
                selectedCategory === cat.slug
                  ? 'bg-[#9C573A] text-white shadow-sm'
                  : 'bg-white border border-[#F2D5DB] text-[#30251F]/80 hover:border-[#9C573A]'
              )}
            >
              {cat.name} {count > 0 && `(${count})`}
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-[#F2D5DB] shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center flex-wrap gap-2">
          <button
            onClick={() => setIsFilterDrawerOpen(true)}
            className="min-h-[40px] inline-flex items-center gap-2 bg-[#FFF5F7] border border-[#F2D5DB] px-4 py-2 rounded-full text-xs font-semibold text-[#30251F] hover:border-[#9C573A] transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#9C573A]" />
            <span>Filter</span>
            {activeFiltersCount > 0 && (
              <span className="w-4 h-4 bg-[#E86487] text-white rounded-full text-[9px] flex items-center justify-center font-bold">
                {activeFiltersCount}
              </span>
            )}
          </button>

          {selectedCategory !== 'all' && (
            <span className="inline-flex items-center gap-1.5 bg-[#FFF5F7] text-[#30251F] text-[11px] px-3 py-1 rounded-full border border-[#F2D5DB]">
              <span>{currentCategoryObj?.name}</span>
              <button onClick={() => setSelectedCategory('all')} className="hover:text-rose-700">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {priceRange !== 'all' && (
            <span className="inline-flex items-center gap-1.5 bg-[#FFF5F7] text-[#30251F] text-[11px] px-3 py-1 rounded-full border border-[#F2D5DB]">
              <span>
                {priceRange === 'under-499'
                  ? 'Under ₹499'
                  : priceRange === 'under-999'
                  ? 'Under ₹999'
                  : priceRange === '1000-2000'
                  ? '₹1,000 - ₹2,000'
                  : 'Above ₹2,000'}
              </span>
              <button onClick={() => setPriceRange('all')} className="hover:text-rose-700">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {inStockOnly && (
            <span className="inline-flex items-center gap-1.5 bg-[#FFF5F7] text-[#30251F] text-[11px] px-3 py-1 rounded-full border border-[#F2D5DB]">
              <span>In-Stock Only</span>
              <button onClick={() => setInStockOnly(false)} className="hover:text-rose-700">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {activeFiltersCount > 0 && (
            <button
              onClick={clearFilters}
              className="text-xs text-[#9C573A] hover:underline font-semibold ml-1"
            >
              Clear All
            </button>
          )}
        </div>

        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#30251F]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search cute finds..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[40px] bg-[#FFF9F7] border border-[#F2D5DB] rounded-full pl-9 pr-9 py-2 text-base sm:text-xs text-[#30251F] placeholder:text-[#30251F]/40 focus:outline-none focus:border-[#9C573A]"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#30251F]/40 hover:text-[#30251F]"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2.5 text-xs">
          <span className="text-[#30251F]/65 hidden lg:inline">
            Showing <strong className="text-[#30251F]">{filteredProducts.length}</strong> items
          </span>

          <div className="flex sm:hidden items-center border border-[#F2D5DB] rounded-full p-0.5 bg-[#FFF5F7]">
            <button
              onClick={() => setMobileColumns(1)}
              className={cn(
                'min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-full text-[10px] font-bold',
                mobileColumns === 1 ? 'bg-white shadow-xs text-[#30251F]' : 'text-[#30251F]/40'
              )}
            >
              1×
            </button>
            <button
              onClick={() => setMobileColumns(2)}
              className={cn(
                'min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-full text-[10px] font-bold',
                mobileColumns === 2 ? 'bg-white shadow-xs text-[#30251F]' : 'text-[#30251F]/40'
              )}
            >
              2×
            </button>
          </div>

          <div className="hidden sm:flex items-center border border-[#F2D5DB] rounded-full p-0.5 bg-[#FFF5F7]">
            <button
              onClick={() => setGridColumns(3)}
              className={cn(
                'p-1.5 rounded-full transition-colors',
                gridColumns === 3 ? 'bg-white shadow-xs text-[#30251F]' : 'text-[#30251F]/40'
              )}
              title="3 Columns"
            >
              <Grid2X2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setGridColumns(4)}
              className={cn(
                'p-1.5 rounded-full transition-colors',
                gridColumns === 4 ? 'bg-white shadow-xs text-[#30251F]' : 'text-[#30251F]/40'
              )}
              title="4 Columns"
            >
              <Grid3X3 className="w-3.5 h-3.5" />
            </button>
          </div>

          <select
            id="sortSelect"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full sm:w-auto min-h-[40px] bg-[#FFF9F7] border border-[#F2D5DB] rounded-full px-3.5 py-2 text-base sm:text-xs text-[#30251F] font-semibold focus:outline-none focus:border-[#9C573A]"
          >
            <option value="featured">Featured Picks</option>
            <option value="newest">New Arrivals</option>
            <option value="bestseller">Bestsellers</option>
            <option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="py-20 text-center bg-white border border-[#F2D5DB] rounded-3xl p-8 space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#FFF0F3] flex items-center justify-center text-[#9C573A]">
            <Search className="w-6 h-6" />
          </div>
          <h3 className="font-editorial text-xl font-semibold text-[#30251F]">
            No items match your current filters
          </h3>
          <p className="text-xs text-[#30251F]/60 max-w-sm mx-auto">
            Clear filters or browse another category to explore all our available products.
          </p>
          <button
            onClick={clearFilters}
            className="inline-flex bg-[#9C573A] text-white text-xs uppercase tracking-widest px-6 py-3 rounded-full font-semibold hover:bg-[#30251F] transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div
          className={cn(
            'grid gap-3.5 sm:gap-5 animate-fadeIn',
            mobileColumns === 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2',
            gridColumns === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
          )}
        >
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {/* Filter Drawer */}
      {isFilterDrawerOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div
            onClick={() => setIsFilterDrawerOpen(false)}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-fadeIn"
          />
          <div className="fixed inset-x-0 bottom-0 sm:inset-y-0 sm:left-auto sm:right-0 flex justify-end max-w-full">
            <div className="w-full sm:max-w-xs max-h-[85vh] sm:max-h-full bg-white shadow-2xl p-5 sm:p-6 flex flex-col justify-between overflow-y-auto rounded-t-3xl sm:rounded-t-none sm:rounded-l-3xl animate-slideUp">
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-[#F2D5DB]">
                  <h3 className="font-editorial text-lg font-bold text-[#30251F]">
                    Filter Collection
                  </h3>
                  <button
                    onClick={() => setIsFilterDrawerOpen(false)}
                    className="p-1 text-[#30251F]/60 hover:text-[#30251F]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs uppercase tracking-widest font-semibold text-[#9C573A]">
                    Category
                  </h4>
                  <div className="space-y-1">
                    <button
                      onClick={() => setSelectedCategory('all')}
                      className={cn(
                        'block w-full text-left text-xs py-2 px-3 rounded-xl transition-colors',
                        selectedCategory === 'all'
                          ? 'bg-[#FFF0F3] text-[#9C573A] font-semibold'
                          : 'text-[#30251F]/80 hover:bg-[#FFF9F7]'
                      )}
                    >
                      All Items ({allProducts.length})
                    </button>
                    {allCategories.map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => setSelectedCategory(cat.slug)}
                        className={cn(
                          'block w-full text-left text-xs py-2 px-3 rounded-xl transition-colors flex justify-between',
                          selectedCategory === cat.slug
                            ? 'bg-[#FFF0F3] text-[#9C573A] font-semibold'
                            : 'text-[#30251F]/80 hover:bg-[#FFF9F7]'
                        )}
                      >
                        <span>{cat.name}</span>
                        <span className="text-[10px] text-[#30251F]/50">
                          ({allProducts.filter((p) => p.categorySlug === cat.slug).length})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-4 border-t border-[#F2D5DB]">
                  <h4 className="text-xs uppercase tracking-widest font-semibold text-[#9C573A]">
                    Price Budget
                  </h4>
                  <div className="space-y-1 text-xs">
                    {[
                      { id: 'all', label: 'All Prices' },
                      { id: 'under-499', label: 'Gifts Under ₹499' },
                      { id: 'under-999', label: 'Under ₹999' },
                      { id: '1000-2000', label: '₹1,000 - ₹2,000' },
                      { id: 'above-2000', label: 'Above ₹2,000' },
                    ].map((range) => (
                      <button
                        key={range.id}
                        onClick={() => setPriceRange(range.id)}
                        className={cn(
                          'block w-full text-left py-2 px-3 rounded-xl transition-colors',
                          priceRange === range.id
                            ? 'bg-[#FFF0F3] text-[#9C573A] font-semibold'
                            : 'text-[#30251F]/80 hover:bg-[#FFF9F7]'
                        )}
                      >
                        {range.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-[#F2D5DB] flex items-center justify-between">
                  <span className="text-xs font-medium text-[#30251F]">In-Stock Items Only</span>
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => setInStockOnly(e.target.checked)}
                    className="w-4 h-4 accent-[#9C573A] cursor-pointer"
                  />
                </div>
              </div>

              <div className="pt-6 border-t border-[#F2D5DB]">
                <button
                  onClick={() => setIsFilterDrawerOpen(false)}
                  className="w-full bg-[#9C573A] text-white text-xs uppercase tracking-widest font-semibold py-3.5 rounded-full hover:bg-[#30251F] transition-colors"
                >
                  Show {filteredProducts.length} Items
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
