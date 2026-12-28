import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { getCurrentPlan, getSubscriptionState } from '@/lib/plan-guard';

export const dynamic = 'force-dynamic';

export default async function DashboardOverviewPage() {
  const user = await requireOwnerSession();
  if (!user) return null;
  const rid = user.restaurantId;

  const [restaurant, categoriesCount, itemsCount, tablesCount, scansToday, openOrders, openAlerts, reviewAgg, plan] = await Promise.all([
    prisma.restaurant.findUniqueOrThrow({ where: { id: rid } }),
    prisma.category.count({ where: { restaurantId: rid } }),
    prisma.item.count({ where: { restaurantId: rid } }),
    prisma.diningTable.count({ where: { restaurantId: rid } }),
    prisma.scanLog.count({
      where: { restaurantId: rid, event: 'scan', createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } },
    }),
    prisma.order.count({ where: { restaurantId: rid, status: { in: ['new', 'preparing'] } } }).catch(() => 0),
    prisma.serviceRequest.count({ where: { restaurantId: rid, status: 'open' } }).catch(() => 0),
    prisma.review.aggregate({ where: { restaurantId: rid }, _avg: { rating: true }, _count: { rating: true } }).catch(() => ({ _avg: { rating: null }, _count: { rating: 0 } })),
    getCurrentPlan(rid),
  ]);

  const subState = getSubscriptionState(restaurant);
  const checklist = [
    { label: 'Add WhatsApp number, promo banner & GST %', done: Boolean(restaurant.whatsapp || restaurant.address), href: '/app/settings' },
    { label: 'Create your first menu category', done: categoriesCount > 0, href: '/app/categories' },
    { label: 'Add menu items with appetizing photos', done: itemsCount > 0, href: '/app/items' },
    { label: 'Generate styled table QR standees', done: tablesCount > 0, href: '/app/qr' },
  ];

  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.7rem' }}>Welcome back, {restaurant.name}</h1>
          <p className="muted-text">
            Plan: <strong>{plan.name}</strong>
            {subState.trialDaysLeft !== null && restaurant.status === 'trial'
              ? ` · ${subState.trialDaysLeft} trial day(s) left`
              : ''}
          </p>
        </div>
        <div className="head-actions">
          <Link href="/app/orders" className="btn btn-primary btn-sm">🍳 Orders ({openOrders})</Link>
          <Link href="/app/alerts" className="btn btn-accent btn-sm">🔔 Alerts ({openAlerts})</Link>
          <Link href="/app/qr" className="btn btn-outline btn-sm">QR Standees</Link>
        </div>
      </div>

      <div className="dash-grid-stats">
        <div className="stat-card"><span className="stat-label">Active Orders</span><strong className="stat-value" style={{ color: 'var(--color-primary)' }}>{openOrders}</strong></div>
        <div className="stat-card"><span className="stat-label">Open Alerts</span><strong className="stat-value">{openAlerts}</strong></div>
        <div className="stat-card"><span className="stat-label">Scans Today</span><strong className="stat-value">{scansToday}</strong></div>
        <div className="stat-card"><span className="stat-label">Guest Rating</span><strong className="stat-value">⭐ {(reviewAgg._avg.rating ?? 0).toFixed(1)}</strong></div>
      </div>

      <div className="dash-two-col">
        <div className="card">
          <div className="card-head">
            <div>
              <h2>Launch Checklist</h2>
              <p className="muted-text">Complete these steps to go live on every table.</p>
            </div>
          </div>
          <ul className="checklist">
            {checklist.map((step) => (
              <li key={step.label} className={`checklist-item ${step.done ? 'is-done' : ''}`}>
                <span className="check-dot">{step.done ? '✓' : ''}</span>
                <span className="check-label">{step.label}</span>
                <Link href={step.href} className="btn btn-outline btn-sm">{step.done ? 'Edit' : 'Set up'}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <h2>Your Live Menu Link</h2>
              <p className="muted-text">Print on table standees or share on Instagram &amp; Google Maps.</p>
            </div>
          </div>
          <div className="public-url-box"><code>/m/{restaurant.slug}</code></div>
          <div className="quick-actions-row">
            <Link href={`/m/${restaurant.slug}`} target="_blank" className="btn btn-primary btn-sm">Open Menu ↗</Link>
            <Link href="/app/coupons" className="btn btn-outline btn-sm">Create Coupon</Link>
            <Link href="/app/design" className="btn btn-outline btn-sm">Customize Theme</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
