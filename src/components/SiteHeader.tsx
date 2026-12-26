import Link from 'next/link';

export function SiteHeader({ isLoggedIn = false, isAdmin = false }: { isLoggedIn?: boolean; isAdmin?: boolean }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand">
          <span className="brand-mark">QR</span>
          <span>MenuQR SaaS</span>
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
              Dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="nav-link">
                Log in
              </Link>
              <Link href="/signup" className="btn btn-primary btn-sm">
                Start Free Trial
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
      <div className="container footer-inner" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <p>© {new Date().getFullYear()} MenuQR SaaS. Turn every table into a digital menu.</p>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <Link href="/demo">Demo Menu</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/login">Login</Link>
        </div>
      </div>
    </footer>
  );
}
