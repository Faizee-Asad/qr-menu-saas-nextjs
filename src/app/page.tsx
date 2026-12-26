import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { SiteFooter, SiteHeader } from '@/components/SiteHeader';
import { PricingClient, type DisplayPlan } from '@/components/PricingClient';

export const dynamic = 'force-dynamic';

const FALLBACK_PLANS: DisplayPlan[] = [
  {
    id: 1,
    name: 'Trial (14 Days)',
    slug: 'trial',
    priceMonthly: 0,
    priceYearly: 0,
    limits: { items: 50, categories: 10, tables: 5 },
    features: { images: true, variants_addons: false, whatsapp_order: true, analytics: 'basic' },
  },
  {
    id: 2,
    name: 'Starter',
    slug: 'starter',
    priceMonthly: 299,
    priceYearly: 2990,
    limits: { items: 150, categories: 30, tables: 25 },
    features: { images: true, variants_addons: true, whatsapp_order: true, analytics: 'basic' },
  },
  {
    id: 3,
    name: 'Pro',
    slug: 'pro',
    priceMonthly: 699,
    priceYearly: 6990,
    limits: { items: -1, categories: -1, tables: -1 },
    features: {
      images: true,
      variants_addons: true,
      whatsapp_order: true,
      analytics: 'advanced',
      multi_language: true,
      remove_branding: true,
      custom_domain: true,
    },
  },
];

async function loadPlans(): Promise<DisplayPlan[]> {
  try {
    const rows = await prisma.plan.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } });
    if (rows.length === 0) return FALLBACK_PLANS;
    return rows.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      priceMonthly: Number(p.priceMonthly),
      priceYearly: Number(p.priceYearly),
      limits: p.limitsJson as DisplayPlan['limits'],
      features: p.featuresJson as DisplayPlan['features'],
    }));
  } catch {
    return FALLBACK_PLANS;
  }
}

export default async function HomePage() {
  const user = await getCurrentUser().catch(() => null);
  const plans = await loadPlans();

  return (
    <>
      <SiteHeader isLoggedIn={Boolean(user)} isAdmin={user?.role === 'super_admin'} />
      <main className="main-content" style={{ paddingTop: 0 }}>
        <section className="landing-hero">
          <div className="container hero-grid">
            <div className="hero-copy">
              <span className="badge">14-day free trial · No credit card required</span>
              <h1>Turn every table into a digital QR menu in minutes.</h1>
              <p className="lead">
                Create a fast, mobile-first menu for your restaurant or café. Print table QR codes, take WhatsApp orders,
                call waiter in one tap, and track every scan in real time.
              </p>
              <div className="hero-actions">
                <Link href="/signup" className="btn btn-primary">
                  Start Free Trial →
                </Link>
                <Link href="/demo" className="btn btn-outline">
                  View Live Demo Menu
                </Link>
              </div>
              <p className="hero-trust">Built on Next.js &amp; PostgreSQL · Ready for AWS Amplify &amp; S3</p>
            </div>
            <div className="hero-mockup-wrap">
              <div className="phone-mockup">
                <div className="phone-notch" />
                <div className="phone-screen">
                  <div className="mock-header">
                    <strong>Spice Garden Bistro</strong>
                    <span className="mock-table">Table 4</span>
                  </div>
                  <div className="mock-search">🔍 Search dishes...</div>
                  <div className="mock-tabs">
                    <span className="is-on">Starters</span>
                    <span>Pizzas</span>
                    <span>Drinks</span>
                  </div>
                  <div className="mock-item">
                    <div>
                      <div className="mock-item-name">Smoked Paneer Tikka</div>
                      <div className="mock-item-price">₹180 · Veg</div>
                    </div>
                    <span className="mock-add">+ ADD</span>
                  </div>
                  <div className="mock-item">
                    <div>
                      <div className="mock-item-name">Margherita Classica</div>
                      <div className="mock-item-price">₹340 · Bestseller</div>
                    </div>
                    <span className="mock-add">+ ADD</span>
                  </div>
                  <div className="mock-item is-dim">
                    <div>
                      <div className="mock-item-name">Truffle Burrata</div>
                      <div className="mock-item-price">Sold Out</div>
                    </div>
                  </div>
                  <div className="mock-cart-bar">
                    <span>2 items · ₹520</span>
                    <span>WhatsApp →</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-section section-alt">
          <div className="container">
            <div className="section-head">
              <h2>How it works</h2>
              <p>Go live on every table in under 10 minutes.</p>
            </div>
            <div className="steps-grid">
              <div className="card step-card">
                <div className="step-num">1</div>
                <h3>Sign up &amp; brand your menu</h3>
                <p>Add your restaurant logo, Wi-Fi details, currency, WhatsApp number, and choose from 5 menu themes.</p>
              </div>
              <div className="card step-card">
                <div className="step-num">2</div>
                <h3>Add categories &amp; dishes</h3>
                <p>Set prices, photos, variants (Half/Full), add-ons, veg/non-veg dots, and one-tap sold-out toggles.</p>
              </div>
              <div className="card step-card">
                <div className="step-num">3</div>
                <h3>Print table QR codes</h3>
                <p>Generate unique QR standees for every table, track scans, and accept direct WhatsApp orders.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-section">
          <div className="container">
            <div className="section-head">
              <h2>Everything a modern restaurant needs</h2>
              <p>Multi-tenant SaaS built for speed, security, and mobile guests.</p>
            </div>
            <div className="features-grid">
              {[
                ['🍽️ Digital Menu', 'Categories, items, variants, add-ons, veg/non-veg badges, time-based menus, and sold-out toggle.'],
                ['📱 Table QR Studio', 'Styled QR code generator per table with printable A4 standee sheets and instant downloads.'],
                ['💬 WhatsApp Ordering', 'Floating cart builds a clean formatted WhatsApp order and notifies staff with Call Waiter.'],
                ['📊 Scan Analytics', 'Track scans today, 7d, 30d, top dishes, table activity, and device breakdown with interactive charts.'],
                ['💳 Razorpay Subscriptions', 'Monthly & yearly plans, server-side plan limits, webhooks, manual UPI approval, and GST invoices.'],
                ['🛡️ Super Admin Panel', 'Manage tenants, extend trials, impersonate owners, configure global Razorpay keys, and audit logs.'],
              ].map(([title, desc]) => (
                <div key={title} className="card feature-card">
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section section-alt">
          <div className="container">
            <div className="section-head">
              <h2>Simple, transparent pricing</h2>
              <p>Start free for 14 days. Upgrade only when your restaurant grows.</p>
            </div>
            <PricingClient plans={plans} />
          </div>
        </section>

        <section className="landing-section">
          <div className="container">
            <div className="card cta-banner">
              <h2>Ready to ditch printed PDF menus?</h2>
              <p>Launch your mobile QR menu today with our 14-day free trial.</p>
              <Link href="/signup" className="btn btn-accent">
                Create Your Free Menu →
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
