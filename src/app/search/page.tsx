import Link from 'next/link';
import { PRODUCTS } from '@/lib/data/mock-catalog';
import { ProductCard } from '@/components/storefront/product-card';
import { Search, Sparkles, SlidersHorizontal, ArrowRight } from 'lucide-react';

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q } = await searchParams;
  const query = (q || '').trim();

  const results = query
    ? PRODUCTS.filter(
        (p) =>
          p.name.toLowerCase().includes(query.toLowerCase()) ||
          p.categoryName?.toLowerCase().includes(query.toLowerCase()) ||
          p.shortDescription.toLowerCase().includes(query.toLowerCase()) ||
          p.sku.toLowerCase().includes(query.toLowerCase())
      )
    : [];

  const popularKeywords = ['Ceramics', 'Vase', 'Linen', 'Candle', 'Brass', 'Match Striker', 'Tray', 'Tea'];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 space-y-10">
      {/* Search Header */}
      <div className="border-b border-aesthique-beige pb-6 space-y-3">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-aesthique-copper font-semibold">
          <Search className="w-3.5 h-3.5 text-aesthique-gold" />
          <span>Curated Studio Search</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-aesthique-espresso">
            {query ? `Results for “${query}”` : 'Search the Collection'}
          </h1>
          {query && (
            <p className="text-xs text-aesthique-espresso/70">
              Showing {results.length} matching piece{results.length === 1 ? '' : 's'}
            </p>
          )}
        </div>

        {/* Popular Tags */}
        <div className="flex items-center gap-2 pt-2 flex-wrap">
          <span className="text-[11px] text-aesthique-espresso/50 font-medium mr-1">Trending:</span>
          {popularKeywords.map((kw) => (
            <Link
              key={kw}
              href={`/search?q=${encodeURIComponent(kw)}`}
              className={`text-xs px-3 py-1 rounded-full border transition-all ${
                query.toLowerCase() === kw.toLowerCase()
                  ? 'bg-aesthique-espresso text-aesthique-ivory border-aesthique-espresso'
                  : 'bg-white border-aesthique-beige text-aesthique-espresso/80 hover:border-aesthique-gold hover:text-aesthique-espresso'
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
          <div className="py-16 px-6 text-center bg-white border border-aesthique-beige/80 rounded-2xl p-8 space-y-4 max-w-xl mx-auto shadow-sm">
            <div className="w-14 h-14 mx-auto rounded-full bg-aesthique-ivory flex items-center justify-center text-aesthique-copper">
              <Search className="w-6 h-6 stroke-[1.5]" />
            </div>
            <h3 className="font-editorial text-2xl font-semibold text-aesthique-espresso">
              No essentials found for &ldquo;{query}&rdquo;
            </h3>
            <p className="text-xs text-aesthique-espresso/60 leading-relaxed max-w-sm mx-auto">
              We recommend checking your spelling or exploring our core categories such as Stoneware, Bath, or Home Scents.
            </p>
            <div className="pt-2">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 bg-aesthique-espresso text-aesthique-ivory text-xs uppercase tracking-widest px-6 py-3 rounded-full font-semibold hover:bg-black transition-colors"
              >
                <span>Browse All Collections</span>
                <ArrowRight className="w-3.5 h-3.5 text-aesthique-gold" />
              </Link>
            </div>
          </div>

          {/* Fallback discovery */}
          <div className="space-y-6 pt-4">
            <div className="flex items-center justify-between border-b border-aesthique-beige/60 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-aesthique-gold" />
                <h2 className="font-editorial text-xl font-bold text-aesthique-espresso">
                  Explore Studio Bestsellers
                </h2>
              </div>
              <Link
                href="/shop"
                className="text-xs uppercase tracking-wider text-aesthique-copper font-semibold hover:text-aesthique-espresso"
              >
                View Full Shop
              </Link>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {PRODUCTS.slice(0, 4).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </div>
      ) : !query ? (
        <div className="space-y-12">
          <div className="bg-aesthique-ivory/60 border border-aesthique-beige/80 rounded-2xl p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-4">
            <span className="text-[10px] uppercase tracking-[0.25em] text-aesthique-copper font-semibold">
              Explore Our Living Archives
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-aesthique-espresso">
              Find Objects for Daily Rituals
            </h2>
            <p className="text-xs sm:text-sm text-aesthique-espresso/70 leading-relaxed max-w-md mx-auto">
              Type keywords above or browse curated selections handcrafted by artisans across India.
            </p>
          </div>

          <div className="space-y-6">
            <h2 className="font-editorial text-xl font-bold text-aesthique-espresso border-b border-aesthique-beige/60 pb-3">
              All Available Essentials
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {PRODUCTS.map((product) => (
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
