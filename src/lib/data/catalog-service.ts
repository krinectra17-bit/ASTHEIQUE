import { createClient } from '@/lib/supabase/client';
import { CATEGORIES, PRODUCTS, HOMEPAGE_BANNERS } from './mock-catalog';
import { Category, Product, ProductVariant, HomepageBanner } from '@/types';
import { extractVariantColorHex } from '@/lib/variants/presets';
import { SHIPPING_FREE_THRESHOLD, STANDARD_SHIPPING_FEE, DEFAULT_GST_RATE } from '@/lib/pricing/engine';

export interface PublicStoreSettings {
  storeName: string;
  tagline: string;
  supportPhone: string;
  supportEmail?: string;
  studioAddress?: string;
  instagramUrl?: string;
  instagramHandle?: string;
  freeShippingThreshold: number;
  standardShippingFee: number;
  currency: string;
  currencySymbol: string;
}

export const DEFAULT_PUBLIC_SETTINGS: PublicStoreSettings = {
  storeName: 'AESTHIQUE',
  tagline: 'The cutest things, just a click away',
  supportPhone: '7852030852',
  supportEmail: '',
  studioAddress: '',
  instagramUrl: '',
  instagramHandle: '',
  freeShippingThreshold: SHIPPING_FREE_THRESHOLD,
  standardShippingFee: STANDARD_SHIPPING_FEE,
  currency: 'INR',
  currencySymbol: '₹',
};

export async function getStorePublicSettings(): Promise<PublicStoreSettings> {
  const result: PublicStoreSettings = { ...DEFAULT_PUBLIC_SETTINGS };

  try {
    const supabase = createClient();
    const { data } = await supabase.from('store_settings').select('key, value');
    if (data && data.length > 0) {
      data.forEach((row: any) => {
        if (row.key === 'store_info' && row.value) {
          const val = row.value;
          result.storeName = val.store_name || result.storeName;
          const dbTagline = val.tagline;
          // Preserve updated tagline if DB still holds old placeholder string
          result.tagline =
            dbTagline && dbTagline !== 'Little Things, Better Living.'
              ? dbTagline
              : DEFAULT_PUBLIC_SETTINGS.tagline;
          const dbPhone = val.support_phone;
          result.supportPhone =
            dbPhone && dbPhone !== '+91 98710 24500'
              ? dbPhone
              : DEFAULT_PUBLIC_SETTINGS.supportPhone;
          if (val.support_email && val.support_email !== 'concierge@aesthique.com') {
            result.supportEmail = val.support_email;
          }
          if (val.studio_address) result.studioAddress = val.studio_address;
          if (val.instagram_url) result.instagramUrl = val.instagram_url;
          if (val.instagram_handle) result.instagramHandle = val.instagram_handle;
          result.currency = val.currency || result.currency;
          result.currencySymbol = val.currency_symbol || result.currencySymbol;
        }
        if (row.key === 'shipping_thresholds' && row.value) {
          const thr = Number(row.value.free_shipping_threshold);
          const fee = Number(row.value.standard_shipping_fee);
          if (!Number.isNaN(thr) && thr >= 0) {
            result.freeShippingThreshold = thr === 1999 ? SHIPPING_FREE_THRESHOLD : thr;
          }
          if (!Number.isNaN(fee) && fee >= 0) {
            result.standardShippingFee = fee;
          }
        }
      });
    }
  } catch {
    // Graceful fallback to defaults
  }

  return result;
}

export async function getPublicBanners(): Promise<HomepageBanner[]> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('homepage_banners')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true });

    if (!error && data && data.length > 0) {
      return data.map((b: any) => {
        const isLegacyHero =
          b.banner_type === 'hero' &&
          (b.title === 'Make Everyday Living Beautiful.' ||
            (typeof b.image_url === 'string' && b.image_url.includes('unsplash.com')));
        return {
          id: b.id,
          bannerType: b.banner_type,
          title: isLegacyHero ? 'Cute Finds, Happy Vibes!' : b.title,
          subtitle: isLegacyHero
            ? 'The cutest things, just a click away — discover plushies, pastel tumblers, stationery & gifts.'
            : b.subtitle,
          imageUrl: isLegacyHero ? '/brand/hero-cute.jpg' : b.image_url,
          linkUrl: b.link_url,
          buttonText: isLegacyHero ? 'Shop Now' : b.button_text,
          displayOrder: b.display_order,
          isActive: b.is_active,
        };
      });
    }
  } catch {
    // Fall through
  }
  return HOMEPAGE_BANNERS.filter((b) => b.isActive);
}

export interface ProductQueryOptions {
  search?: string;
  categorySlug?: string;
  subcategorySlug?: string;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  isFeatured?: boolean;
  isBestseller?: boolean;
  isNewArrival?: boolean;
  sortBy?: 'featured' | 'price-low' | 'price-high' | 'newest' | 'bestseller' | 'rating';
  page?: number;
  limit?: number;
}

export interface PaginatedProductsResult {
  products: Product[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getCategories(): Promise<Category[]> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true });

    if (error || !data || data.length === 0) {
      return CATEGORIES;
    }

    const LEGACY_CATEGORY_IMAGE_MAP: Record<string, string> = {
      'home-and-living': '/categories/home-and-living.jpg',
      'kitchen-essentials': '/categories/kitchen-essentials.jpg',
      'home-decor': '/categories/home-decor.jpg',
      'personal-care': '/categories/personal-care.jpg',
      'beauty-and-wellness': '/categories/beauty-and-wellness.jpg',
      'lifestyle-accessories': '/categories/lifestyle-accessories.jpg',
      'storage-and-organisation': '/categories/storage-and-organisation.jpg',
      'daily-essentials': '/categories/daily-essentials.jpg',
      'travel-essentials': '/categories/travel-essentials.jpg',
      'gifts-and-collections': '/categories/gifts-and-collections.jpg',
    };

    return data.map((c: any) => {
      const legacyReplacement = LEGACY_CATEGORY_IMAGE_MAP[c.slug];
      const useCuratedPastel =
        legacyReplacement &&
        (!c.image_url ||
          (typeof c.image_url === 'string' && c.image_url.includes('unsplash.com')));
      return {
        id: c.id,
        parentId: c.parent_id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        imageUrl: useCuratedPastel ? legacyReplacement : c.image_url,
        displayOrder: c.display_order,
        isActive: c.is_active,
      };
    });
  } catch {
    return CATEGORIES;
  }
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const categories = await getCategories();
  return categories.find((c) => c.slug === slug) || null;
}

export async function getSubcategories(parentId: string): Promise<Category[]> {
  const categories = await getCategories();
  return categories.filter((c) => c.parentId === parentId);
}

/**
 * Enhanced product fetching with full-text search, filters, sorting and pagination
 */
export async function getPaginatedProducts(
  options: ProductQueryOptions = {}
): Promise<PaginatedProductsResult> {
  const page = Math.max(1, options.page || 1);
  const limit = Math.max(1, Math.min(100, options.limit || 24));

  try {
    const supabase = createClient();
    let query = supabase
      .from('products')
      .select(
        '*, categories(id, name, slug), product_images(image_url, is_primary, display_order), product_variants(*), inventory(*)',
        { count: 'exact' }
      )
      .eq('is_active', true);

    if (options.isFeatured) query = query.eq('is_featured', true);
    if (options.isBestseller) query = query.eq('is_bestseller', true);
    if (options.isNewArrival) query = query.eq('is_new_arrival', true);
    if (options.minPrice !== undefined) query = query.gte('regular_price', options.minPrice);
    if (options.maxPrice !== undefined) query = query.lte('regular_price', options.maxPrice);

    if (options.search && options.search.trim()) {
      const term = `%${options.search.trim()}%`;
      query = query.or(`name.ilike.${term},short_description.ilike.${term},sku.ilike.${term}`);
    }

    // Sort order
    switch (options.sortBy) {
      case 'price-low':
        query = query.order('regular_price', { ascending: true });
        break;
      case 'price-high':
        query = query.order('regular_price', { ascending: false });
        break;
      case 'newest':
        query = query.order('created_at', { ascending: false });
        break;
      case 'bestseller':
        query = query.order('is_bestseller', { ascending: false }).order('created_at', { ascending: false });
        break;
      default:
        query = query.order('is_featured', { ascending: false }).order('created_at', { ascending: false });
    }

    // Pagination
    const from = (page - 1) * limit;
    const to = from + limit - 1;
    query = query.range(from, to);

    const { data, count, error } = await query;

    if (error || !data || data.length === 0) {
      // Fallback to in-memory filter
      return filterMockProducts(options, page, limit);
    }

    // Filter by categorySlug if requested
    let filteredRows = data;
    if (options.categorySlug && options.categorySlug !== 'all') {
      filteredRows = data.filter((p: any) => p.categories?.slug === options.categorySlug);
    }

    const mappedProducts: Product[] = filteredRows.map((p: any) => {
      const primaryImg =
        p.product_images?.find((img: any) => img.is_primary)?.image_url ||
        p.product_images?.[0]?.image_url ||
        '/products/actual/webp/hello-kitty-tutu-plush.webp';

      const gallery = (p.product_images || [])
        .sort((a: any, b: any) => a.display_order - b.display_order)
        .map((img: any) => img.image_url);

      const baseInventory = p.inventory?.find((inv: any) => !inv.variant_id);
      const availableStock = baseInventory
        ? Math.max(0, baseInventory.stock_quantity - baseInventory.reserved_quantity)
        : 25;

      const variants: ProductVariant[] = (p.product_variants || [])
        .filter((v: any) => v.is_active !== false)
        .map((v: any) => {
          const vInv = p.inventory?.find((inv: any) => inv.variant_id === v.id);
          const vStock = vInv
            ? Math.max(0, vInv.stock_quantity - vInv.reserved_quantity)
            : availableStock;

          return {
            id: v.id,
            productId: v.product_id,
            sku: v.sku,
            name: v.name,
            variantType: v.variant_type || 'Style',
            variantValue: v.variant_value,
            hexCode: v.variant_type === 'Color' ? extractVariantColorHex(v) : null,
            priceAdjustment: Number(v.price_adjustment || 0),
            imageUrl: v.image_url,
            isActive: v.is_active,
            stockQuantity: vStock,
          };
        });

      const gstFromSpecs = Array.isArray(p.specifications)
        ? p.specifications.find((s: any) => s?.label === 'GST Rate')?.value
        : undefined;
      const parsedSpecGst = gstFromSpecs ? Number(String(gstFromSpecs).replace(/[^0-9.]/g, '')) : NaN;
      const gstRate =
        p.gst_rate !== undefined && p.gst_rate !== null
          ? Number(p.gst_rate)
          : !Number.isNaN(parsedSpecGst)
            ? parsedSpecGst
            : DEFAULT_GST_RATE;

      return {
        id: p.id,
        categoryId: p.category_id,
        categoryName: p.categories?.name,
        categorySlug: p.categories?.slug,
        name: p.name,
        slug: p.slug,
        sku: p.sku,
        shortDescription: p.short_description || '',
        fullDescription: p.full_description || '',
        regularPrice: Number(p.regular_price),
        salePrice: p.sale_price ? Number(p.sale_price) : null,
        gstRate,
        weightInGrams: p.weight_in_grams,
        dimensionsCm: p.dimensions_cm || { length: 10, breadth: 10, height: 10 },
        specifications: p.specifications || [],
        careInstructions: p.care_instructions,
        isFeatured: p.is_featured,
        isBestseller: p.is_bestseller,
        isNewArrival: p.is_new_arrival,
        isActive: p.is_active,
        stockQuantity: availableStock,
        lowStockThreshold: baseInventory?.low_stock_threshold || 5,
        primaryImage: primaryImg,
        galleryImages: gallery.length > 0 ? gallery : [primaryImg],
        variants,
        rating: 4.9,
        reviewCount: 28,
        createdAt: p.created_at,
        updatedAt: p.updated_at,
      };
    });

    const total = options.categorySlug && options.categorySlug !== 'all'
      ? mappedProducts.length
      : count || mappedProducts.length;

    return {
      products: mappedProducts,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  } catch {
    return filterMockProducts(options, page, limit);
  }
}

/**
 * Backward-compatible product list retrieval
 */
export async function getProducts(options?: ProductQueryOptions): Promise<Product[]> {
  const result = await getPaginatedProducts(options);
  return result.products;
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('products')
      .select(
        '*, categories(id, name, slug), product_images(image_url, is_primary, display_order), product_variants(*), inventory(*)'
      )
      .eq('slug', slug)
      .eq('is_active', true)
      .single();

    if (error || !data) {
      return PRODUCTS.find((p) => p.slug === slug) || null;
    }

    const primaryImg =
      data.product_images?.find((img: any) => img.is_primary)?.image_url ||
      data.product_images?.[0]?.image_url ||
      'https://images.unsplash.com/photo-1616046229478-9901c5536a45?auto=format&fit=crop&w=1000&q=80';

    const gallery = (data.product_images || [])
      .sort((a: any, b: any) => a.display_order - b.display_order)
      .map((img: any) => img.image_url);

    const baseInventory = data.inventory?.find((inv: any) => !inv.variant_id);
    const availableStock = baseInventory
      ? Math.max(0, baseInventory.stock_quantity - baseInventory.reserved_quantity)
      : 25;

    const variants: ProductVariant[] = (data.product_variants || [])
      .filter((v: any) => v.is_active !== false)
      .map((v: any) => {
        const vInv = data.inventory?.find((inv: any) => inv.variant_id === v.id);
        return {
          id: v.id,
          productId: v.product_id,
          sku: v.sku,
          name: v.name,
          variantType: v.variant_type || 'Style',
          variantValue: v.variant_value,
          hexCode: v.variant_type === 'Color' ? extractVariantColorHex(v) : null,
          priceAdjustment: Number(v.price_adjustment || 0),
          imageUrl: v.image_url,
          isActive: v.is_active,
          stockQuantity: vInv
            ? Math.max(0, vInv.stock_quantity - vInv.reserved_quantity)
            : availableStock,
        };
      });

    const gstFromSpecs = Array.isArray(data.specifications)
      ? data.specifications.find((s: any) => s?.label === 'GST Rate')?.value
      : undefined;
    const parsedSpecGst = gstFromSpecs ? Number(String(gstFromSpecs).replace(/[^0-9.]/g, '')) : NaN;
    const gstRate =
      data.gst_rate !== undefined && data.gst_rate !== null
        ? Number(data.gst_rate)
        : !Number.isNaN(parsedSpecGst)
          ? parsedSpecGst
          : DEFAULT_GST_RATE;

    return {
      id: data.id,
      categoryId: data.category_id,
      categoryName: data.categories?.name,
      categorySlug: data.categories?.slug,
      name: data.name,
      slug: data.slug,
      sku: data.sku,
      shortDescription: data.short_description || '',
      fullDescription: data.full_description || '',
      regularPrice: Number(data.regular_price),
      salePrice: data.sale_price ? Number(data.sale_price) : null,
      gstRate,
      weightInGrams: data.weight_in_grams,
      dimensionsCm: data.dimensions_cm || { length: 10, breadth: 10, height: 10 },
      specifications: data.specifications || [],
      careInstructions: data.care_instructions,
      isFeatured: data.is_featured,
      isBestseller: data.is_bestseller,
      isNewArrival: data.is_new_arrival,
      isActive: data.is_active,
      stockQuantity: availableStock,
      lowStockThreshold: baseInventory?.low_stock_threshold || 5,
      primaryImage: primaryImg,
      galleryImages: gallery.length > 0 ? gallery : [primaryImg],
      variants,
      rating: 4.9,
      reviewCount: 28,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  } catch {
    return PRODUCTS.find((p) => p.slug === slug) || null;
  }
}

/**
 * Helper to filter mock catalog in memory
 */
function filterMockProducts(
  options: ProductQueryOptions,
  page: number,
  limit: number
): PaginatedProductsResult {
  let filtered = [...PRODUCTS];

  if (options.categorySlug && options.categorySlug !== 'all') {
    filtered = filtered.filter((p) => p.categorySlug === options.categorySlug);
  }
  if (options.isFeatured) {
    filtered = filtered.filter((p) => p.isFeatured);
  }
  if (options.isBestseller) {
    filtered = filtered.filter((p) => p.isBestseller);
  }
  if (options.isNewArrival) {
    filtered = filtered.filter((p) => p.isNewArrival);
  }
  if (options.minPrice !== undefined) {
    filtered = filtered.filter((p) => (p.salePrice ?? p.regularPrice) >= options.minPrice!);
  }
  if (options.maxPrice !== undefined) {
    filtered = filtered.filter((p) => (p.salePrice ?? p.regularPrice) <= options.maxPrice!);
  }
  if (options.inStockOnly) {
    filtered = filtered.filter((p) => p.stockQuantity > 0);
  }
  if (options.search && options.search.trim()) {
    const q = options.search.toLowerCase().trim();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.fullDescription.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
    );
  }

  // Sort
  switch (options.sortBy) {
    case 'price-low':
      filtered.sort((a, b) => (a.salePrice ?? a.regularPrice) - (b.salePrice ?? b.regularPrice));
      break;
    case 'price-high':
      filtered.sort((a, b) => (b.salePrice ?? b.regularPrice) - (a.salePrice ?? a.regularPrice));
      break;
    case 'bestseller':
      filtered.sort((a, b) => (b.isBestseller ? 1 : 0) - (a.isBestseller ? 1 : 0));
      break;
    case 'newest':
      filtered.sort((a, b) => (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0));
      break;
    default:
      // featured
      filtered.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
  }

  const total = filtered.length;
  const from = (page - 1) * limit;
  const paginated = filtered.slice(from, from + limit);

  return {
    products: paginated,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}
