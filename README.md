# MenuQR SaaS — Next.js + PostgreSQL (AWS Amplify Ready)

A modern, mobile-first, multi-tenant **QR Menu, Table Tab & Restaurant POS SaaS** built with **Next.js 15 App Router (TypeScript)**, **PostgreSQL (Prisma ORM)**, and **AWS S3 uploads**, deployed on **AWS Amplify Hosting**.

**Live App:** https://qr-menu-saas-nextjs.amplify.app  
**Interactive Demo Menu:** https://qr-menu-saas-nextjs.amplify.app/demo  
**Populated Demo Restaurant:** https://qr-menu-saas-nextjs.amplify.app/m/demo-cafe

---

## Visual Identity

Warm, appetizing culinary design system inspired by wood-fired bistros and spice kitchens:
- **Palette:** Roasted Terracotta (`#C83E2B`) · Saffron Gold (`#E89A2C`) · Warm Cream (`#FBF7F2`) · Deep Espresso (`#1F1714`) · Fresh Basil (`#1E7E45`)
- **Typography:** `Fraunces` (editorial display serif) + `Plus Jakarta Sans` (clean mobile body)
- **Imagery:** Curated high-resolution food photography + custom café logo emblem bundled under `public/img/`
- **Fully Responsive:** Hamburger mobile navigation, scrollable dashboard pill menus, 5 public menu themes (including polished Dark Espresso mode)

---

## Features

### Guest QR Menu (`/demo`, `/m/[slug]`)
- Cover banner, overlapping logo/monogram emblem, live rating badge, promo banner & `Info & Wi-Fi` card (1-tap Wi-Fi copy)
- Sticky search bar, Veg filter toggle, interactive category pills & **Chef's Picks & Bestsellers** carousel
- Dish variants (Half/Full, Regular/Large), add-on groups, spice & dietary tags, `Sold Out` states, live **`− qty +`** card stepper
- **Multi-mode Cart:** `Dine-in` (Running Table Tab), `Takeaway / Parcel` (auto-selected from Parcel QRs), `Delivery`
- Coupon code validation (`WELCOME10`, `FLAT100`, `WEEKEND15`), live GST calculation & WhatsApp order export
- One-tap **Waiter / Water / Bill** service requests + **⭐ Rate Your Visit** feedback drawer
- Multi-language dish/category toggle

### Owner Dashboard (`/app`)
- **Overview (`/app`):** Active orders, open table alerts, scans today, guest rating & launch checklist
- **Live Kitchen Orders & Running Table Tabs (`/app/orders`):** All multi-round dine-in orders attach to **one open Table Tab** (e.g., `Table 4 · 6 rounds`) — no premature per-round bills! Kitchen tracks `New → Preparing → Ready → Served`
- **Bill Counter & POS Invoices (`/app/bills`):**
  - Close any active table tab in 1 click to merge duplicate items (e.g., `2× Chicken + 2× Chicken = 4× Chicken`) into **one final consolidated GST bill**
  - Automatic single-order billing for `Takeaway / Delivery` orders marked `Served`
  - **Printable A4 Invoice & 80mm Thermal Receipt** (`/app/bills/[id]`) with CGST/SGST 50-50 split, round-off, GSTIN & **dynamic UPI Scan-to-Pay QR code**
  - Shareable guest digital receipt (`/bill/[billNo]`) via WhatsApp + sales **CSV export**
- **Table Alerts (`/app/alerts`):** Live queue for `Waiter`, `Water`, and `Bill` requests
- **Menu Builder (`/app/categories`, `/app/items`, `/app/addons`):** CRUD, reorder, time windows, variants, add-ons, sold-out toggle, CSV export
- **Coupons & Offers (`/app/coupons`):** Percentage or flat discount codes with minimum order rules
- **Guest Reviews (`/app/reviews`):** Average star score and guest comments
- **QR Standee Studio (`/app/qr`):**
  - **3 QR Types:** `🍽️ Dine-in Table`, `👨‍👩‍👧‍👦 Family Table`, and `🛍️ Parcel / Takeaway` (auto-opens menu in `Takeaway` mode!)
  - Bulk generator, type filters (`All` / `Tables` / `Family` / `Parcel`), 4 printable standee templates (*Warm Bistro*, *Espresso Dark*, *Saffron Promo*, *Minimal White*) with Wi-Fi strip & PNG downloads
- **Design, Analytics, Billing & Settings:** Theme customizer, `recharts` scan/order/device analytics + Pro CSV export, Razorpay subscriptions & webhooks + manual UPI approval + GST invoices, S3 image uploads, GSTIN, UPI ID, promo banner & auto-bill toggle

### Super Admin Panel (`/admin`)
- Distinct **Espresso Dark + Saffron** admin sidebar with mobile pill navigation
- Tenant status management (**automatically assigns a 1-year `Pro` plan when upgrading from trial to `active`**) + direct **Plan selector dropdown** (`Trial` / `Starter` / `Pro`)
- Extend access, impersonate any restaurant owner, manage Plans CRUD, approve manual payments, global settings (Razorpay keys, GST %, trial days), and audit logs

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and set your PostgreSQL `DATABASE_URL` and `AUTH_SECRET`.
3. Push schema & seed default plans + Super Admin:
   ```bash
   npx prisma db push
   npm run db:seed
   ```
   Default Super Admin:
   - Email: `admin@menuqr.local`
   - Password: `ChangeMe@123` *(change immediately in production)*
4. *(Optional)* Populate `demo-cafe` with 3 months of realistic client-demo data (5 categories, 22 dishes, 10 tables, coupons, 85 days of analytics, 95 bills, open table tabs & reviews):
   ```bash
   npm run db:seed-demo
   ```
5. Run dev server:
   ```bash
   npm run dev
   ```

---

## Deploy on AWS Amplify Hosting

1. **Create a PostgreSQL Database** (Neon, Supabase, or AWS RDS PostgreSQL) and push schema + seed once:
   ```bash
   DATABASE_URL="postgresql://..." npx prisma db push
   DATABASE_URL="postgresql://..." npm run db:seed
   ```
2. **Connect this GitHub repo in AWS Amplify Hosting** — Amplify auto-detects Next.js SSR and uses the included `amplify.yml` (safe JSON-quoted `.env.production` generation + Prisma `binaryTargets` for OpenSSL 3 + tracing includes).
3. **Add Environment Variables in Amplify Console → Hosting → Environment variables:**
   - `DATABASE_URL` — PostgreSQL connection string
   - `AUTH_SECRET` — random 64-char hex string
   - `APP_URL` — live Amplify URL (e.g. `https://qr-menu-saas-nextjs.amplify.app`)
   - `NEXT_PUBLIC_APP_NAME` — `MenuQR SaaS`
   - *(Optional S3 Uploads)* `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL`
   - *(Optional Razorpay)* `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
4. **Verify health endpoint:** `GET /api/health` → `{"ok": true, "database": "connected"}`.
