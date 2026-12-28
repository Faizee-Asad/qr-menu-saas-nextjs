import Link from 'next/link';

export function SiteHeader({ isLoggedIn = false, isAdmin = false }: { isLoggedIn?: boolean; isAdmin?: boolean }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand">
          <span className="brand-mark">MQ</span>
          <span>MenuQR</span>
        </Link>
        <nav className="nav-links">
          <Link href="/demo" className="nav-link">
            Live Demo
          </Link>
          <Link href="/pricing" className="nav-link">
            Pricing
          </Link>
          {isLoggedIn ? (
            <Link href={isAdmin ? '/admin' : '/app'} className="btn btn-primary btn-sm">
              Dashboard →
            </Link>
          ) : (
            <>
              <Link href="/login" className="nav-link">
                Log in
              </Link>
              <Link href="/signup" className="btn btn-primary btn-sm">
                Start Free
              </Link>
            </>
          )}
        </nav>
      </div>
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
