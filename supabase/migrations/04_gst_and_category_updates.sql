-- ====================================================================
-- AESTHIQUE E-COMMERCE PLATFORM — PRODUCT-WISE GST & SETTINGS UPDATE
-- Migration: 04_gst_and_category_updates.sql
-- Description: Adds per-product GST rates, preserves GST snapshots on
--              historical order_items, and updates store_settings for
--              ₹999 free shipping, tagline, and customer care phone.
-- ====================================================================

-- 1. Product-wise GST configuration column (existing products default to 18%)
ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5,2) DEFAULT 18.00 NOT NULL
    CHECK (gst_rate >= 0 AND gst_rate <= 28);

-- 2. Snapshot GST rate & calculated tax per line item on order_items
ALTER TABLE public.order_items
    ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5,2) DEFAULT 18.00 NOT NULL
    CHECK (gst_rate >= 0 AND gst_rate <= 28);

ALTER TABLE public.order_items
    ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(10,2) DEFAULT 0.00 NOT NULL
    CHECK (tax_amount >= 0);

-- Helpful index for admin GST reporting or category filtering
CREATE INDEX IF NOT EXISTS idx_products_gst_rate ON public.products(gst_rate);

-- 3. Update store_settings safely without overwriting unrelated custom keys
INSERT INTO public.store_settings (key, value, description)
VALUES (
    'store_info',
    jsonb_build_object(
        'store_name', 'AESTHIQUE',
        'tagline', 'The cutest things, just a click away',
        'support_phone', '7852030852',
        'currency', 'INR',
        'currency_symbol', '₹'
    ),
    'Core store identity, brand tagline, and verified customer care contact'
)
ON CONFLICT (key) DO UPDATE
SET value = public.store_settings.value || jsonb_build_object(
        'tagline', 'The cutest things, just a click away',
        'support_phone', '7852030852'
    ),
    updated_at = NOW();

INSERT INTO public.store_settings (key, value, description)
VALUES (
    'shipping_thresholds',
    jsonb_build_object(
        'free_shipping_threshold', 999,
        'standard_shipping_fee', 150
    ),
    'Free delivery offered above ₹999 eligible merchandise subtotal; flat ₹150 below'
)
ON CONFLICT (key) DO UPDATE
SET value = public.store_settings.value || jsonb_build_object(
        'free_shipping_threshold', 999
    ),
    updated_at = NOW();

-- 4. Refresh the default seeded hero banner if still using old pre-redesign text/photo
UPDATE public.homepage_banners
SET title = 'Cute Finds, Happy Vibes!',
    subtitle = 'The cutest things, just a click away — discover plushies, pastel tumblers, stationery & gifts.',
    image_url = '/brand/hero-cute.jpg',
    button_text = 'Shop Now'
WHERE banner_type = 'hero'
  AND (title = 'Make Everyday Living Beautiful.' OR image_url LIKE '%unsplash.com%');

-- 5. Refresh default seeded category photos with full-bleed pastel 1:1 images
UPDATE public.categories
SET image_url = '/categories/' || slug || '.jpg',
    updated_at = NOW()
WHERE slug IN (
    'home-and-living',
    'kitchen-essentials',
    'home-decor',
    'personal-care',
    'beauty-and-wellness',
    'lifestyle-accessories',
    'storage-and-organisation',
    'daily-essentials',
    'travel-essentials',
    'gifts-and-collections'
)
  AND (image_url IS NULL OR image_url LIKE '%unsplash.com%');
