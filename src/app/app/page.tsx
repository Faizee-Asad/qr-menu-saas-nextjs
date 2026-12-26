import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { getCurrentPlan, getSubscriptionState } from '@/lib/plan-guard';

export const dynamic = 'force-dynamic';

export default async function DashboardOverviewPage() {
  const user = await requireOwnerSession();
  if (!user) return null;
  const rid = user.restaurantId;

  const [restaurant, categoriesCount, itemsCount, tablesCount, totalScans, scansToday, plan] = await Promise.all([
    prisma.restaurant.findUniqueOrThrow({ where: { id: rid } }),
    prisma.category.count({ where: { restaurantId: rid } }),
    prisma.item.count({ where: { restaurantId: rid } }),
    prisma.diningTable.count({ where: { restaurantId: rid } }),
    prisma.scanLog.count({ where: { restaurantId: rid, event: 'scan' } }),
    prisma.scanLog.count({
      where: {
        restaurantId: rid,
        event: 'scan',
        createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
      },
    }),
    getCurrentPlan(rid),
  ]);

  const subState = getSubscriptionState(restaurant);
  const checklist = [
    { label: 'Complete restaurant profile & WhatsApp number', done: Boolean(restaurant.whatsapp || restaurant.address), href: '/app/settings' },
    { label: 'Create your first menu category', done: categoriesCount > 0, href: '/app/categories' },
    { label: 'Add menu items with prices', done: itemsCount > 0, href: '/app/items' },
    { label: 'Generate table QR codes', done: tablesCount > 0, href: '/app/qr' },
  ];

  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Dashboard Overview</h1>
          <p className="muted-text">
            Plan: <strong>{plan.name}</strong>
            {subState.trialDaysLeft !== null && restaurant.status === 'trial'
              ? ` · ${subState.trialDaysLeft} trial day(s) left`
              : ''}
          </p>
        </div>
        <div className="head-actions">
          <Link href="/app/items" className="btn btn-primary btn-sm">+ Manage Menu</Link>
          <Link href="/app/qr" className="btn btn-outline btn-sm">Print QR Codes</Link>
        </div>
      </div>

      <div className="dash-grid-stats">
        <div className="stat-card">
          <span className="stat-label">Categories</span>
          <strong className="stat-value">{categoriesCount}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Menu Items</span>
          <strong className="stat-value">{itemsCount}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Tables</span>
          <strong className="stat-value">{tablesCount}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Scans Today / Total</span>
          <strong className="stat-value">{scansToday} / {totalScans}</strong>
        </div>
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
                <Link href={step.href} className="btn btn-outline btn-sm">
                  {step.done ? 'Edit' : 'Set up'}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <h2>Your Public Menu Link</h2>
              <p className="muted-text">Share on Google Maps, Instagram bio, or table QR codes.</p>
            </div>
          </div>
          <div className="public-url-box">
            <code>/m/{restaurant.slug}</code>
          </div>
          <div className="quick-actions-row">
            <Link href={`/m/${restaurant.slug}`} target="_blank" className="btn btn-primary btn-sm">Open Menu ↗</Link>
            <Link href="/app/design" className="btn btn-outline btn-sm">Customize Theme</Link>
            <Link href="/app/billing" className="btn btn-outline btn-sm">Upgrade Plan</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
