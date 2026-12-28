'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import '@/styles/dashboard.css';

const ADMIN_NAV = [
  { href: '/admin', label: 'Overview', icon: '📊' },
  { href: '/admin/restaurants', label: 'Restaurants', icon: '🏪' },
  { href: '/admin/plans', label: 'Plans', icon: '📦' },
  { href: '/admin/payments', label: 'Payments', icon: '💳' },
  { href: '/admin/settings', label: 'Global Settings', icon: '⚙️' },
  { href: '/admin/logs', label: 'Audit Logs', icon: '📝' },
];

export function AdminShell({
  children,
  adminName,
  adminEmail,
}: {
  children: React.ReactNode;
  adminName: string;
  adminEmail: string;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  return (
    <div className="dash-body">
      <div className="dash-shell">
        <aside className="dash-sidebar admin-sidebar">
          <div className="dash-brand">
            <Link href="/admin" className="brand">
              <span className="brand-mark" style={{ background: '#e89a2c', color: '#1f1714' }}>SA</span>
              <span>Super Admin</span>
            </Link>
          </div>
          <nav className="dash-nav">
            {ADMIN_NAV.map((item) => {
              const active = item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href} className={`dash-nav-link ${active ? 'is-active' : ''}`}>
                  <span>{item.icon} {item.label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="dash-sidebar-footer">
            <div className="user-summary">
              <strong>{adminName}</strong>
              <span>{adminEmail}</span>
            </div>
            <button type="button" className="btn btn-outline btn-sm btn-block" onClick={logout}>Log out</button>
          </div>
        </aside>
        <div className="dash-main-wrap">
          <header className="dash-topbar">
            <div className="dash-topbar-left">
              <Link href="/admin" className="brand mobile-brand">
                <span className="brand-mark" style={{ background: '#e89a2c', color: '#1f1714' }}>SA</span>
              </Link>
              <span className="desktop-page-title">MenuQR Platform Admin</span>
            </div>
            <div className="dash-topbar-actions">
              <Link href="/demo" target="_blank" className="btn btn-outline btn-sm">Demo ↗</Link>
              <button type="button" className="btn btn-outline btn-sm mobile-logout" onClick={logout}>Exit</button>
            </div>
          </header>
          <nav className="dash-mobile-pills">
            {ADMIN_NAV.map((item) => {
              const active = item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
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
      </div>
    </div>
  );
}
