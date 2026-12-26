'use client';

import Link from 'next/link';
import { useState } from 'react';

export interface DisplayPlan {
  id: number;
  name: string;
  slug: string;
  priceMonthly: number;
  priceYearly: number;
  limits: { items: number; categories: number; tables: number };
  features: {
    images?: boolean;
    variants_addons?: boolean;
    whatsapp_order?: boolean;
    analytics?: string;
    multi_language?: boolean;
    remove_branding?: boolean;
    custom_domain?: boolean;
  };
}

export function PricingClient({ plans }: { plans: DisplayPlan[] }) {
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly');

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.5rem' }}>
        <div className="cycle-switch card" style={{ padding: '0.35rem', borderRadius: 999 }}>
          <button
            type="button"
            className={`btn btn-sm ${cycle === 'monthly' ? 'btn-primary' : 'btn-outline'}`}
            style={{ borderRadius: 999, border: 'none' }}
            onClick={() => setCycle('monthly')}
          >
            Monthly
          </button>
          <button
            type="button"
            className={`btn btn-sm ${cycle === 'yearly' ? 'btn-primary' : 'btn-outline'}`}
            style={{ borderRadius: 999, border: 'none' }}
            onClick={() => setCycle('yearly')}
          >
            Yearly (Save ~17%)
          </button>
        </div>
      </div>

      <div className="pricing-grid">
        {plans.map((plan) => {
          const isPro = plan.slug === 'pro';
          const price = cycle === 'yearly' && plan.priceYearly > 0 ? plan.priceYearly : plan.priceMonthly;
          const period = plan.priceMonthly === 0 ? '14 days' : cycle === 'yearly' ? '/year' : '/month';
          const fmtLimit = (v: number) => (v === -1 ? 'Unlimited' : String(v));

          return (
            <div key={plan.id} className={`card pricing-card ${isPro ? 'is-featured' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3>{plan.name}</h3>
                {isPro && <span className="badge" style={{ marginBottom: 0 }}>Most Popular</span>}
              </div>
              <div className="pricing-amount">
                <strong>{price === 0 ? 'Free' : `₹${price.toLocaleString('en-IN')}`}</strong>
                <span>{period}</span>
              </div>
              <ul className="plan-features">
                <li>✓ {fmtLimit(plan.limits.items)} Menu Items</li>
                <li>✓ {fmtLimit(plan.limits.categories)} Categories</li>
                <li>✓ {fmtLimit(plan.limits.tables)} Table QR Codes</li>
                <li>✓ Item Photos &amp; Dietary Tags</li>
                <li>{plan.features.variants_addons ? '✓' : '—'} Variants &amp; Add-ons</li>
                <li>✓ WhatsApp Ordering &amp; Call Waiter</li>
                <li>✓ {plan.features.analytics === 'advanced' ? 'Advanced Analytics + CSV Export' : 'Basic Scan Analytics'}</li>
                <li>{plan.features.multi_language ? '✓' : '—'} Multi-Language Menu</li>
                <li>{plan.features.remove_branding ? '✓' : '—'} Remove MenuQR Branding</li>
                <li>{plan.features.custom_domain ? '✓' : '—'} Custom Domain Ready</li>
              </ul>
              <Link href="/signup" className={`btn btn-block ${isPro ? 'btn-primary' : 'btn-outline'}`}>
                {price === 0 ? 'Start 14-Day Trial' : `Choose ${plan.name}`}
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
