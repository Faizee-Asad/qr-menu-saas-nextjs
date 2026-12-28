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
      <main>
        {/* Hero */}
        <section className="landing-hero">
          <div className="container hero-grid">
            <div className="hero-copy">
              <span className="badge badge-spice">🍽️ Built for restaurants, cafés &amp; cloud kitchens</span>
              <h1>
                Menus that look good enough to <em>order twice.</em>
              </h1>
              <p className="lead">
                Replace dull PDFs with a warm, photo-rich QR menu. Take dine-in, takeaway &amp; delivery orders via
                WhatsApp, manage a live kitchen board, apply coupons, and answer waiter calls from every table.
              </p>
              <div className="hero-actions">
                <Link href="/signup" className="btn btn-primary">
                  Start 14-Day Free Trial →
                </Link>
                <Link href="/demo" className="btn btn-outline">
                  Explore Live Demo
                </Link>
              </div>
              <div className="hero-metrics">
                <div className="hero-metric">
                  <strong>10 min</strong>
                  <span>Setup to live QR</span>
                </div>
                <div className="hero-metric">
                  <strong>0%</strong>
                  <span>Order commission</span>
                </div>
                <div className="hero-metric">
                  <strong>5 Themes</strong>
                  <span>Warm &amp; dark styles</span>
                </div>
                <div className="hero-metric">
                  <strong>Live Board</strong>
                  <span>Orders &amp; alerts</span>
                </div>
              </div>
            </div>

            <div className="hero-visual-stage">
              <img src="/img/hero-food.jpg" alt="Artisan restaurant spread" className="hero-backdrop-photo" />
              <div className="hero-float-badge">
                <span style={{ fontSize: '1.3rem' }}>⭐</span>
                <div>
                  <strong>4.8 Guest Rating</strong>
                  <span>Live orders + instant waiter alerts</span>
                </div>
              </div>
              <div className="hero-float-phone">
                <div className="hero-float-screen">
                  <img src="/img/demo-cover.jpg" alt="Spice Garden Bistro" className="hf-img" />
                  <div className="hf-title-row">
                    <strong>Spice Garden</strong>
                    <span className="hf-pill">Table 4</span>
                  </div>
                  <div className="hf-item">
                    <img src="/img/dish-paneer.jpg" alt="Paneer Tikka" />
                    <div>
                      <strong>Smoked Paneer Tikka</strong>
                      <span>₹180 · Bestseller</span>
                    </div>
                  </div>
                  <div className="hf-item">
                    <img src="/img/dish-margherita.jpg" alt="Margherita" />
                    <div>
                      <strong>Margherita Classica</strong>
                      <span>₹340 · Wood-fired</span>
                    </div>
                  </div>
                  <div className="hf-cart">
                    <span>2 items · ₹520</span>
                    <span>Order →</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Dark Espresso Dish & Theme Showcase */}
        <section className="landing-section section-espresso">
          <div className="container">
            <div className="section-head">
              <span className="section-eyebrow">Made for appetite</span>
              <h2>Your signature dishes deserve editorial presentation</h2>
              <p>Guests browse crisp photos, customize variants &amp; toppings, apply promo codes, and order in seconds — zero app download.</p>
            </div>
            <div className="dish-showcase-grid">
              {[
                { img: '/img/dish-paneer.jpg', title: 'Smoked Paneer Tikka', price: '₹180+ · Veg' },
                { img: '/img/dish-chicken.jpg', title: 'Crispy Pepper Chicken', price: '₹295 · Chef Special' },
                { img: '/img/dish-margherita.jpg', title: 'Margherita Classica', price: '₹340+ · Wood-Fired' },
                { img: '/img/dish-mousse.jpg', title: 'Belgian Chocolate Mousse', price: '₹210 · Bestseller' },
              ].map((d) => (
                <div key={d.title} className="dish-showcase-card">
                  <img src={d.img} alt={d.title} />
                  <div className="dish-showcase-body">
                    <strong>{d.title}</strong>
                    <span>{d.price}</span>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ textAlign: 'center', marginTop: '2rem' }}>
              <Link href="/demo" className="btn btn-accent">
                Try Interactive Demo Menu →
              </Link>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="landing-section section-alt">
          <div className="container">
            <div className="section-head">
              <span className="section-eyebrow">Simple Setup</span>
              <h2>From menu to every table in 3 steps</h2>
              <p>No hardware, no POS lock-in, and zero commission per order.</p>
            </div>
            <div className="steps-grid">
              <div className="card step-card">
                <div className="step-num">1</div>
                <h3>Brand your digital menu</h3>
                <p>Upload your logo, cover photo, Wi-Fi details, GST %, promo banner, and pick your favorite warm or dark theme.</p>
              </div>
              <div className="card step-card">
                <div className="step-num">2</div>
                <h3>Add dishes, offers &amp; coupons</h3>
                <p>Organize categories, add Half/Full variants, extra toppings, veg/non-veg dots, and discount codes like FLAT10.</p>
              </div>
              <div className="card step-card">
                <div className="step-num">3</div>
                <h3>Print standees &amp; serve faster</h3>
                <p>Generate styled table QR standees. Receive orders on your live board and WhatsApp, plus instant waiter/bill alerts.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section className="landing-section">
          <div className="container">
            <div className="section-head">
              <span className="section-eyebrow">Complete Hospitality Suite</span>
              <h2>Everything a busy restaurant floor needs</h2>
              <p>Built for speed on guests&apos; phones and clarity for your kitchen &amp; staff.</p>
            </div>
            <div className="features-grid">
              {[
                ['🍳', 'Live Kitchen Order Board', 'Every table, takeaway, or delivery order lands in your real-time board with New → Preparing → Ready → Served workflow.'],
                ['🔔', 'Waiter, Water & Bill Alerts', 'One-tap table requests for Call Waiter, Drinking Water, or Check Please — resolved cleanly by floor staff.'],
                ['🎟️', 'Coupons & Happy Hour Banner', 'Run flat or percentage promo codes with minimum order rules and highlight specials in a top menu banner.'],
                ['💬', 'WhatsApp + GST Cart', 'Guests pick Dine-in, Takeaway, or Delivery with automatic subtotal, coupon discount, and GST breakdown.'],
                ['📱', 'Branded QR Standee Studio', 'Pick from 4 print-ready standee styles (Bistro, Minimal, Dark Lounge, Saffron) complete with table labels & Wi-Fi info.'],
                ['⭐', 'Guest Ratings & Analytics', 'Collect 1–5 star dining feedback and track peak scan hours, top dishes, device breakdown & table traffic.'],
              ].map(([icon, title, desc]) => (
                <div key={title} className="card feature-card">
                  <div className="feature-icon">{icon}</div>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section className="landing-section section-alt">
          <div className="container">
            <div className="section-head">
              <span className="section-eyebrow">Fair Pricing</span>
              <h2>Simple plans that grow with your tables</h2>
              <p>Start free for 14 days — no credit card required.</p>
            </div>
            <PricingClient plans={plans} />
          </div>
        </section>

        {/* CTA Banner */}
        <section className="landing-section">
          <div className="container">
            <div className="cta-banner">
              <h2>Give your guests a menu they&apos;ll love opening</h2>
              <p>Launch your photo-rich QR menu, coupons, and live order board in under 10 minutes.</p>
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
