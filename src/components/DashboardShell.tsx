'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import '@/styles/dashboard.css';

interface ShellProps {
  children: React.ReactNode;
  restaurantName: string;
  restaurantSlug: string;
  restaurantStatus: string;
  userName: string;
  userEmail: string;
  announcement?: string;
  impersonating?: boolean;
  openOrdersCount?: number;
  openAlertsCount?: number;
  unpaidBillsCount?: number;
}

const NAV_ITEMS = [
  { href: '/app', label: 'Overview', icon: '📊' },
  { href: '/app/orders', label: 'Live Orders', icon: '🍳', badgeKey: 'orders' as const },
  { href: '/app/bills', label: 'Bills & POS', icon: '🧾', badgeKey: 'bills' as const },
  { href: '/app/sales', label: 'Sales Report', icon: '💰' },
  { href: '/app/alerts', label: 'Table Alerts', icon: '🔔', badgeKey: 'alerts' as const },
  { href: '/app/categories', label: 'Categories', icon: '📁' },
  { href: '/app/items', label: 'Menu Items', icon: '🍽️' },
  { href: '/app/addons', label: 'Add-ons', icon: '➕' },
  { href: '/app/coupons', label: 'Coupons', icon: '🎟️' },
  { href: '/app/reviews', label: 'Reviews', icon: '⭐' },
  { href: '/app/qr', label: 'QR Standees', icon: '📱' },
  { href: '/app/design', label: 'Theme & Design', icon: '🎨' },
  { href: '/app/analytics', label: 'Analytics', icon: '📈' },
  { href: '/app/billing', label: 'Billing & Plan', icon: '💳' },
  { href: '/app/settings', label: 'Settings', icon: '⚙️' },
  { href: '/app/profile', label: 'Profile', icon: '👤' },
];

export function DashboardShell({
  children,
  restaurantName,
  restaurantSlug,
  restaurantStatus,
  userName,
  userEmail,
  announcement,
  impersonating = false,
  openOrdersCount = 0,
  openAlertsCount = 0,
  unpaidBillsCount = 0,
}: ShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  const stopImpersonate = async () => {
    const res = await fetch('/api/auth/stop-impersonate', { method: 'POST' });
    const data = await res.json();
    router.push(data.redirect || '/admin/restaurants');
    router.refresh();
  };

  const badgeCount = (key?: 'orders' | 'alerts' | 'bills') => {
    if (key === 'orders') return openOrdersCount;
    if (key === 'alerts') return openAlertsCount;
    if (key === 'bills') return unpaidBillsCount;
    return 0;
  };

  return (
    <div className="dash-body">
      <div className="dash-shell">
        <aside className="dash-sidebar">
          <div className="dash-brand">
            <Link href="/app" className="brand">
              <span className="brand-mark">MQ</span>
              <span>MenuQR</span>
            </Link>
          </div>
          <div className="dash-tenant-pill">
            <div className="dash-tenant-name">{restaurantName}</div>
            <div className="dash-tenant-meta">
              <span className={`status-pill status-${restaurantStatus}`}>{restaurantStatus}</span>
              <span className="slug-hint">/m/{restaurantSlug}</span>
            </div>
          </div>
          <nav className="dash-nav">
            {NAV_ITEMS.map((item) => {
              const active = item.href === '/app' ? pathname === '/app' : pathname.startsWith(item.href);
              const count = badgeCount(item.badgeKey);
              return (
                <Link key={item.href} href={item.href} className={`dash-nav-link ${active ? 'is-active' : ''}`}>
                  <span>{item.icon} {item.label}</span>
                  {count > 0 && <span className="status-pill status-new">{count}</span>}
                </Link>
              );
            })}
          </nav>
          <div className="dash-sidebar-footer">
            <div className="user-summary">
              <strong>{userName}</strong>
              <span>{userEmail}</span>
            </div>
            <button type="button" className="btn btn-outline btn-sm btn-block" onClick={logout}>Log out</button>
          </div>
        </aside>

        <div className="dash-main-wrap">
          <header className="dash-topbar">
            <div className="dash-topbar-left">
              <Link href="/app" className="brand mobile-brand"><span className="brand-mark">MQ</span></Link>
              <span className="desktop-page-title">{restaurantName}</span>
            </div>
            <div className="dash-topbar-actions">
              {impersonating && (
                <button type="button" className="btn btn-accent btn-sm" onClick={stopImpersonate}>Return to Admin</button>
              )}
              <Link href={`/m/${restaurantSlug}`} target="_blank" className="btn btn-outline btn-sm">Live Menu ↗</Link>
              <button type="button" className="btn btn-outline btn-sm mobile-logout" onClick={logout}>Exit</button>
            </div>
          </header>
          {announcement && <div className="dash-announcement"><strong>Notice:</strong> {announcement}</div>}
          <nav className="dash-mobile-pills">
            {NAV_ITEMS.map((item) => {
              const active = item.href === '/app' ? pathname === '/app' : pathname.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href} className={`dash-mobile-pill ${active ? 'is-active' : ''}`}>
                  <span>{item.icon} {item.label}</span>
                </Link>
              );
            })}
          </nav>
          <main className="dash-content">
            <div className="dash-content-inner">{children}</div>
          </main>
        </div>

        <nav className="mobile-bottom-nav">
          {[
            { href: '/app', label: 'Home', icon: '📊' },
            { href: '/app/orders', label: 'Orders', icon: '🍳' },
            { href: '/app/alerts', label: 'Alerts', icon: '🔔' },
            { href: '/app/items', label: 'Menu', icon: '🍽️' },
            { href: '/app/qr', label: 'QR', icon: '📱' },
          ].map((item) => {
            const active = item.href === '/app' ? pathname === '/app' : pathname.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href} className={`bottom-nav-item ${active ? 'is-active' : ''}`}>
                <span className="bottom-nav-icon">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
