'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';

export function SiteHeader({ isLoggedIn = false, isAdmin = false }: { isLoggedIn?: boolean; isAdmin?: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand" onClick={() => setOpen(false)}>
          <span className="brand-mark">MQ</span>
          <span>MenuQR</span>
        </Link>

        {/* Desktop Nav */}
        <nav className="nav-links nav-desktop">
          <Link href="/demo" className="nav-link">Live Demo</Link>
          <Link href="/pricing" className="nav-link">Pricing</Link>
          {isLoggedIn ? (
            <Link href={isAdmin ? '/admin' : '/app'} className="btn btn-primary btn-sm">Dashboard →</Link>
          ) : (
            <>
              <Link href="/login" className="nav-link">Log in</Link>
              <Link href="/signup" className="btn btn-primary btn-sm">Start Free</Link>
            </>
          )}
        </nav>

        {/* Mobile Compact Actions + Hamburger */}
        <div className="nav-mobile-actions">
          <Link href={isLoggedIn ? (isAdmin ? '/admin' : '/app') : '/signup'} className="btn btn-primary btn-sm">
            {isLoggedIn ? 'Dashboard' : 'Start Free'}
          </Link>
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {open && (
        <nav className="site-mobile-menu">
          <Link href="/demo" className="mobile-menu-link" onClick={() => setOpen(false)}>Live Demo Menu</Link>
          <Link href="/pricing" className="mobile-menu-link" onClick={() => setOpen(false)}>Pricing</Link>
          {isLoggedIn ? (
            <Link href={isAdmin ? '/admin' : '/app'} className="btn btn-primary btn-block" onClick={() => setOpen(false)}>
              Open Dashboard →
            </Link>
          ) : (
            <>
              <Link href="/login" className="mobile-menu-link" onClick={() => setOpen(false)}>Log in</Link>
              <Link href="/signup" className="btn btn-primary btn-block" onClick={() => setOpen(false)}>
                Start 14-Day Free Trial →
              </Link>
            </>
          )}
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div>
          <strong style={{ color: '#fff', fontFamily: 'var(--font-display)', fontSize: '1.1rem' }}>MenuQR SaaS</strong>
          <p style={{ margin: '0.25rem 0 0' }}>Warm digital QR menus, live orders &amp; table hospitality for modern restaurants.</p>
        </div>
        <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
          <Link href="/demo">Live Demo</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/login">Login</Link>
          <Link href="/signup">Start Free Trial</Link>
        </div>
      </div>
    </footer>
  );
}
