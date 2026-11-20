import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { getCategoryBySlug, getProducts, getCategories } from '@/lib/data/catalog-service';
import { ProductCard } from '@/components/storefront/product-card';
import { Sparkles, ChevronRight, ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: 'Category Not Found | AESTHIQUE' };

  return {
    title: `${category.name} | AESTHIQUE`,
    description: category.description || `Explore our curated ${category.name} collection.`,
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  const [categoryProducts, allCategories] = await Promise.all([
    getProducts({ categorySlug: slug }),
    getCategories(),
  ]);

  const otherCategories = allCategories.filter((c) => c.slug !== slug);

  return (
    <div className="space-y-12 pb-16">
      {/* Category Hero Banner */}
      <section className="relative min-h-[38vh] sm:min-h-[44vh] flex items-center justify-center bg-[#1C1613] overflow-hidden">
        <div className="absolute inset-0 z-0">
          <Image
            src={
              category.imageUrl ||
              'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1600&q=80'
            }
            alt={category.name}
            fill
            priority
            className="object-cover object-center filter brightness-[0.72]"
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1C1613] via-[#1C1613]/55 to-transparent" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-4">
          {/* Breadcrumbs */}
          <div className="flex items-center justify-center gap-1.5 text-xs text-[#FAF7F2]/75 uppercase tracking-widest font-medium">
            <Link href="/" className="hover:text-[#C99A68] transition-colors">
              Home
            </Link>
            <ChevronRight className="w-3 h-3 text-[#C99A68]" />
            <Link href="/shop" className="hover:text-[#C99A68] transition-colors">
              Collections
            </Link>
            <ChevronRight className="w-3 h-3 text-[#C99A68]" />
            <span className="text-[#C99A68] font-semibold">{category.name}</span>
          </div>

          <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-bold text-[#FAF7F2] tracking-tight">
            {category.name}
          </h1>

          <p className="text-xs sm:text-sm text-[#FAF7F2]/90 max-w-xl mx-auto leading-relaxed">
            {category.description}
          </p>
        </div>
      </section>

      {/* Main Content Area */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Other Categories Chips Bar */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">
          <Link
            href="/shop"
            className="px-3.5 py-1.5 rounded-full text-xs uppercase tracking-wider font-semibold whitespace-nowrap bg-white border border-[#E9DFD2] text-[#30251F]/70 hover:text-[#30251F] hover:border-[#C99A68] flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>All Catalog</span>
          </Link>
          {otherCategories.slice(0, 7).map((cat) => (
            <Link
              key={cat.id}
              href={`/category/${cat.slug}`}
              className="px-3.5 py-1.5 rounded-full text-xs uppercase tracking-wider font-semibold whitespace-nowrap bg-white border border-[#E9DFD2] text-[#30251F]/70 hover:text-[#30251F] hover:border-[#C99A68] transition-colors"
            >
              {cat.name}
            </Link>
          ))}
        </div>

        {/* Count Bar */}
        <div className="flex justify-between items-center pb-3 border-b border-[#E9DFD2]">
          <div className="text-xs uppercase tracking-wider text-[#B97852] font-semibold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#C99A68]" />
            <span>Curated Pieces ({categoryProducts.length})</span>
          </div>
          <Link
            href="/shop"
            className="text-xs text-[#30251F]/70 hover:text-[#B97852] font-medium transition-colors"
          >
            Explore All Collections →
          </Link>
        </div>

        {/* Product Grid */}
        {categoryProducts.length === 0 ? (
          <div className="py-20 text-center bg-white border border-[#E9DFD2] rounded-xl p-8 space-y-4 max-w-lg mx-auto">
            <h3 className="font-editorial text-lg text-[#30251F] font-semibold">
              New releases arriving soon
            </h3>
            <p className="text-xs text-[#30251F]/60 max-w-sm mx-auto">
              Our studio artisans are currently crafting new pieces for this collection.
            </p>
            <Link
              href="/shop"
              className="inline-flex bg-[#1C1613] text-[#FAF7F2] text-xs uppercase tracking-widest px-6 py-3 rounded-lg font-semibold hover:bg-black transition-colors"
            >
              Browse Available Essentials
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 animate-fadeIn">
            {categoryProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
