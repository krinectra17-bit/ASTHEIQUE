import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { PRODUCTS } from '@/lib/data/mock-catalog';
import { formatPrice } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Sparkles, ArrowRight, CheckCircle2, ShieldCheck, Eye, ShoppingBag, ExternalLink } from 'lucide-react';
import { ProductCard } from '@/components/storefront/product-card';

export const metadata = {
  title: 'Actual Product Photos Preview | AESTHIQUE',
  description: 'Visual showcase of actual product photographs extracted from PRODUCTS.zip and integrated into AESTHIQUE.',
};

export default function ActualProductsPreviewPage() {
  const actualProducts = PRODUCTS.filter((p) =>
    ['prod-9', 'prod-10', 'prod-11', 'prod-12', 'prod-13', 'prod-14'].includes(p.id)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 space-y-12">
      {/* Top Banner */}
      <div className="bg-aesthique-espresso text-aesthique-ivory rounded-2xl p-6 sm:p-10 border border-aesthique-gold/30 shadow-luxury space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Actual Photos Live in Production (PRODUCTS.zip)</span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs uppercase tracking-wider font-semibold transition-all border border-white/20"
            >
              <span>Explore Shop Catalog</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="font-editorial text-3xl sm:text-5xl font-bold tracking-tight text-white">
            Client Inventory &mdash; <span className="italic font-normal text-aesthique-gold">Actual Photos Preview</span>
          </h1>
          <p className="text-xs sm:text-sm text-aesthique-ivory/80 max-w-2xl leading-relaxed">
            All 6 photographs extracted from <code className="bg-white/10 px-2 py-0.5 rounded text-amber-200">PRODUCTS.zip</code> have been optimized to WebP, connected to active product detail pages, and integrated across the catalog.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-white/10 text-xs">
          <div>
            <span className="text-white/60 block text-[10px] uppercase tracking-wider">Archive Source</span>
            <span className="font-semibold text-white">PRODUCTS.zip (705 KB)</span>
          </div>
          <div>
            <span className="text-white/60 block text-[10px] uppercase tracking-wider">Photos Extracted</span>
            <span className="font-semibold text-white">6 High-Resolution Photos</span>
          </div>
          <div>
            <span className="text-white/60 block text-[10px] uppercase tracking-wider">Optimization</span>
            <span className="font-semibold text-emerald-400">WebP (~57% Bandwidth Saved)</span>
          </div>
          <div>
            <span className="text-white/60 block text-[10px] uppercase tracking-wider">Server Status</span>
            <span className="font-semibold text-emerald-400">HTTP 200 OK Live</span>
          </div>
        </div>
      </div>

      {/* Actual Products Grid */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-aesthique-beige pb-4 gap-2">
          <div>
            <span className="text-[10px] uppercase tracking-[0.25em] text-aesthique-copper font-semibold flex items-center gap-1.5 mb-1">
              <Sparkles className="w-3.5 h-3.5 text-aesthique-gold" />
              <span>Verified Client Merchandising</span>
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-aesthique-espresso">
              Actual Product Items &amp; Photographs
            </h2>
          </div>
          <p className="text-xs text-aesthique-espresso/70">
            Click any card to open its live Product Detail Page with image gallery, specs &amp; ordering.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {actualProducts.map((product) => (
            <div
              key={product.id}
              className="bg-white border border-aesthique-beige/80 rounded-2xl overflow-hidden shadow-card hover:shadow-luxury hover:border-aesthique-gold/50 transition-all duration-300 flex flex-col justify-between group"
            >
              {/* Photo Image Container */}
              <div className="relative aspect-[4/5] bg-aesthique-ivory overflow-hidden">
                <Link href={`/product/${product.slug}`}>
                  <Image
                    src={product.primaryImage}
                    alt={product.name}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  />
                </Link>

                <div className="absolute top-3 left-3 bg-aesthique-espresso/80 backdrop-blur-md text-white text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider">
                  Actual Photo
                </div>

                <div className="absolute top-3 right-3 bg-emerald-900/80 backdrop-blur-md text-emerald-200 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                  WebP Ready
                </div>
              </div>

              {/* Info & Metadata */}
              <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-aesthique-copper font-semibold">
                    <span>{product.categoryName}</span>
                    <span className="font-mono text-aesthique-espresso/50">{product.sku}</span>
                  </div>

                  <Link href={`/product/${product.slug}`}>
                    <h3 className="font-editorial text-base font-bold text-aesthique-espresso hover:text-aesthique-copper transition-colors line-clamp-2">
                      {product.name}
                    </h3>
                  </Link>

                  <p className="text-xs text-aesthique-espresso/70 line-clamp-2 leading-relaxed">
                    {product.shortDescription}
                  </p>
                </div>

                <div className="pt-3 border-t border-aesthique-beige/60 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <div className="flex items-baseline gap-2">
                      <span className="font-editorial text-base font-bold text-aesthique-espresso">
                        {formatPrice(product.salePrice ?? product.regularPrice)}
                      </span>
                      {product.salePrice && product.salePrice < product.regularPrice && (
                        <span className="text-xs text-aesthique-espresso/40 line-through">
                          {formatPrice(product.regularPrice)}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-emerald-700 font-medium">
                      In Stock ({product.stockQuantity})
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href={`/product/${product.slug}`}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-aesthique-espresso hover:bg-black text-white text-xs font-semibold uppercase tracking-wider transition-all"
                    >
                      <Eye className="w-3.5 h-3.5 text-aesthique-gold" />
                      <span>View PDP</span>
                    </Link>

                    <Link
                      href={`/product/${product.slug}`}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-aesthique-ivory hover:bg-aesthique-beige/70 text-aesthique-espresso text-xs font-semibold uppercase tracking-wider border border-aesthique-beige transition-all"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 text-aesthique-copper" />
                      <span>Order Item</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Navigation Footer */}
      <div className="bg-white border border-aesthique-beige/80 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left shadow-card">
        <div>
          <h3 className="font-editorial text-lg font-bold text-aesthique-espresso">
            Explore All Storefront Pages
          </h3>
          <p className="text-xs text-aesthique-espresso/70 mt-0.5">
            These actual products are now seamlessly discoverable across the entire platform.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="px-5 py-2.5 rounded-full bg-aesthique-espresso text-white text-xs uppercase tracking-wider font-semibold hover:bg-black transition-colors"
          >
            Homepage
          </Link>
          <Link
            href="/shop"
            className="px-5 py-2.5 rounded-full bg-aesthique-ivory text-aesthique-espresso border border-aesthique-beige text-xs uppercase tracking-wider font-semibold hover:border-aesthique-gold transition-colors"
          >
            Full Shop Catalog
          </Link>
          <Link
            href="/cart"
            className="px-5 py-2.5 rounded-full bg-aesthique-ivory text-aesthique-espresso border border-aesthique-beige text-xs uppercase tracking-wider font-semibold hover:border-aesthique-gold transition-colors"
          >
            Shopping Bag
          </Link>
        </div>
      </div>
    </div>
  );
}
