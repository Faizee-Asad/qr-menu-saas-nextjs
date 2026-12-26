# MenuQR SaaS — Next.js + PostgreSQL (AWS Amplify Ready)

Full conversion of the PHP/MySQL `qr-menu-saas` application into **Next.js 15 App Router (TypeScript)** + **PostgreSQL (Prisma ORM)** + **AWS S3 uploads**, ready for deployment on **AWS Amplify Hosting**.

## What Was Converted

- **Public Pages:** `/` (landing page), `/pricing`, `/demo` (live interactive demo menu), `/m/[slug]` (multi-tenant QR menu with search, veg filter, themes, variants, add-ons, WhatsApp cart, Call Waiter, multi-language switch), `/manifest.json`, `/sitemap.xml`
- **Auth:** `/login`, `/signup` (creates restaurant + 14-day trial), `/forgot-password`, `/reset-password` (HMAC-signed `HttpOnly` session cookies, bcrypt compatible with legacy PHP `$2y$` hashes)
- **Owner Dashboard (`/app`):**
  - Overview + launch checklist + scan stats
  - Categories CRUD + reorder + time-window availability
  - Menu Items CRUD + variants + add-ons + tags + sold-out/visibility toggles + CSV export
  - Add-on Groups CRUD
  - QR Studio & Table QR generator (`qrcode`, printable sheets, PNG download)
  - Theme & Design customizer (5 themes, color, font)
  - Scan Analytics (`recharts` bar chart, top dishes, scans by table, Pro CSV export)
  - Billing & Subscriptions (Razorpay checkout + webhook + manual UPI/bank approval + GST invoice)
  - Restaurant Settings (S3 image upload with inline fallback, Wi-Fi, currency, WhatsApp, Call Waiter)
  - Owner Profile & Password change
- **Super Admin Panel (`/admin`):**
  - Platform overview & KPIs
  - Restaurants management (status change, extend trial, impersonate owner + return banner)
  - Subscription Plans CRUD (limits & feature flags)
  - Payments & Manual UPI Approval
  - Global Settings (site name, trial days, GST %, Razorpay keys)
  - Audit Logs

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
   - Password: `ChangeMe@123` (**change immediately in production**)
4. Start dev server:
   ```bash
   npm run dev
   ```

## Deploy on AWS Amplify Hosting

1. **Create a PostgreSQL Database** (any one):
   - **Neon** (free tier, serverless Postgres — fastest setup)
   - **Supabase** (free tier, Postgres + pooling)
   - **AWS RDS for PostgreSQL** (native AWS)
   Run once from your machine against that database:
   ```bash
   DATABASE_URL="postgresql://..." npx prisma db push
   DATABASE_URL="postgresql://..." npm run db:seed
   ```
2. **Push this folder (`qr-menu-saas-nextjs`) to a GitHub repository.**
3. **Connect GitHub repo in AWS Amplify Hosting:**
   - Amplify automatically detects Next.js SSR and the included `amplify.yml`.
4. **Add Environment Variables in Amplify Console → Hosting → Environment variables:**
   - `DATABASE_URL` — PostgreSQL connection string
   - `AUTH_SECRET` — random 64-char hex string
   - `APP_URL` — your live Amplify URL (e.g. `https://main.xxxxxx.amplifyapp.com`)
   - `NEXT_PUBLIC_APP_NAME` — `MenuQR SaaS`
   - *(Optional for large image uploads)* `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL`
   - *(Optional for Razorpay)* `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
5. **Deploy!** Verify health endpoint at `/api/health`.
