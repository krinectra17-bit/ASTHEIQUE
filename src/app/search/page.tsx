import Link from 'next/link';
import { getProducts } from '@/lib/data/catalog-service';
import { ProductCard } from '@/components/storefront/product-card';
import { Search, Sparkles, ArrowRight } from 'lucide-react';

export const dynamic = 'force-dynamic';

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q } = await searchParams;
  const query = (q || '').trim();

  const allProducts = await getProducts({ limit: 50 });
  const results = query
    ? allProducts.filter(
        (p) =>
          p.name.toLowerCase().includes(query.toLowerCase()) ||
          p.categoryName?.toLowerCase().includes(query.toLowerCase()) ||
          p.shortDescription.toLowerCase().includes(query.toLowerCase()) ||
          p.sku.toLowerCase().includes(query.toLowerCase())
      )
    : [];

  const popularKeywords = ['Hello Kitty', 'Tumbler', 'Plush', 'Stationery', 'Bottle', 'Keychain', 'Gift'];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 space-y-10">
      {/* Search Header */}
      <div className="border-b border-[#F2D5DB] pb-6 space-y-3">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold">
          <Search className="w-3.5 h-3.5 text-[#C99A68]" />
          <span>Catalog Search</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#30251F]">
            {query ? `Results for “${query}”` : 'Search Cute Finds'}
          </h1>
          {query && (
            <p className="text-xs text-[#30251F]/70">
              Showing {results.length} matching item{results.length === 1 ? '' : 's'}
            </p>
          )}
        </div>

        {/* Popular Tags */}
        <div className="flex items-center gap-2 pt-2 flex-wrap">
          <span className="text-[11px] text-[#30251F]/60 font-medium mr-1">Popular:</span>
          {popularKeywords.map((kw) => (
            <Link
              key={kw}
              href={`/search?q=${encodeURIComponent(kw)}`}
              className={`text-xs px-3 py-1 rounded-full border transition-all ${
                query.toLowerCase() === kw.toLowerCase()
                  ? 'bg-[#30251F] text-[#FFF9F7] border-[#30251F]'
                  : 'bg-white border-[#F2D5DB] text-[#30251F]/80 hover:border-[#B97852] hover:text-[#30251F]'
              }`}
            >
              {kw}
            </Link>
          ))}
        </div>
      </div>

      {/* Results / Empty state */}
      {query && results.length === 0 ? (
        <div className="space-y-14">
          <div className="py-16 px-6 text-center bg-white border border-[#F2D5DB] rounded-3xl p-8 space-y-4 max-w-xl mx-auto shadow-sm">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#FFF5F7] flex items-center justify-center text-[#B97852]">
              <Search className="w-6 h-6 stroke-[1.5]" />
            </div>
            <h3 className="font-editorial text-2xl font-semibold text-[#30251F]">
              No cute finds matched &ldquo;{query}&rdquo;
            </h3>
            <p className="text-xs text-[#30251F]/60 leading-relaxed max-w-sm mx-auto">
              Check your spelling or explore our categories to discover plushies, drinkware, bags, and stationery.
            </p>
            <div className="pt-2">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 bg-[#A65E3E] text-white text-xs uppercase tracking-widest px-6 py-3 rounded-full font-semibold hover:bg-[#30251F] transition-colors"
              >
                <span>Browse All Collections</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="space-y-6 pt-4">
            <div className="flex items-center justify-between border-b border-[#F2D5DB] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#B97852]" />
                <h2 className="font-editorial text-xl font-bold text-[#30251F]">
                  Popular Picks
                </h2>
              </div>
              <Link
                href="/shop"
                className="text-xs uppercase tracking-wider text-[#B97852] font-semibold hover:text-[#30251F]"
              >
                View Full Shop
              </Link>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {allProducts.slice(0, 4).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </div>
      ) : !query ? (
        <div className="space-y-12">
          <div className="bg-[#FFF5F7] border border-[#F2D5DB] rounded-3xl p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-4">
            <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold">
              Explore Our Catalog
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#30251F]">
              Find Something Cute Today
            </h2>
            <p className="text-xs sm:text-sm text-[#30251F]/70 leading-relaxed max-w-md mx-auto">
              Type keywords above or browse our live collections synced straight from our catalog.
            </p>
          </div>

          <div className="space-y-6">
            <h2 className="font-editorial text-xl font-bold text-[#30251F] border-b border-[#F2D5DB] pb-3">
              All Available Items
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {allProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {results.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
