# AESTHIQUE — Hostinger Production Deployment Guide

This guide documents deploying the **AESTHIQUE** Next.js 15 e-commerce platform to **Hostinger Node.js Web App Hosting** with **Supabase PostgreSQL**, **Supabase Auth**, and **Supabase Storage**.

---

## 1. Required Runtime & Package Versions

| Requirement | Version |
| :--- | :--- |
| **Node.js** | **20.x LTS** (minimum `>=20.9.0`, `22.x LTS` also supported) |
| **npm** | `>=10.0.0` |
| **Framework** | Next.js `15.5.29` (App Router, SSR + API routes) |
| **Image Optimization** | `sharp` (listed in `package.json` dependencies) |

---

## 2. GitHub Repository & Branch

- **Repository:** `https://github.com/krinectra17-bit/ASTHEIQUE.git`
- **Production Branch:** `main`
- Never commit `.env.local`, `.env`, or any secret keys to GitHub.

---

## 3. Build & Start Commands

Configure these commands in Hostinger hPanel **Websites -> Node.js / Web App Settings**:

| Setting | Command |
| :--- | :--- |
| **Install Command** | `npm install` (or `npm ci`) |
| **Build Command** | `npm run build` |
| **Start Command** | `npm run start` |
| **Root Directory** | `/` (repository root) |

> **Port Binding:** `npm run start` runs `next start`, which automatically binds to the dynamic `PORT` environment variable injected by Hostinger (`process.env.PORT`). No custom `server.js` wrapper is required.

---

## 4. Environment Variables (Hostinger Dashboard)

Add the following variables in **Hostinger hPanel -> Environment Variables**:

### Core Application & Supabase (Required)
| Variable | Visibility | Notes |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | Public / Client & Server | Your live HTTPS domain, e.g. `https://yourdomain.com` |
| `NEXT_PUBLIC_SUPABASE_URL` | Public / Client & Server | Your Supabase project URL (`https://tdvuvvrootrfrmjmwvbv.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public / Client & Server | Supabase publishable (`anon`) key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-Only Secret** | Required for admin mutations (`actions.ts`) and Supabase Storage uploads (`product-images` bucket). Never prefix with `NEXT_PUBLIC_`. |
| `ADMIN_PASSWORD` | **Server-Only Secret** | Password for `/admin` management portal login |
| `ADMIN_SESSION_SECRET` | **Server-Only Secret** | Long random secret (32+ chars) for HMAC-SHA256 admin session cookies |

### Payments & Shipping (Configure when activating live integrations)
| Variable | Visibility | Notes |
| :--- | :--- | :--- |
| `RAZORPAY_KEY_ID` | Server &/or Public | Razorpay Live/Test Key ID |
| `RAZORPAY_KEY_SECRET` | **Server-Only Secret** | Razorpay API Secret |
| `RAZORPAY_WEBHOOK_SECRET` | **Server-Only Secret** | Razorpay Webhook Signature Secret |
| `SHIPROCKET_EMAIL` | **Server-Only Secret** | Shiprocket API account email |
| `SHIPROCKET_PASSWORD` | **Server-Only Secret** | Shiprocket API user password |
| `SHIPROCKET_BASE_URL` | Server | `https://apiv2.shiprocket.in/v1/external` |

---

## 5. Supabase Database & Auth Configuration

Ensure all migrations in `supabase/migrations/` have been executed in **Supabase Dashboard -> SQL Editor** in order:
1. `01_initial_schema.sql` — 24 core tables, triggers, indexes, RLS policies
2. `02_seed_data.sql` — categories, seeded catalog, coupons, banners, store settings
3. `03_inventory_procedures.sql` — 5 atomic inventory RPC functions
4. `04_gst_and_category_updates.sql` — per-product `gst_rate`, `order_items` tax snapshot, `₹999` free shipping & updated tagline/support phone
5. `05_storage_bucket_and_policies.sql` — `product-images` public storage bucket & strict storage RLS policies

### Supabase Auth Redirect URLs
In **Supabase Dashboard -> Authentication -> URL Configuration**:
- Set **Site URL** to `https://yourdomain.com`
- Add **Redirect URLs**:
  - `https://yourdomain.com/auth/callback`
  - `https://www.yourdomain.com/auth/callback`

---

## 6. Supabase Storage Bucket Requirements

Admin image uploads (`POST /api/admin/upload-image`) write directly to Supabase Storage without any Vercel Blob dependency:
- **Bucket Name:** `product-images`
- **Public Access:** `true` (public read via CDN URL; writes/deletes restricted to server-side `service_role`)
- **Max File Size:** `5 MB` per file
- **Supported MIME Types:** `image/jpeg`, `image/png`, `image/webp`, `image/avif`, `image/gif`
- **Folders:** `products/`, `categories/`, `banners/`

Verify `GET /api/admin/upload-image` (while signed in to `/admin`) reports `"configured": true` once `SUPABASE_SERVICE_ROLE_KEY` is added in Hostinger.

---

## 7. Hostinger Step-by-Step Deployment

1. Open **Hostinger hPanel** -> **Websites** -> select your hosting plan / **Add Website** -> choose **Node.js Web App** (or connect Git repository).
2. Connect GitHub repository **`krinectra17-bit/ASTHEIQUE`** and select branch **`main`**.
3. Select **Node.js 20.x** (or `>=20.9.0`).
4. Set **Build Command** to `npm run build` and **Start Command** to `npm run start`.
5. Enter all required environment variables from Section 4 in Hostinger's Environment Variables panel.
6. Trigger **Deploy**.
7. Watch build logs to confirm `next build` exits `0` (`48` pages generated) and the Node server starts listening on Hostinger's assigned `PORT`.

---

## 8. Custom Domain & SSL Setup

1. In **Hostinger hPanel -> Domains / Connect Domain**, assign your custom domain to the Node.js application.
2. Point DNS **A** / **CNAME** records as shown in Hostinger Domains DNS Zone to your Hostinger app target.
3. Enable **Force HTTPS / Free SSL Certificate** in Hostinger SSL settings (`ADMIN_SESSION` cookies set `Secure` automatically when `NODE_ENV=production`).
4. Update `NEXT_PUBLIC_SITE_URL` in Hostinger environment variables to `https://yourdomain.com` and update Supabase **Site URL** & **Redirect URLs** cleanly, then trigger a quick redeploy so SSR metadata (`robots.txt`, `sitemap.xml`, OpenGraph tags) points to your custom domain.

---

## 9. Production Verification Checklist

After deployment finishes on Hostinger, verify each flow:
- [ ] Homepage (`/`), Shop (`/shop`), Category pages (`/category/...`), and Search (`/search?q=...`) render cleanly via SSR with zero 500 errors.
- [ ] Product images (`public/products/`, `public/categories/`, `public/brand/`, and `*.supabase.co/storage/...`) load with HTTP `200` via Next.js Image Optimization.
- [ ] `/admin` opens login screen when unauthenticated; `/admin/products` returns `401`/redirect before login.
- [ ] Admin login sets an HttpOnly cookie that persists across page refreshes.
- [ ] `/admin/products` -> Upload from Device uploads permanently to Supabase `product-images` bucket and persists after page refresh & storefront viewing.
- [ ] Cart & Checkout apply free delivery strictly above `₹999`, flat `₹150` at or below `₹999`, and itemized per-product inclusive GST.
- [ ] Customer care phone link (`tel:7852030852`) opens dialer on mobile.
- [ ] Verify Razorpay checkout & Shiprocket AWB generation once live keys are added.
