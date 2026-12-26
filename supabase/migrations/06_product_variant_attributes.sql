-- ====================================================================
-- AESTHIQUE E-COMMERCE PLATFORM — COLOUR & SIZE VARIANT ATTRIBUTES
-- Migration: 06_product_variant_attributes.sql
-- Description: Adds optional `hex_code` swatch support to product_variants
--              so independent Colour swatches and Size options persist cleanly.
-- ====================================================================

ALTER TABLE public.product_variants
    ADD COLUMN IF NOT EXISTS hex_code TEXT;

CREATE INDEX IF NOT EXISTS idx_product_variants_type
    ON public.product_variants(product_id, variant_type, is_active);
