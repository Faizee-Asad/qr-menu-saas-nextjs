'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SiteHeader } from '@/components/SiteHeader';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid email or password.');
        return;
      }
      router.push(data.redirect || '/app');
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <SiteHeader />
      <div className="auth-split-wrap">
        <div className="auth-visual-panel">
          <h2>Hospitality starts the moment they scan.</h2>
          <p>Manage live kitchen orders, waiter alerts, coupons, and photo-rich QR menus from one warm dashboard.</p>
          <div className="auth-visual-stats">
            <div><strong>0%</strong><span>Commission</span></div>
            <div><strong>5</strong><span>Curated themes</span></div>
            <div><strong>10 min</strong><span>Setup time</span></div>
          </div>
        </div>
        <div className="auth-form-panel">
          <div className="card auth-card">
            <div className="auth-header">
              <h1>Welcome back</h1>
              <p>Sign in to manage your restaurant menu &amp; orders.</p>
            </div>
            {error && <div className="alert alert-error" style={{ marginBottom: '1rem' }}>{error}</div>}
            <form onSubmit={onSubmit} className="form-stack">
              <div className="form-group">
                <label htmlFor="email">Email address</label>
                <input id="email" type="email" className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
              </div>
              <div className="form-group">
                <div className="label-row">
                  <label htmlFor="password">Password</label>
                  <Link href="/forgot-password" className="text-link">Forgot password?</Link>
                </div>
                <input id="password" type="password" className="form-control" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
              </div>
              <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign in →'}
              </button>
            </form>
            <p className="auth-footer-note">
              New here? <Link href="/signup">Start your 14-day free trial</Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
