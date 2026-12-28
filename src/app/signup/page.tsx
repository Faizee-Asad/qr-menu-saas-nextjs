'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SiteHeader } from '@/components/SiteHeader';

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', restaurantName: '', slug: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const update = (k: keyof typeof form, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not create account.');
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
          <h2>Launch your digital menu in 10 minutes.</h2>
          <p>Free 14-day trial with photo menus, live order board, waiter alerts, coupons, and branded QR standees.</p>
          <div className="auth-visual-stats">
            <div><strong>14 days</strong><span>Free trial</span></div>
            <div><strong>No card</strong><span>Required</span></div>
            <div><strong>Instant</strong><span>QR standees</span></div>
          </div>
        </div>
        <div className="auth-form-panel">
          <div className="card auth-card" style={{ maxWidth: 490 }}>
            <div className="auth-header">
              <h1>Create your menu</h1>
              <p>Start your 14-day free trial — no credit card required.</p>
            </div>
            {error && <div className="alert alert-error" style={{ marginBottom: '1rem' }}>{error}</div>}
            <form onSubmit={onSubmit} className="form-stack">
              <div className="form-group">
                <label htmlFor="name">Your full name</label>
                <input id="name" className="form-control" value={form.name} onChange={(e) => update('name', e.target.value)} required />
              </div>
              <div className="form-group">
                <label htmlFor="restaurantName">Restaurant / Café name</label>
                <input id="restaurantName" className="form-control" value={form.restaurantName} onChange={(e) => update('restaurantName', e.target.value)} required />
              </div>
              <div className="form-group">
                <label htmlFor="slug">Menu URL slug (optional)</label>
                <div className="input-prefix-wrap">
                  <span className="input-prefix">/m/</span>
                  <input id="slug" className="form-control" placeholder="spice-garden" value={form.slug} onChange={(e) => update('slug', e.target.value)} />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="email">Email address</label>
                <input id="email" type="email" className="form-control" value={form.email} onChange={(e) => update('email', e.target.value)} required />
              </div>
              <div className="form-group">
                <label htmlFor="phone">Phone / WhatsApp number</label>
                <input id="phone" className="form-control" placeholder="+91 98765 43210" value={form.phone} onChange={(e) => update('phone', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="password">Password (min 8 chars)</label>
                <input id="password" type="password" minLength={8} className="form-control" value={form.password} onChange={(e) => update('password', e.target.value)} required />
              </div>
              <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                {loading ? 'Creating your menu...' : 'Start Free Trial →'}
              </button>
            </form>
            <p className="auth-footer-note">
              Already have an account? <Link href="/login">Sign in</Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
