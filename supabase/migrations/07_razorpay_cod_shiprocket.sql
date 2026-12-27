-- ====================================================================
-- AESTHIQUE E-COMMERCE PLATFORM — RAZORPAY, COD & SHIPROCKET HARDENING
-- Migration: 07_razorpay_cod_shiprocket.sql
-- Safe, Additive & Reversible
-- ====================================================================
-- PRE-FLIGHT READ-ONLY DIAGNOSTIC QUERIES (Run before executing if needed):
--   SELECT order_id, COUNT(*) FROM public.shipments GROUP BY order_id HAVING COUNT(*) > 1;
--   SELECT gateway_payment_id, COUNT(*) FROM public.payments WHERE gateway_payment_id IS NOT NULL GROUP BY gateway_payment_id HAVING COUNT(*) > 1;
--   SELECT idempotency_key, COUNT(*) FROM public.orders WHERE idempotency_key IS NOT NULL GROUP BY idempotency_key HAVING COUNT(*) > 1;
-- ====================================================================

-- 1. ORDERS TABLE EXTENSIONS (COD charge, payment method, idempotency, Razorpay order link)
ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'RAZORPAY'
    CHECK (payment_method IN ('RAZORPAY', 'COD'));

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS cod_charge NUMERIC(10,2) DEFAULT 0.00 NOT NULL
    CHECK (cod_charge >= 0);

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT;

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS shipping_courier TEXT;

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS shipping_rate_source TEXT
    CHECK (shipping_rate_source IS NULL OR shipping_rate_source IN ('free_threshold', 'live_shiprocket'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_idempotency_key
    ON public.orders(idempotency_key)
    WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_razorpay_order_id
    ON public.orders(razorpay_order_id)
    WHERE razorpay_order_id IS NOT NULL;

-- 2. PAYMENTS TABLE SCHEMA & DUPLICATE GUARD
ALTER TABLE public.payments
    DROP CONSTRAINT IF EXISTS payments_status_check;

ALTER TABLE public.payments
    ADD CONSTRAINT payments_status_check
    CHECK (status IN ('PENDING', 'AUTHORIZED', 'CAPTURED', 'SUCCESS', 'FAILED', 'CANCELLED', 'REFUNDED'));

ALTER TABLE public.payments
    ADD COLUMN IF NOT EXISTS raw_error TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_gateway_payment_id
    ON public.payments(gateway_payment_id)
    WHERE gateway_payment_id IS NOT NULL;

-- 3. SHIPMENTS TABLE EXTENSIONS & DB-LEVEL DUPLICATE PREVENTION
ALTER TABLE public.shipments
    ADD COLUMN IF NOT EXISTS tracking_url TEXT;

ALTER TABLE public.shipments
    ADD COLUMN IF NOT EXISTS pickup_status TEXT DEFAULT 'PENDING' NOT NULL;

ALTER TABLE public.shipments
    ADD COLUMN IF NOT EXISTS pickup_token_number TEXT;

ALTER TABLE public.shipments
    ADD COLUMN IF NOT EXISTS pickup_error TEXT;

ALTER TABLE public.shipments
    ADD COLUMN IF NOT EXISTS shipping_charge NUMERIC(10,2) DEFAULT 0.00 NOT NULL;

ALTER TABLE public.shipments
    ADD COLUMN IF NOT EXISTS retry_count INT DEFAULT 0 NOT NULL;

ALTER TABLE public.shipments
    ADD COLUMN IF NOT EXISTS last_error TEXT;

ALTER TABLE public.shipments
    ADD COLUMN IF NOT EXISTS raw_response JSONB;

CREATE UNIQUE INDEX IF NOT EXISTS uq_shipments_order_id
    ON public.shipments(order_id);

-- 4. WEBHOOK EVENTS IDEMPOTENCY TABLE (Razorpay & Shiprocket Replay Protection)
CREATE TABLE IF NOT EXISTS public.webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider TEXT NOT NULL CHECK (provider IN ('razorpay', 'shiprocket')),
    event_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload_hash TEXT,
    processed_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT uq_webhook_provider_event UNIQUE (provider, event_id)
);

ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages webhook_events" ON public.webhook_events;
CREATE POLICY "Service role manages webhook_events"
    ON public.webhook_events
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- ====================================================================
-- REVERSIBLE ROLLBACK SCRIPT (Manual Use Only — Do NOT Run Unintentionally)
-- ====================================================================
-- DROP TABLE IF EXISTS public.webhook_events;
-- DROP INDEX IF EXISTS public.uq_shipments_order_id;
-- DROP INDEX IF EXISTS public.uq_payments_gateway_payment_id;
-- DROP INDEX IF EXISTS public.uq_orders_idempotency_key;
-- DROP INDEX IF EXISTS public.idx_orders_razorpay_order_id;
-- ALTER TABLE public.orders
--   DROP COLUMN IF EXISTS shipping_rate_source,
--   DROP COLUMN IF EXISTS shipping_courier,
--   DROP COLUMN IF EXISTS idempotency_key,
--   DROP COLUMN IF EXISTS razorpay_order_id,
--   DROP COLUMN IF EXISTS cod_charge,
--   DROP COLUMN IF EXISTS payment_method;
-- ALTER TABLE public.shipments
--   DROP COLUMN IF EXISTS raw_response,
--   DROP COLUMN IF EXISTS last_error,
--   DROP COLUMN IF EXISTS retry_count,
--   DROP COLUMN IF EXISTS shipping_charge,
--   DROP COLUMN IF EXISTS pickup_error,
--   DROP COLUMN IF EXISTS pickup_token_number,
--   DROP COLUMN IF EXISTS pickup_status;
