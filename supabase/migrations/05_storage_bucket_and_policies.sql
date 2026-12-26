-- ====================================================================
-- AESTHIQUE E-COMMERCE PLATFORM — SUPABASE STORAGE BUCKET & RLS POLICIES
-- Migration: 05_storage_bucket_and_policies.sql
-- Description: Provisions the public `product-images` bucket with strict
--              image MIME/size limits and read/write RLS policies.
-- ====================================================================

-- 1. Create the public product-images bucket idempotently
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'product-images',
    'product-images',
    true,
    5242880, -- 5 MB per image
    ARRAY[
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/webp',
        'image/avif',
        'image/gif'
    ]
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY[
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/webp',
        'image/avif',
        'image/gif'
    ];

-- 2. Public Read Policy for Storefront Images (products / categories / banners)
DROP POLICY IF EXISTS "Public can view product images" ON storage.objects;
CREATE POLICY "Public can view product images"
    ON storage.objects
    FOR SELECT
    TO public
    USING (bucket_id = 'product-images');

-- 3. Restrict direct mutations to server-side service_role only (plus active admin users if JWT auth is used)
DROP POLICY IF EXISTS "Service role manages product images" ON storage.objects;
CREATE POLICY "Service role manages product images"
    ON storage.objects
    FOR ALL
    TO service_role
    USING (bucket_id = 'product-images')
    WITH CHECK (bucket_id = 'product-images');
