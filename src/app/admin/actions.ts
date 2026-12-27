'use server';

import { cookies, headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import { getAdminClient } from '@/lib/supabase/admin';
import { localOrdersStore } from '@/lib/checkout/service';
import { adjustStock } from '@/lib/inventory/service';
import { Product, ProductVariant, Order, Coupon, ProductReview } from '@/types';
import {
  encodeColorVariantName,
  extractVariantColorHex,
  normalizeHexCode,
} from '@/lib/variants/presets';
import {
  SHIPPING_FREE_THRESHOLD,
  STANDARD_SHIPPING_FEE,
  DEFAULT_GST_RATE,
  calculateItemInclusiveTax,
} from '@/lib/pricing/engine';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_DURATION_MS,
  verifyAdminSessionToken,
  createAdminSessionToken,
  checkLoginRateLimit,
  recordFailedLoginAttempt,
  clearLoginRateLimit,
  verifyAdminPassword,
} from '@/lib/admin/auth';

// Standard public client for querying public catalog & RPCs without service-role key
function getPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://tdvuvvrootrfrmjmwvbv.supabase.co';
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_2HevP9n7xzlhK3xqD0PZeg_Ge0jS76D';
  return createClient(url, key);
}

const DEFAULT_FALLBACK_IMAGE = '/products/actual/webp/hello-kitty-tutu-plush.webp';

function isConnectivityErrorMessage(msg?: string): boolean {
  if (!msg) return false;
  const lower = msg.toLowerCase();
  return (
    lower.includes('fetch failed') ||
    lower.includes('enotfound') ||
    lower.includes('econnrefused') ||
    lower.includes('network') ||
    lower.includes('timed out')
  );
}

function safeRevalidate(paths: string[]) {
  try {
    for (const path of paths) {
      revalidatePath(path);
    }
  } catch {
    // Safe when called in standalone scripts outside Next.js HTTP context
  }
}

function extractProductGstRate(p: any): number {
  if (p?.gst_rate !== undefined && p?.gst_rate !== null) {
    const num = Number(p.gst_rate);
    if (!Number.isNaN(num) && num >= 0 && num <= 28) return num;
  }
  if (Array.isArray(p?.specifications)) {
    const spec = p.specifications.find((s: any) => s?.label === 'GST Rate');
    if (spec?.value !== undefined) {
      const parsed = Number(String(spec.value).replace(/[^0-9.]/g, ''));
      if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 28) return parsed;
    }
  }
  return DEFAULT_GST_RATE;
}

// ====================================================================
// 1. ADMIN AUTHENTICATION & SESSION MANAGEMENT
// ====================================================================

export async function checkAdminAuth(): Promise<{
  authenticated: boolean;
  role?: string;
  email?: string;
}> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
    const { valid, session } = await verifyAdminSessionToken(token);

    if (!valid || !session) {
      return { authenticated: false };
    }

    return {
      authenticated: true,
      role: session.role,
      email: session.email,
    };
  } catch {
    if (process.env.TEST_ADMIN_SESSION_TOKEN) {
      const { valid, session } = await verifyAdminSessionToken(process.env.TEST_ADMIN_SESSION_TOKEN);
      if (valid && session) {
        return { authenticated: true, role: session.role, email: session.email };
      }
    }
    return { authenticated: false };
  }
}

export async function requireAdminAuth(): Promise<{ role: string; email: string }> {
  const auth = await checkAdminAuth();
  if (!auth.authenticated || !auth.role) {
    throw new Error('401: Unauthorized. Valid administrator session required.');
  }
  return { role: auth.role, email: auth.email || 'admin' };
}

export async function loginAdminAction(password: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const headersList = await headers();
    const forwardedFor = headersList.get('x-forwarded-for');
    const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1';

    const rateLimit = checkLoginRateLimit(clientIp);
    if (!rateLimit.allowed) {
      return {
        success: false,
        error: `Too many failed attempts. Login locked for ${rateLimit.remainingMinutes || 15} minutes.`,
      };
    }

    const isPasswordValid = await verifyAdminPassword(password);
    if (!isPasswordValid) {
      recordFailedLoginAttempt(clientIp);
      return {
        success: false,
        error: 'Invalid administrative credentials. Please verify your security key.',
      };
    }

    clearLoginRateLimit(clientIp);

    const sessionToken = await createAdminSessionToken({
      sub: 'root_super_admin_001',
      email: 'Studio Administrator',
      role: 'super_admin',
    });

    const cookieStore = await cookies();
    cookieStore.set(ADMIN_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: ADMIN_SESSION_DURATION_MS / 1000,
    });

    safeRevalidate(['/admin']);
    return { success: true };
  } catch {
    return {
      success: false,
      error: 'An internal error occurred during authentication.',
    };
  }
}

export async function logoutAdminAction(): Promise<{ success: boolean }> {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
    expires: new Date(0),
  });

  safeRevalidate(['/admin']);
  return { success: true };
}

export async function getIntegrationEnvironmentStatus() {
  await requireAdminAuth();
  const hasUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const hasPubKey = Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const hasServiceRole = Boolean(
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
      !process.env.SUPABASE_SERVICE_ROLE_KEY.includes('your_')
  );
  const hasRazorpay = Boolean(
    process.env.RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_SECRET &&
      !process.env.RAZORPAY_KEY_ID.includes('your_')
  );
  const hasShiprocket = Boolean(
    process.env.SHIPROCKET_EMAIL &&
      process.env.SHIPROCKET_PASSWORD &&
      !process.env.SHIPROCKET_EMAIL.includes('your_')
  );

  return {
    supabaseConnected: hasUrl && hasPubKey,
    serviceRoleConfigured: hasServiceRole,
    razorpayConfigured: hasRazorpay,
    shiprocketConfigured: hasShiprocket,
  };
}

// ====================================================================
// 2. DASHBOARD OVERVIEW & KPIS (100% REAL DATABASE DATA ONLY)
// ====================================================================

export interface AdminBestSellerStat {
  productId: string;
  productName: string;
  sku: string;
  unitPrice: number;
  unitsSold: number;
  revenue: number;
  stockQuantity: number;
}

export interface AdminKpiData {
  totalRevenue: number;
  totalOrders: number;
  pendingOrders: number;
  processingOrders: number;
  completedOrders: number;
  totalProducts: number;
  totalCategories: number;
  totalCustomers: number;
  lowStockCount: number;
  averageOrderValue: number;
  recentActivity: Array<{ id: string; type: string; title: string; timestamp: string }>;
  salesByDay: Array<{ date: string; amount: number }>;
  bestSellers: AdminBestSellerStat[];
}

export async function getAdminKpis(): Promise<AdminKpiData> {
  await requireAdminAuth();
  const admin = getAdminClient();
  const supabase = getPublicClient();

  let totalProducts = 0;
  let totalCategories = 0;
  let lowStockCount = 0;
  let totalCustomers = 0;

  // Real product count
  try {
    const client = admin || supabase;
    const { count } = await client
      .from('products')
      .select('*', { count: 'exact', head: true })
      .eq('is_active', true);
    if (count !== null && count !== undefined) totalProducts = count;
  } catch {}

  // Real category count
  try {
    const client = admin || supabase;
    const { count } = await client
      .from('categories')
      .select('*', { count: 'exact', head: true })
      .eq('is_active', true);
    if (count !== null && count !== undefined) totalCategories = count;
  } catch {}

  // Real low-stock count via RPC
  try {
    const client = admin || supabase;
    const { data: lowStock } = await client.rpc('get_low_stock_products', { p_custom_threshold: 10 });
    if (Array.isArray(lowStock)) {
      lowStockCount = lowStock.filter((item: any) => item.stock_quantity <= item.low_stock_threshold).length;
    }
  } catch {}

  // Real customer count from profiles
  if (admin) {
    try {
      const { count: profCount } = await admin.from('profiles').select('*', { count: 'exact', head: true });
      if (profCount !== null && profCount !== undefined) totalCustomers = profCount;
    } catch {}
  }

  // Real orders + order_items
  let realOrders: any[] = [];
  if (admin) {
    try {
      const { data: dbOrders } = await admin
        .from('orders')
        .select('id, order_number, total_amount, status, payment_status, payment_method, created_at, order_items(*)')
        .order('created_at', { ascending: false });
      if (Array.isArray(dbOrders)) realOrders = dbOrders;
    } catch {}
  }

  // Only include runtime orders created in localOrdersStore if DB is empty/offline
  if (realOrders.length === 0 && localOrdersStore.size > 0) {
    const storeOrders = Array.from(localOrdersStore.values());
    realOrders = Array.from(new Map(storeOrders.map((o) => [o.orderNumber, o])).values());
  }

  // Revenue reflects actual successful orders only (PAID / AUTHORIZED, or DELIVERED, excluding CANCELLED/REFUNDED)
  const successfulOrders = realOrders.filter((o) => {
    const st = (o.status || '').toUpperCase();
    const ps = (o.payment_status || o.paymentStatus || '').toUpperCase();
    if (st === 'CANCELLED' || st === 'REFUNDED' || ps === 'FAILED' || ps === 'REFUNDED') {
      return false;
    }
    return ps === 'PAID' || ps === 'AUTHORIZED' || st === 'DELIVERED';
  });

  const totalRevenue = successfulOrders.reduce(
    (sum, o) => sum + Number(o.total_amount ?? o.totalAmount ?? 0),
    0
  );
  const totalOrders = realOrders.length;
  const pendingOrders = realOrders.filter((o) => (o.status || '').toUpperCase() === 'PENDING').length;
  const processingOrders = realOrders.filter((o) =>
    ['PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY'].includes((o.status || '').toUpperCase())
  ).length;
  const completedOrders = realOrders.filter((o) =>
    ['DELIVERED', 'COMPLETED'].includes((o.status || '').toUpperCase())
  ).length;
  const averageOrderValue =
    successfulOrders.length > 0 ? Math.round(totalRevenue / successfulOrders.length) : 0;

  // Compute last 7 calendar days sales dynamically from actual orders (0 when none exist)
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const today = new Date();
  const salesBuckets = new Map<string, { label: string; amount: number }>();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    salesBuckets.set(key, { label: dayNames[d.getDay()], amount: 0 });
  }

  for (const o of successfulOrders) {
    const createdStr = o.created_at || o.createdAt;
    if (!createdStr) continue;
    const key = new Date(createdStr).toISOString().slice(0, 10);
    const bucket = salesBuckets.get(key);
    if (bucket) {
      bucket.amount += Number(o.total_amount ?? o.totalAmount ?? 0);
    }
  }

  const salesByDay = Array.from(salesBuckets.values()).map((b) => ({
    date: b.label,
    amount: b.amount,
  }));

  // Aggregate real best-selling products from real non-cancelled order_items
  const sellerMap = new Map<string, AdminBestSellerStat>();
  for (const o of realOrders) {
    const st = (o.status || '').toUpperCase();
    if (st === 'CANCELLED' || st === 'REFUNDED') continue;
    const items = o.order_items || o.items || [];
    for (const item of items) {
      const pid = item.product_id || item.productId || item.sku;
      if (!pid) continue;
      const existing = sellerMap.get(pid);
      const qty = Number(item.quantity || 0);
      const lineTotal = Number(item.total_price ?? item.totalPrice ?? 0);
      const unitPrice = Number(item.unit_price ?? item.unitPrice ?? 0);
      if (existing) {
        existing.unitsSold += qty;
        existing.revenue += lineTotal;
      } else {
        sellerMap.set(pid, {
          productId: pid,
          productName: item.product_name || item.productName || 'Product',
          sku: item.sku || '',
          unitPrice,
          unitsSold: qty,
          revenue: lineTotal,
          stockQuantity: 0,
        });
      }
    }
  }

  const bestSellers = Array.from(sellerMap.values())
    .sort((a, b) => b.unitsSold - a.unitsSold)
    .slice(0, 5);

  // Build real recent activity feed from real orders + inventory_movements + reviews
  const activityFeed: Array<{ id: string; type: string; title: string; timestamp: string }> = [];

  for (const o of realOrders.slice(0, 4)) {
    const ordNum = o.order_number || o.orderNumber;
    const amt = Number(o.total_amount ?? o.totalAmount ?? 0);
    const ts = o.created_at || o.createdAt || new Date().toISOString();
    activityFeed.push({
      id: `ord-${o.id || ordNum}`,
      type: 'order',
      title: `Order ${ordNum} placed (${o.payment_method || o.paymentMethod || 'ORDER'} • ₹${amt.toLocaleString('en-IN')})`,
      timestamp: ts,
    });
  }

  if (admin) {
    try {
      const { data: moves } = await admin
        .from('inventory_movements')
        .select('id, action_type, change_quantity, reason, created_at')
        .order('created_at', { ascending: false })
        .limit(3);

      if (Array.isArray(moves)) {
        for (const m of moves) {
          activityFeed.push({
            id: `inv-${m.id}`,
            type: 'inventory',
            title: `${m.reason || m.action_type} (${m.change_quantity > 0 ? '+' : ''}${m.change_quantity} qty)`,
            timestamp: m.created_at,
          });
        }
      }
    } catch {}
  }

  activityFeed.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return {
    totalRevenue,
    totalOrders,
    pendingOrders,
    processingOrders,
    completedOrders,
    totalProducts,
    totalCategories,
    totalCustomers,
    lowStockCount,
    averageOrderValue,
    recentActivity: activityFeed.slice(0, 6),
    salesByDay,
    bestSellers,
  };
}

// ====================================================================
// 3. PRODUCTS MANAGEMENT (WITH PER-PRODUCT GST, EDIT & SAFE DELETE)
// ====================================================================

function mapDbProductVariants(rows: any[] | undefined | null): ProductVariant[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((v: any) => v.is_active !== false)
    .map((v: any) => ({
      id: v.id,
      productId: v.product_id,
      sku: v.sku,
      name: v.name,
      variantType: v.variant_type || 'Style',
      variantValue: v.variant_value,
      hexCode: v.variant_type === 'Color' ? extractVariantColorHex(v) : null,
      priceAdjustment: Number(v.price_adjustment || 0),
      imageUrl: v.image_url,
      isActive: Boolean(v.is_active),
      stockQuantity: 0,
    }));
}

async function syncProductColorAndSizeVariants(
  admin: any,
  productId: string,
  cleanSku: string,
  options: {
    colorVariantsEnabled?: boolean;
    colorVariants?: Array<{ name: string; hexCode: string }>;
    sizeVariantsEnabled?: boolean;
    sizeVariants?: Array<{ label: string }>;
  }
): Promise<ProductVariant[]> {
  if (
    options.colorVariantsEnabled === undefined &&
    options.sizeVariantsEnabled === undefined
  ) {
    const { data } = await admin
      .from('product_variants')
      .select('*')
      .eq('product_id', productId)
      .order('created_at', { ascending: true });
    return mapDbProductVariants(data);
  }

  // Delete & replace Color rows cleanly if Colour toggle input was supplied
  if (options.colorVariantsEnabled !== undefined) {
    await admin
      .from('product_variants')
      .delete()
      .eq('product_id', productId)
      .eq('variant_type', 'Color');

    if (options.colorVariantsEnabled && Array.isArray(options.colorVariants)) {
      const seenColors = new Set<string>();
      const validColors = options.colorVariants
        .map((c) => ({
          name: c.name.trim(),
          hexCode: normalizeHexCode(c.hexCode),
        }))
        .filter((c) => {
          if (!c.name) return false;
          const key = c.name.toLowerCase();
          if (seenColors.has(key)) return false;
          seenColors.add(key);
          return true;
        });

      if (validColors.length > 0) {
        const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
        const rowsWithHex = validColors.map((c, idx) => ({
          product_id: productId,
          sku: `${cleanSku}-CLR-${idx + 1}-${suffix}`,
          name: encodeColorVariantName(c.name, c.hexCode),
          variant_type: 'Color',
          variant_value: c.name,
          hex_code: c.hexCode,
          price_adjustment: 0,
          is_active: true,
        }));

        const { error: insertErr } = await admin.from('product_variants').insert(rowsWithHex);
        if (insertErr && insertErr.message?.includes('hex_code')) {
          await admin.from('product_variants').insert(
            rowsWithHex.map(({ hex_code: _unused, ...rest }) => rest)
          );
        }
      }
    }
  }

  // Delete & replace Size rows cleanly if Size toggle input was supplied
  if (options.sizeVariantsEnabled !== undefined) {
    await admin
      .from('product_variants')
      .delete()
      .eq('product_id', productId)
      .eq('variant_type', 'Size');

    if (options.sizeVariantsEnabled && Array.isArray(options.sizeVariants)) {
      const seenSizes = new Set<string>();
      const validSizes = options.sizeVariants
        .map((s) => s.label.trim())
        .filter((lbl) => {
          if (!lbl) return false;
          const key = lbl.toLowerCase();
          if (seenSizes.has(key)) return false;
          seenSizes.add(key);
          return true;
        });

      if (validSizes.length > 0) {
        const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
        const sizeRows = validSizes.map((lbl, idx) => ({
          product_id: productId,
          sku: `${cleanSku}-SZ-${idx + 1}-${suffix}`,
          name: `Size: ${lbl}`,
          variant_type: 'Size',
          variant_value: lbl,
          price_adjustment: 0,
          is_active: true,
        }));

        await admin.from('product_variants').insert(sizeRows);
      }
    }
  }

  const { data: latestVariants } = await admin
    .from('product_variants')
    .select('*')
    .eq('product_id', productId)
    .order('created_at', { ascending: true });

  return mapDbProductVariants(latestVariants);
}

export async function getAdminProducts(): Promise<Product[]> {
  await requireAdminAuth();
  const client = getAdminClient() || getPublicClient();

  try {
    const { data, error } = await client
      .from('products')
      .select('*, categories(id, name, slug), product_images(*), product_variants(*), inventory(*)')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      return data.map((p: any) => {
        const sortedImages = [...(p.product_images || [])].sort(
          (a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0)
        );
        const primaryImg =
          sortedImages.find((img: any) => img.is_primary)?.image_url ||
          sortedImages[0]?.image_url ||
          DEFAULT_FALLBACK_IMAGE;
        const gallery = sortedImages.map((img: any) => img.image_url).filter(Boolean);
        const baseInv = Array.isArray(p.inventory)
          ? p.inventory.find((inv: any) => !inv.variant_id) || p.inventory[0]
          : null;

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
          salePrice: p.sale_price !== null && p.sale_price !== undefined ? Number(p.sale_price) : null,
          gstRate: extractProductGstRate(p),
          weightInGrams: p.weight_in_grams || 500,
          dimensionsCm: p.dimensions_cm || { length: 10, breadth: 10, height: 10 },
          specifications: p.specifications || [],
          careInstructions: p.care_instructions,
          isFeatured: Boolean(p.is_featured),
          isBestseller: Boolean(p.is_bestseller),
          isNewArrival: Boolean(p.is_new_arrival),
          isActive: Boolean(p.is_active),
          stockQuantity: baseInv ? Math.max(0, Number(baseInv.stock_quantity || 0) - Number(baseInv.reserved_quantity || 0)) : 0,
          lowStockThreshold: baseInv ? Number(baseInv.low_stock_threshold ?? 5) : 5,
          primaryImage: primaryImg,
          galleryImages: gallery.length > 0 ? gallery : [primaryImg],
          variants: mapDbProductVariants(p.product_variants),
          createdAt: p.created_at,
          updatedAt: p.updated_at,
        };
      });
    }
  } catch {}

  return [];
}

export async function createAdminProduct(data: {
  name: string;
  categorySlug: string;
  regularPrice: number;
  salePrice?: number | null;
  gstRate?: number;
  sku: string;
  shortDescription: string;
  fullDescription: string;
  stockQuantity: number;
  imageUrl?: string;
  galleryImages?: string[];
  isFeatured?: boolean;
  isBestseller?: boolean;
  isNewArrival?: boolean;
  colorVariantsEnabled?: boolean;
  colorVariants?: Array<{ name: string; hexCode: string }>;
  sizeVariantsEnabled?: boolean;
  sizeVariants?: Array<{ label: string }>;
}): Promise<{
  success: boolean;
  product?: Product;
  persisted?: boolean;
  warning?: string;
  error?: string;
}> {
  await requireAdminAuth();
  const admin = getAdminClient();

  const cleanName = data.name.trim();
  const cleanSku = data.sku.trim().toUpperCase();
  if (!cleanName || !cleanSku) {
    return { success: false, error: 'Product name and SKU code are required.' };
  }

  const regularPrice = Number(data.regularPrice);
  const salePrice =
    data.salePrice !== null && data.salePrice !== undefined && String(data.salePrice) !== ''
      ? Number(data.salePrice)
      : null;
  const gstRate =
    data.gstRate !== undefined && data.gstRate !== null ? Number(data.gstRate) : DEFAULT_GST_RATE;

  if (Number.isNaN(regularPrice) || regularPrice < 0) {
    return { success: false, error: 'Please enter a valid regular price.' };
  }
  if (salePrice !== null && (Number.isNaN(salePrice) || salePrice < 0 || salePrice > regularPrice)) {
    return { success: false, error: 'Sale price must be between 0 and regular price.' };
  }
  if (Number.isNaN(gstRate) || gstRate < 0 || gstRate > 28) {
    return { success: false, error: 'GST rate must be between 0% and 28%.' };
  }

  const rawImages = [data.imageUrl, ...(data.galleryImages || [])]
    .map((u) => u?.trim())
    .filter((u): u is string => Boolean(u));
  const orderedImages = Array.from(new Set(rawImages));
  if (orderedImages.length === 0) {
    return { success: false, error: 'At least one product photo (upload or URL) is required.' };
  }
  if (orderedImages.some((u) => u.startsWith('data:'))) {
    return {
      success: false,
      error: 'Temporary base64 previews cannot be saved. Configure SUPABASE_SERVICE_ROLE_KEY or enter a valid hosted HTTPS image URL.',
    };
  }

  const baseSlug =
    cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `product-${Date.now()}`;
  const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

  if (!admin) {
    return {
      success: false,
      persisted: false,
      error: 'SUPABASE_SERVICE_ROLE_KEY is missing on the server. Configure it to persist new products in Supabase.',
    };
  }

  try {
    const { data: cat, error: catErr } = await admin
      .from('categories')
      .select('id, name, slug')
      .eq('slug', data.categorySlug)
      .maybeSingle();

    if (catErr) {
      return { success: false, error: catErr.message };
    }
    if (!cat) {
      return { success: false, error: 'Selected category was not found in database.' };
    }

    const specsWithGst = [{ label: 'GST Rate', value: `${gstRate}% (Inclusive)` }];
    const basePayload = {
      category_id: cat.id,
      name: cleanName,
      slug,
      sku: cleanSku,
      short_description: data.shortDescription,
      full_description: data.fullDescription || data.shortDescription,
      regular_price: regularPrice,
      sale_price: salePrice,
      weight_in_grams: 500,
      specifications: specsWithGst,
      is_featured: Boolean(data.isFeatured),
      is_bestseller: Boolean(data.isBestseller),
      is_new_arrival: data.isNewArrival ?? true,
      is_active: true,
    };

    let insertRes = await admin
      .from('products')
      .insert({ ...basePayload, gst_rate: gstRate })
      .select()
      .single();

    // Compatibility retry if DB hasn't executed 04_gst_and_category_updates.sql yet
    if (insertRes.error && insertRes.error.message?.includes('gst_rate')) {
      insertRes = await admin.from('products').insert(basePayload).select().single();
    }

    if (insertRes.error || !insertRes.data) {
      return { success: false, error: insertRes.error?.message || 'Failed to save product.' };
    }

    const newProd = insertRes.data;

    await admin.from('product_images').insert(
      orderedImages.map((imgUrl, idx) => ({
        product_id: newProd.id,
        image_url: imgUrl,
        alt_text: idx === 0 ? cleanName : `${cleanName} view ${idx + 1}`,
        is_primary: idx === 0,
        display_order: idx + 1,
      }))
    );

    const stockQty = Math.max(0, Number(data.stockQuantity) || 0);
    await admin.from('inventory').insert({
      product_id: newProd.id,
      variant_id: null,
      stock_quantity: stockQty,
      reserved_quantity: 0,
      low_stock_threshold: 5,
    });

    const syncedVariants = await syncProductColorAndSizeVariants(admin, newProd.id, cleanSku, {
      colorVariantsEnabled: data.colorVariantsEnabled,
      colorVariants: data.colorVariants,
      sizeVariantsEnabled: data.sizeVariantsEnabled,
      sizeVariants: data.sizeVariants,
    });

    const createdProduct: Product = {
      id: newProd.id,
      categoryId: newProd.category_id,
      categoryName: cat.name,
      categorySlug: cat.slug,
      name: newProd.name,
      slug: newProd.slug,
      sku: newProd.sku,
      shortDescription: newProd.short_description || '',
      fullDescription: newProd.full_description || '',
      regularPrice: Number(newProd.regular_price),
      salePrice: newProd.sale_price !== null && newProd.sale_price !== undefined ? Number(newProd.sale_price) : null,
      gstRate,
      weightInGrams: newProd.weight_in_grams || 500,
      dimensionsCm: newProd.dimensions_cm || { length: 10, breadth: 10, height: 10 },
      specifications: newProd.specifications || specsWithGst,
      careInstructions: newProd.care_instructions,
      isFeatured: Boolean(newProd.is_featured),
      isBestseller: Boolean(newProd.is_bestseller),
      isNewArrival: Boolean(newProd.is_new_arrival),
      isActive: Boolean(newProd.is_active),
      stockQuantity: stockQty,
      lowStockThreshold: 5,
      primaryImage: orderedImages[0],
      galleryImages: orderedImages,
      variants: syncedVariants,
      createdAt: newProd.created_at || new Date().toISOString(),
      updatedAt: newProd.updated_at || new Date().toISOString(),
    };

    safeRevalidate(['/', '/admin/products', '/admin', '/shop', `/category/${cat.slug}`]);
    return { success: true, persisted: true, product: createdProduct };
  } catch (err: any) {
    return {
      success: false,
      error: isConnectivityErrorMessage(err?.message)
        ? 'Database unreachable. Verify Supabase is online and try again.'
        : err?.message || 'Failed to save product.',
    };
  }
}

export async function updateAdminProduct(
  productId: string,
  data: {
    name: string;
    categorySlug: string;
    regularPrice: number;
    salePrice?: number | null;
    gstRate: number;
    sku: string;
    shortDescription: string;
    fullDescription?: string;
    stockQuantity: number;
    galleryImages: string[];
    isFeatured?: boolean;
    isBestseller?: boolean;
    isNewArrival?: boolean;
    isActive?: boolean;
    colorVariantsEnabled?: boolean;
    colorVariants?: Array<{ name: string; hexCode: string }>;
    sizeVariantsEnabled?: boolean;
    sizeVariants?: Array<{ label: string }>;
  }
): Promise<{ success: boolean; product?: Product; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) {
    return { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY is required to update products.' };
  }

  const cleanName = data.name.trim();
  const cleanSku = data.sku.trim().toUpperCase();
  if (!cleanName || !cleanSku) {
    return { success: false, error: 'Product name and SKU are required.' };
  }

  const regularPrice = Number(data.regularPrice);
  const salePrice =
    data.salePrice !== null && data.salePrice !== undefined && String(data.salePrice) !== ''
      ? Number(data.salePrice)
      : null;
  const gstRate = Number(data.gstRate);

  if (Number.isNaN(regularPrice) || regularPrice < 0) {
    return { success: false, error: 'Invalid regular price.' };
  }
  if (salePrice !== null && (Number.isNaN(salePrice) || salePrice < 0 || salePrice > regularPrice)) {
    return { success: false, error: 'Sale price must be between 0 and regular price.' };
  }
  if (Number.isNaN(gstRate) || gstRate < 0 || gstRate > 28) {
    return { success: false, error: 'GST rate must be between 0% and 28%.' };
  }

  const orderedImages = Array.from(
    new Set(data.galleryImages.map((u) => u?.trim()).filter((u): u is string => Boolean(u)))
  );
  if (orderedImages.length === 0) {
    return { success: false, error: 'At least one product photo is required.' };
  }
  if (orderedImages.some((u) => u.startsWith('data:'))) {
    return {
      success: false,
      error: 'Temporary base64 previews cannot be saved. Configure SUPABASE_SERVICE_ROLE_KEY or enter a valid hosted HTTPS image URL.',
    };
  }

  try {
    const { data: cat } = await admin
      .from('categories')
      .select('id, name, slug')
      .eq('slug', data.categorySlug)
      .maybeSingle();

    if (!cat) {
      return { success: false, error: 'Selected category not found.' };
    }

    const { data: existingProd } = await admin
      .from('products')
      .select('specifications')
      .eq('id', productId)
      .single();

    const filteredSpecs = Array.isArray(existingProd?.specifications)
      ? existingProd.specifications.filter((s: any) => s?.label !== 'GST Rate')
      : [];
    const nextSpecs = [...filteredSpecs, { label: 'GST Rate', value: `${gstRate}% (Inclusive)` }];

    const updatePayload: any = {
      category_id: cat.id,
      name: cleanName,
      sku: cleanSku,
      short_description: data.shortDescription,
      full_description: data.fullDescription || data.shortDescription,
      regular_price: regularPrice,
      sale_price: salePrice,
      specifications: nextSpecs,
      is_featured: Boolean(data.isFeatured),
      is_bestseller: Boolean(data.isBestseller),
      is_new_arrival: Boolean(data.isNewArrival),
      is_active: data.isActive ?? true,
      updated_at: new Date().toISOString(),
    };

    let updateRes = await admin
      .from('products')
      .update({ ...updatePayload, gst_rate: gstRate })
      .eq('id', productId)
      .select()
      .single();

    if (updateRes.error && updateRes.error.message?.includes('gst_rate')) {
      updateRes = await admin
        .from('products')
        .update(updatePayload)
        .eq('id', productId)
        .select()
        .single();
    }

    if (updateRes.error || !updateRes.data) {
      return { success: false, error: updateRes.error?.message || 'Failed to update product.' };
    }

    // Replace product images atomically with updated order & primary image
    await admin.from('product_images').delete().eq('product_id', productId);
    await admin.from('product_images').insert(
      orderedImages.map((imgUrl, idx) => ({
        product_id: productId,
        image_url: imgUrl,
        alt_text: idx === 0 ? cleanName : `${cleanName} view ${idx + 1}`,
        is_primary: idx === 0,
        display_order: idx + 1,
      }))
    );

    // Sync inventory if changed
    const nextStock = Math.max(0, Number(data.stockQuantity) || 0);
    const { data: inv } = await admin
      .from('inventory')
      .select('id, stock_quantity')
      .eq('product_id', productId)
      .is('variant_id', null)
      .maybeSingle();

    if (inv) {
      if (inv.stock_quantity !== nextStock) {
        const delta = nextStock - inv.stock_quantity;
        await admin
          .from('inventory')
          .update({ stock_quantity: nextStock, updated_at: new Date().toISOString() })
          .eq('id', inv.id);
        await admin.from('inventory_movements').insert({
          inventory_id: inv.id,
          change_quantity: delta,
          action_type: 'manual_adjustment',
          reference_id: `admin_edit_${Date.now()}`,
          reason: 'Updated via Edit Product modal',
        });
      }
    } else {
      await admin.from('inventory').insert({
        product_id: productId,
        variant_id: null,
        stock_quantity: nextStock,
        reserved_quantity: 0,
        low_stock_threshold: 5,
      });
    }

    const syncedVariants = await syncProductColorAndSizeVariants(admin, productId, cleanSku, {
      colorVariantsEnabled: data.colorVariantsEnabled,
      colorVariants: data.colorVariants,
      sizeVariantsEnabled: data.sizeVariantsEnabled,
      sizeVariants: data.sizeVariants,
    });

    const updated = updateRes.data;
    const mapped: Product = {
      id: updated.id,
      categoryId: updated.category_id,
      categoryName: cat.name,
      categorySlug: cat.slug,
      name: updated.name,
      slug: updated.slug,
      sku: updated.sku,
      shortDescription: updated.short_description || '',
      fullDescription: updated.full_description || '',
      regularPrice: Number(updated.regular_price),
      salePrice: updated.sale_price !== null && updated.sale_price !== undefined ? Number(updated.sale_price) : null,
      gstRate,
      weightInGrams: updated.weight_in_grams || 500,
      dimensionsCm: updated.dimensions_cm || { length: 10, breadth: 10, height: 10 },
      specifications: updated.specifications || nextSpecs,
      careInstructions: updated.care_instructions,
      isFeatured: Boolean(updated.is_featured),
      isBestseller: Boolean(updated.is_bestseller),
      isNewArrival: Boolean(updated.is_new_arrival),
      isActive: Boolean(updated.is_active),
      stockQuantity: nextStock,
      lowStockThreshold: 5,
      primaryImage: orderedImages[0],
      galleryImages: orderedImages,
      variants: syncedVariants,
      createdAt: updated.created_at,
      updatedAt: updated.updated_at,
    };

    safeRevalidate(['/', '/admin/products', '/admin', '/shop', `/category/${cat.slug}`, `/product/${updated.slug}`]);
    return { success: true, product: mapped };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to update product.' };
  }
}

export async function toggleProductActive(
  productId: string,
  isActive: boolean
): Promise<{ success: boolean; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) {
    return { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY required to modify products.' };
  }
  try {
    const { error } = await admin.from('products').update({ is_active: isActive }).eq('id', productId);
    if (error) return { success: false, error: error.message };
  } catch (err: any) {
    return { success: false, error: err.message };
  }

  safeRevalidate(['/', '/admin/products', '/shop', '/search']);
  return { success: true };
}

export async function deleteAdminProduct(productId: string): Promise<{
  success: boolean;
  archived?: boolean;
  message?: string;
  error?: string;
}> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) {
    return { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY required to delete products.' };
  }

  try {
    // Check if historical order_items reference this product
    const { count: orderItemCount } = await admin
      .from('order_items')
      .select('*', { count: 'exact', head: true })
      .eq('product_id', productId);

    if (orderItemCount && orderItemCount > 0) {
      // Safe archival preserves historical order records & FK integrity
      const { error: archiveErr } = await admin
        .from('products')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('id', productId);

      if (archiveErr) return { success: false, error: archiveErr.message };

      safeRevalidate(['/', '/admin/products', '/admin', '/shop', '/search']);
      return {
        success: true,
        archived: true,
        message:
          'Product archived safely because it is linked to historical order records (hidden from storefront & search).',
      };
    }

    // Collect Supabase storage object paths before cascade deleting product_images
    const { data: images } = await admin
      .from('product_images')
      .select('image_url')
      .eq('product_id', productId);

    if (Array.isArray(images) && images.length > 0) {
      const storagePaths = images
        .map((img: any) => {
          const marker = '/storage/v1/object/public/product-images/';
          const idx = typeof img.image_url === 'string' ? img.image_url.indexOf(marker) : -1;
          return idx >= 0 ? img.image_url.slice(idx + marker.length) : null;
        })
        .filter((p): p is string => Boolean(p));

      if (storagePaths.length > 0) {
        try {
          await admin.storage.from('product-images').remove(storagePaths);
        } catch {
          // Do not abort DB delete if bucket object already absent
        }
      }
    }

    const { error: delErr } = await admin.from('products').delete().eq('id', productId);
    if (delErr) {
      return { success: false, error: delErr.message };
    }

    safeRevalidate(['/', '/admin/products', '/admin', '/shop', '/search']);
    return {
      success: true,
      archived: false,
      message: 'Product and associated gallery images deleted permanently.',
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to delete product.' };
  }
}

// ====================================================================
// 4. CATEGORIES MANAGEMENT (FULL CRUD + PRODUCT ASSIGNMENT)
// ====================================================================

export interface AdminCategoryProductSummary {
  id: string;
  name: string;
  sku: string;
  regularPrice: number;
  isActive: boolean;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
  productCount: number;
  products?: AdminCategoryProductSummary[];
}

export async function getAdminCategories(): Promise<AdminCategory[]> {
  await requireAdminAuth();
  const client = getAdminClient() || getPublicClient();

  try {
    const [catRes, prodRes] = await Promise.all([
      client
        .from('categories')
        .select('id, name, slug, description, image_url, display_order, is_active')
        .order('display_order'),
      client
        .from('products')
        .select('id, category_id, name, sku, regular_price, is_active')
        .order('name'),
    ]);

    if (!catRes.error && Array.isArray(catRes.data)) {
      const groupedProducts = new Map<string, AdminCategoryProductSummary[]>();
      if (!prodRes.error && Array.isArray(prodRes.data)) {
        for (const p of prodRes.data) {
          const list = groupedProducts.get(p.category_id) || [];
          list.push({
            id: p.id,
            name: p.name,
            sku: p.sku,
            regularPrice: Number(p.regular_price),
            isActive: Boolean(p.is_active),
          });
          groupedProducts.set(p.category_id, list);
        }
      }

      return catRes.data.map((c: any) => {
        const linked = groupedProducts.get(c.id) || [];
        return {
          id: c.id,
          name: c.name,
          slug: c.slug,
          description: c.description || '',
          imageUrl: c.image_url,
          displayOrder: c.display_order,
          isActive: Boolean(c.is_active),
          productCount: linked.length,
          products: linked,
        };
      });
    }
  } catch {}

  return [];
}

export async function createAdminCategory(data: {
  name: string;
  slug?: string;
  description: string;
  imageUrl?: string;
  displayOrder?: number;
  isActive?: boolean;
}): Promise<{ success: boolean; category?: AdminCategory; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) {
    return { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY is required to create categories.' };
  }

  const cleanName = data.name.trim();
  if (!cleanName) return { success: false, error: 'Category name is required.' };

  const slug =
    (data.slug || cleanName)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `category-${Date.now()}`;

  try {
    const { data: inserted, error } = await admin
      .from('categories')
      .insert({
        name: cleanName,
        slug,
        description: data.description,
        image_url: data.imageUrl || null,
        display_order: data.displayOrder ?? 99,
        is_active: data.isActive ?? true,
      })
      .select()
      .single();

    if (error || !inserted) return { success: false, error: error?.message || 'Failed to create category.' };

    safeRevalidate(['/', '/admin/categories', '/admin/products', '/shop']);
    return {
      success: true,
      category: {
        id: inserted.id,
        name: inserted.name,
        slug: inserted.slug,
        description: inserted.description || '',
        imageUrl: inserted.image_url,
        displayOrder: inserted.display_order,
        isActive: Boolean(inserted.is_active),
        productCount: 0,
        products: [],
      },
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function updateAdminCategory(
  categoryId: string,
  data: {
    name: string;
    slug?: string;
    description: string;
    imageUrl?: string;
    displayOrder: number;
    isActive: boolean;
  }
): Promise<{ success: boolean; category?: AdminCategory; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) {
    return { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY is required to edit categories.' };
  }

  const cleanName = data.name.trim();
  if (!cleanName) return { success: false, error: 'Category name is required.' };

  const slug =
    (data.slug || cleanName)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `category-${Date.now()}`;

  try {
    const { data: updated, error } = await admin
      .from('categories')
      .update({
        name: cleanName,
        slug,
        description: data.description,
        image_url: data.imageUrl || null,
        display_order: Number(data.displayOrder) || 0,
        is_active: Boolean(data.isActive),
        updated_at: new Date().toISOString(),
      })
      .eq('id', categoryId)
      .select()
      .single();

    if (error || !updated) {
      return { success: false, error: error?.message || 'Failed to update category.' };
    }

    safeRevalidate(['/', '/admin/categories', '/admin/products', '/shop', `/category/${updated.slug}`]);
    return {
      success: true,
      category: {
        id: updated.id,
        name: updated.name,
        slug: updated.slug,
        description: updated.description || '',
        imageUrl: updated.image_url,
        displayOrder: updated.display_order,
        isActive: Boolean(updated.is_active),
        productCount: 0,
      },
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function assignProductCategory(
  productId: string,
  categoryId: string
): Promise<{ success: boolean; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) {
    return { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY is required to reassign products.' };
  }

  try {
    const { error } = await admin
      .from('products')
      .update({ category_id: categoryId, updated_at: new Date().toISOString() })
      .eq('id', productId);

    if (error) return { success: false, error: error.message };
  } catch (err: any) {
    return { success: false, error: err.message };
  }

  safeRevalidate(['/', '/admin/categories', '/admin/products', '/shop']);
  return { success: true };
}

export async function deleteAdminCategory(
  categoryId: string,
  reassignToCategoryId?: string
): Promise<{ success: boolean; productCount?: number; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) {
    return { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY is required to delete categories.' };
  }

  try {
    const { count } = await admin
      .from('products')
      .select('*', { count: 'exact', head: true })
      .eq('category_id', categoryId);

    if (count && count > 0) {
      if (!reassignToCategoryId) {
        return {
          success: false,
          productCount: count,
          error: `Cannot delete category: ${count} product(s) are assigned to it. Select a category to reassign them first.`,
        };
      }
      if (reassignToCategoryId === categoryId) {
        return { success: false, error: 'Cannot reassign products to the same category being deleted.' };
      }

      const { error: moveErr } = await admin
        .from('products')
        .update({ category_id: reassignToCategoryId, updated_at: new Date().toISOString() })
        .eq('category_id', categoryId);

      if (moveErr) return { success: false, error: moveErr.message };
    }

    const { error: delErr } = await admin.from('categories').delete().eq('id', categoryId);
    if (delErr) return { success: false, error: delErr.message };
  } catch (err: any) {
    return { success: false, error: err.message };
  }

  safeRevalidate(['/', '/admin/categories', '/admin/products', '/shop']);
  return { success: true };
}

// ====================================================================
// 5. INVENTORY MANAGEMENT (REAL DB & MOVEMENTS AUDIT TRAIL)
// ====================================================================

export interface AdminInventoryItem {
  inventoryId: string;
  productId: string;
  productName: string;
  productSku: string;
  variantId?: string | null;
  variantName?: string | null;
  stockQuantity: number;
  reservedQuantity: number;
  availableStock: number;
  lowStockThreshold: number;
}

export interface AdminInventoryMovement {
  id: string;
  inventoryId: string;
  changeQuantity: number;
  actionType: string;
  referenceId?: string | null;
  reason?: string | null;
  createdAt: string;
}

export async function getAdminInventory(): Promise<AdminInventoryItem[]> {
  await requireAdminAuth();
  const client = getAdminClient() || getPublicClient();

  try {
    const { data: invData, error } = await client.rpc('get_low_stock_products', {
      p_custom_threshold: 100000,
    });
    if (!error && Array.isArray(invData)) {
      return invData.map((it: any) => ({
        inventoryId: it.inventory_id,
        productId: it.product_id,
        productName: it.product_name,
        productSku: it.product_sku,
        variantId: it.variant_id,
        variantName: it.variant_name,
        stockQuantity: Number(it.stock_quantity || 0),
        reservedQuantity: Number(it.reserved_quantity || 0),
        availableStock: Number(it.available_stock || 0),
        lowStockThreshold: Number(it.low_stock_threshold ?? 5),
      }));
    }
  } catch {}

  return [];
}

export async function getAdminInventoryMovements(): Promise<AdminInventoryMovement[]> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) return [];

  try {
    const { data } = await admin
      .from('inventory_movements')
      .select('id, inventory_id, change_quantity, action_type, reference_id, reason, created_at')
      .order('created_at', { ascending: false })
      .limit(25);

    if (Array.isArray(data)) {
      return data.map((m: any) => ({
        id: m.id,
        inventoryId: m.inventory_id,
        changeQuantity: Number(m.change_quantity),
        actionType: m.action_type,
        referenceId: m.reference_id,
        reason: m.reason,
        createdAt: m.created_at,
      }));
    }
  } catch {}

  return [];
}

export async function adjustAdminStock(
  productId: string,
  newQuantity: number,
  reason: string
): Promise<{ success: boolean; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();

  if (admin) {
    try {
      const { data: inv } = await admin
        .from('inventory')
        .select('id, stock_quantity')
        .eq('product_id', productId)
        .maybeSingle();

      if (inv) {
        const delta = newQuantity - inv.stock_quantity;
        await admin
          .from('inventory')
          .update({ stock_quantity: newQuantity, updated_at: new Date().toISOString() })
          .eq('id', inv.id);

        await admin.from('inventory_movements').insert({
          inventory_id: inv.id,
          change_quantity: delta,
          action_type: 'manual_adjustment',
          reference_id: `admin_adjust_${Date.now()}`,
          reason: reason || 'Manual administrative stock audit adjustment',
        });
      }
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  await adjustStock(productId, null, newQuantity, reason);
  safeRevalidate(['/admin/inventory', '/admin', '/admin/products']);
  return { success: true };
}

// ====================================================================
// 6. ORDERS MANAGEMENT (REAL ORDERS ONLY, WITH GST & NOTES)
// ====================================================================

export async function getAdminOrders(): Promise<Order[]> {
  await requireAdminAuth();
  const admin = getAdminClient();

  if (admin) {
    try {
      const { data, error } = await admin
        .from('orders')
        .select('*, order_items(*), shipments(*), payments(*)')
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        return data.map((o: any) => {
          const capturedPayment = (o.payments || []).find(
            (p: any) => p.status === 'CAPTURED' || p.status === 'SUCCESS'
          );
          const primaryPayment = capturedPayment || o.payments?.[0] || null;
          const s = o.shipments?.[0] || null;

          return {
            id: o.id,
            orderNumber: o.order_number,
            userId: o.user_id,
            customerEmail: o.customer_email,
            customerPhone: o.customer_phone,
            status: o.status,
            paymentStatus: o.payment_status,
            fulfillmentStatus: o.fulfillment_status,
            currency: o.currency || 'INR',
            subtotalAmount: Number(o.subtotal_amount || 0),
            discountAmount: Number(o.discount_amount || 0),
            taxAmount: Number(o.tax_amount || 0),
            shippingFee: Number(o.shipping_fee || 0),
            codCharge: Number(o.cod_charge || 0),
            totalAmount: Number(o.total_amount || 0),
            paymentMethod: o.payment_method || primaryPayment?.payment_method || 'RAZORPAY',
            razorpayOrderId:
              o.razorpay_order_id ||
              primaryPayment?.gateway_order_id ||
              primaryPayment?.razorpay_order_id ||
              null,
            razorpayPaymentId:
              primaryPayment?.gateway_payment_id ||
              primaryPayment?.razorpay_payment_id ||
              null,
            shippingCourier: o.shipping_courier || s?.courier_name || null,
            shippingRateSource: o.shipping_rate_source || null,
            idempotencyKey: o.idempotency_key || null,
            shippingAddress: o.shipping_address_snapshot || o.shipping_address,
            billingAddress: o.billing_address_snapshot || o.billing_address,
            items: (o.order_items || []).map((it: any) => {
              const gst =
                it.gst_rate !== undefined && it.gst_rate !== null
                  ? Number(it.gst_rate)
                  : DEFAULT_GST_RATE;
              const total = Number(it.total_price || 0);
              const tax =
                it.tax_amount !== undefined && it.tax_amount !== null
                  ? Number(it.tax_amount)
                  : calculateItemInclusiveTax(total, gst);
              return {
                id: it.id,
                productId: it.product_id,
                variantId: it.variant_id,
                productName: it.product_name,
                variantName: it.variant_name,
                sku: it.sku,
                unitPrice: Number(it.unit_price),
                gstRate: gst,
                taxAmount: tax,
                quantity: it.quantity,
                totalPrice: total,
                imageUrl: it.image_url,
              };
            }),
            couponCode: o.coupon_code,
            notes: o.notes,
            shipment: s
              ? {
                  id: s.id,
                  shiprocketOrderId: s.shiprocket_order_id || undefined,
                  shiprocketShipmentId: s.shiprocket_shipment_id || undefined,
                  courierName: s.courier_name || undefined,
                  awbCode: s.awb_code || undefined,
                  status: s.status || undefined,
                  pickupStatus: s.pickup_status || undefined,
                  pickupTokenNumber: s.pickup_token_number || undefined,
                  pickupError: s.pickup_error || undefined,
                  labelUrl: s.label_url || undefined,
                  trackingUrl: s.tracking_url || undefined,
                  lastError: s.last_error || undefined,
                  retryCount: Number(s.retry_count || 0),
                }
              : undefined,
            createdAt: o.created_at,
            updatedAt: o.updated_at,
          };
        });
      }
    } catch {}
  }

  const allOrders = Array.from(localOrdersStore.values());
  const uniqueOrders = Array.from(new Map(allOrders.map((o) => [o.orderNumber, o])).values());
  return uniqueOrders.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function updateOrderStatus(
  orderId: string,
  newStatus: Order['status'],
  internalNotes?: string
): Promise<{ success: boolean; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();

  if (admin) {
    try {
      const updatePayload: any = { status: newStatus, updated_at: new Date().toISOString() };
      if (internalNotes !== undefined) updatePayload.notes = internalNotes;
      const { error } = await admin.from('orders').update(updatePayload).eq('id', orderId);
      if (error) return { success: false, error: error.message };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  for (const [key, order] of localOrdersStore.entries()) {
    if (order.id === orderId || order.orderNumber === orderId) {
      order.status = newStatus;
      if (internalNotes !== undefined) order.notes = internalNotes;
      localOrdersStore.set(key, order);
      break;
    }
  }

  safeRevalidate(['/admin/orders', '/admin']);
  return { success: true };
}

// ====================================================================
// 7. PAYMENTS AUDIT (REAL PAYMENTS ONLY)
// ====================================================================

export interface AdminPaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  amount: number;
  status: string;
  paymentMethod: string;
  createdAt: string;
}

export async function getAdminPayments(): Promise<AdminPaymentRecord[]> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) return [];

  try {
    const { data, error } = await admin
      .from('payments')
      .select('*, orders(order_number)')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      return data.map((p: any) => ({
        id: p.id,
        orderId: p.order_id,
        orderNumber: p.orders?.order_number || '—',
        razorpayPaymentId: p.gateway_payment_id || p.razorpay_payment_id,
        razorpayOrderId: p.gateway_order_id || p.razorpay_order_id,
        amount: Number(p.amount || 0),
        status: p.status,
        paymentMethod: p.payment_method,
        createdAt: p.created_at,
      }));
    }
  } catch {}

  return [];
}

// ====================================================================
// 8. SHIPPING MANAGEMENT (REAL SHIPMENTS ONLY)
// ====================================================================

export interface AdminShipmentRecord {
  id: string;
  orderNumber: string;
  courierName: string;
  awbCode: string;
  status: string;
  trackingUrl?: string;
  createdAt: string;
  isRealApi: boolean;
}

export async function getAdminShipments(): Promise<AdminShipmentRecord[]> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) return [];

  try {
    const { data, error } = await admin
      .from('shipments')
      .select('*, orders(order_number)')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      return data.map((s: any) => ({
        id: s.id,
        orderNumber: s.orders?.order_number || '—',
        courierName: s.courier_name || 'Pending Courier',
        awbCode: s.awb_code || 'Pending AWB',
        status: s.status,
        trackingUrl: s.tracking_url,
        createdAt: s.created_at,
        isRealApi: Boolean(s.shiprocket_shipment_id),
      }));
    }
  } catch {}

  return [];
}

// ====================================================================
// 9. CUSTOMERS MANAGEMENT (REAL PROFILES ONLY)
// ====================================================================

export interface AdminCustomerProfile {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  orderCount: number;
  totalSpent: number;
  createdAt: string;
}

export async function getAdminCustomers(): Promise<AdminCustomerProfile[]> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) return [];

  try {
    const { data, error } = await admin
      .from('profiles')
      .select('*, orders(total_amount, status)')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      return data.map((p: any) => {
        const validOrders = (p.orders || []).filter(
          (o: any) => !['CANCELLED', 'REFUNDED'].includes((o.status || '').toUpperCase())
        );
        const total = validOrders.reduce((sum: number, o: any) => sum + Number(o.total_amount || 0), 0);
        return {
          id: p.id,
          email: p.email,
          firstName: p.first_name,
          lastName: p.last_name,
          phone: p.phone,
          orderCount: (p.orders || []).length,
          totalSpent: total,
          createdAt: p.created_at,
        };
      });
    }
  } catch {}

  return [];
}

// ====================================================================
// 10. COUPONS MANAGEMENT (REAL DB CRUD)
// ====================================================================

export async function getAdminCoupons(): Promise<Coupon[]> {
  await requireAdminAuth();
  const client = getAdminClient() || getPublicClient();

  try {
    const { data, error } = await client
      .from('coupons')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      return data.map((c: any) => ({
        id: c.id,
        code: c.code,
        discountType: c.discount_type,
        discountValue: Number(c.discount_value),
        minOrderValue: c.min_order_value ? Number(c.min_order_value) : 0,
        maxDiscountAmount: c.max_discount_amount ? Number(c.max_discount_amount) : null,
        usageLimit: c.usage_limit,
        timesUsed: c.times_used,
        isActive: Boolean(c.is_active),
        startsAt: c.starts_at,
        expiresAt: c.expires_at,
      }));
    }
  } catch {}

  return [];
}

export async function createAdminCoupon(data: {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderValue?: number | null;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  expiresAt?: string | null;
}): Promise<{ success: boolean; coupon?: Coupon; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) {
    return { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY is required to create coupons.' };
  }

  const code = data.code.toUpperCase().trim();
  if (!code) return { success: false, error: 'Coupon code is required.' };

  try {
    const { data: newCoupon, error } = await admin
      .from('coupons')
      .insert({
        code,
        discount_type: data.discountType,
        discount_value: Number(data.discountValue),
        min_order_value: data.minOrderValue || 0,
        max_discount_amount: data.maxDiscountAmount || null,
        usage_limit: data.usageLimit || null,
        expires_at: data.expiresAt || null,
        is_active: true,
        starts_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error || !newCoupon) return { success: false, error: error?.message || 'Failed to create coupon.' };

    safeRevalidate(['/admin/coupons']);
    return {
      success: true,
      coupon: {
        id: newCoupon.id,
        code: newCoupon.code,
        discountType: newCoupon.discount_type,
        discountValue: Number(newCoupon.discount_value),
        minOrderValue: Number(newCoupon.min_order_value || 0),
        maxDiscountAmount: newCoupon.max_discount_amount ? Number(newCoupon.max_discount_amount) : null,
        usageLimit: newCoupon.usage_limit,
        timesUsed: newCoupon.times_used || 0,
        isActive: Boolean(newCoupon.is_active),
        startsAt: newCoupon.starts_at,
        expiresAt: newCoupon.expires_at,
      },
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function toggleCouponActive(
  couponId: string,
  isActive: boolean
): Promise<{ success: boolean; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) return { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY required.' };

  try {
    const { error } = await admin.from('coupons').update({ is_active: isActive }).eq('id', couponId);
    if (error) return { success: false, error: error.message };
  } catch (err: any) {
    return { success: false, error: err.message };
  }

  safeRevalidate(['/admin/coupons']);
  return { success: true };
}

// ====================================================================
// 11. REVIEWS MANAGEMENT (REAL REVIEWS ONLY)
// ====================================================================

export async function getAdminReviews(): Promise<ProductReview[]> {
  await requireAdminAuth();
  const client = getAdminClient() || getPublicClient();

  try {
    const { data, error } = await client
      .from('product_reviews')
      .select('*, products(name)')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      return data.map((r: any) => ({
        id: r.id,
        productId: r.product_id,
        userId: r.user_id,
        authorName: r.author_name,
        rating: r.rating,
        headline: r.headline,
        reviewText: r.review_text,
        isVerifiedPurchase: Boolean(r.is_verified_purchase),
        isApproved: Boolean(r.is_approved),
        createdAt: r.created_at,
      }));
    }
  } catch {}

  return [];
}

export async function moderateReview(
  reviewId: string,
  isApproved: boolean
): Promise<{ success: boolean; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) return { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY required.' };

  try {
    const { error } = await admin.from('product_reviews').update({ is_approved: isApproved }).eq('id', reviewId);
    if (error) return { success: false, error: error.message };
  } catch (err: any) {
    return { success: false, error: err.message };
  }

  safeRevalidate(['/admin/reviews', '/']);
  return { success: true };
}

// ====================================================================
// 12. HOMEPAGE BANNERS MANAGEMENT (REAL BANNERS + CREATE/EDIT/DELETE)
// ====================================================================

export interface AdminBanner {
  id: string;
  bannerType: 'hero' | 'promo' | 'announcement';
  title: string;
  subtitle?: string;
  imageUrl?: string;
  linkUrl: string;
  buttonText?: string;
  displayOrder: number;
  isActive: boolean;
}

export async function getAdminBanners(): Promise<AdminBanner[]> {
  await requireAdminAuth();
  const client = getAdminClient() || getPublicClient();

  try {
    const { data, error } = await client
      .from('homepage_banners')
      .select('*')
      .order('display_order');

    if (!error && Array.isArray(data)) {
      return data.map((b: any) => ({
        id: b.id,
        bannerType: b.banner_type,
        title: b.title,
        subtitle: b.subtitle,
        imageUrl: b.image_url,
        linkUrl: b.link_url || '/shop',
        buttonText: b.button_text,
        displayOrder: b.display_order,
        isActive: Boolean(b.is_active),
      }));
    }
  } catch {}

  return [];
}

export async function createAdminBanner(data: {
  bannerType: 'hero' | 'promo' | 'announcement';
  title: string;
  subtitle?: string;
  imageUrl?: string;
  linkUrl: string;
  buttonText?: string;
  displayOrder: number;
}): Promise<{ success: boolean; banner?: AdminBanner; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) return { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY required.' };

  try {
    const { data: created, error } = await admin
      .from('homepage_banners')
      .insert({
        banner_type: data.bannerType,
        title: data.title.trim(),
        subtitle: data.subtitle?.trim() || null,
        image_url: data.imageUrl?.trim() || null,
        link_url: data.linkUrl.trim() || '/shop',
        button_text: data.buttonText?.trim() || null,
        display_order: Number(data.displayOrder) || 1,
        is_active: true,
      })
      .select()
      .single();

    if (error || !created) return { success: false, error: error?.message || 'Failed to add banner.' };

    safeRevalidate(['/admin/banners', '/']);
    return {
      success: true,
      banner: {
        id: created.id,
        bannerType: created.banner_type,
        title: created.title,
        subtitle: created.subtitle,
        imageUrl: created.image_url,
        linkUrl: created.link_url || '/shop',
        buttonText: created.button_text,
        displayOrder: created.display_order,
        isActive: Boolean(created.is_active),
      },
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function toggleBannerActive(
  bannerId: string,
  isActive: boolean
): Promise<{ success: boolean; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) return { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY required.' };

  try {
    const { error } = await admin.from('homepage_banners').update({ is_active: isActive }).eq('id', bannerId);
    if (error) return { success: false, error: error.message };
  } catch (err: any) {
    return { success: false, error: err.message };
  }

  safeRevalidate(['/admin/banners', '/']);
  return { success: true };
}

export async function deleteAdminBanner(bannerId: string): Promise<{ success: boolean; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) return { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY required.' };

  try {
    const { error } = await admin.from('homepage_banners').delete().eq('id', bannerId);
    if (error) return { success: false, error: error.message };
  } catch (err: any) {
    return { success: false, error: err.message };
  }

  safeRevalidate(['/admin/banners', '/']);
  return { success: true };
}

// ====================================================================
// 13. STORE SETTINGS (CONFIGURABLE SHIPPING THRESHOLD, TAGLINE & CARE)
// ====================================================================

export interface AdminStoreSettings {
  storeInfo: {
    storeName: string;
    tagline: string;
    supportEmail: string;
    supportPhone: string;
    studioAddress: string;
    instagramUrl: string;
    instagramHandle: string;
    currency: string;
    currencySymbol: string;
  };
  shippingThresholds: {
    freeShippingThreshold: number;
    standardShippingFee: number;
  };
}

export async function getAdminSettings(): Promise<AdminStoreSettings> {
  await requireAdminAuth();
  const client = getAdminClient() || getPublicClient();

  const defaultSettings: AdminStoreSettings = {
    storeInfo: {
      storeName: 'AESTHIQUE',
      tagline: 'The cutest things, just a click away',
      supportEmail: '',
      supportPhone: '7852030852',
      studioAddress: '',
      instagramUrl: '',
      instagramHandle: '',
      currency: 'INR',
      currencySymbol: '₹',
    },
    shippingThresholds: {
      freeShippingThreshold: SHIPPING_FREE_THRESHOLD,
      standardShippingFee: STANDARD_SHIPPING_FEE,
    },
  };

  try {
    const { data: settings } = await client.from('store_settings').select('*');
    if (Array.isArray(settings)) {
      settings.forEach((s: any) => {
        if (s.key === 'store_info' && s.value) {
          const val = s.value;
          defaultSettings.storeInfo = {
            storeName: val.store_name || defaultSettings.storeInfo.storeName,
            tagline:
              val.tagline && val.tagline !== 'Little Things, Better Living.'
                ? val.tagline
                : defaultSettings.storeInfo.tagline,
            supportEmail:
              val.support_email && val.support_email !== 'concierge@aesthique.com'
                ? val.support_email
                : '',
            supportPhone:
              val.support_phone && val.support_phone !== '+91 98710 24500'
                ? val.support_phone
                : defaultSettings.storeInfo.supportPhone,
            studioAddress: val.studio_address || '',
            instagramUrl: val.instagram_url || '',
            instagramHandle: val.instagram_handle || '',
            currency: val.currency || defaultSettings.storeInfo.currency,
            currencySymbol: val.currency_symbol || defaultSettings.storeInfo.currencySymbol,
          };
        }
        if (s.key === 'shipping_thresholds' && s.value) {
          const thr = Number(s.value.free_shipping_threshold);
          const fee = Number(s.value.standard_shipping_fee);
          defaultSettings.shippingThresholds = {
            freeShippingThreshold:
              !Number.isNaN(thr) && thr >= 0
                ? thr === 1999
                  ? SHIPPING_FREE_THRESHOLD
                  : thr
                : SHIPPING_FREE_THRESHOLD,
            standardShippingFee:
              !Number.isNaN(fee) && fee >= 0 ? fee : STANDARD_SHIPPING_FEE,
          };
        }
      });
    }
  } catch {}

  return defaultSettings;
}

export async function updateAdminSettings(
  key: string,
  value: any
): Promise<{ success: boolean; error?: string }> {
  await requireAdminAuth();
  const admin = getAdminClient();
  if (!admin) {
    return { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY is required to persist settings.' };
  }

  try {
    const { error } = await admin.from('store_settings').upsert({
      key,
      value,
      updated_at: new Date().toISOString(),
    });
    if (error) return { success: false, error: error.message };
  } catch (err: any) {
    return { success: false, error: err.message };
  }

  safeRevalidate(['/', '/admin/settings', '/cart', '/checkout', '/contact']);
  return { success: true };
}
