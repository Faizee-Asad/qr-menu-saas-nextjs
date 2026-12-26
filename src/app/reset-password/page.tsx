'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { SiteHeader } from '@/components/SiteHeader';

function ResetForm() {
  const params = useSearchParams();
  const email = params.get('email') || '';
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Reset failed.');
        return;
      }
      setMessage(data.message);
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card auth-card">
      <div className="auth-header">
        <h1>Choose a new password</h1>
        <p>Resetting password for {email || 'your account'}.</p>
      </div>
      {error && <div className="alert alert-error" style={{ marginBottom: '1rem' }}>{error}</div>}
      {message && (
        <div className="alert alert-success" style={{ marginBottom: '1rem' }}>
          <span>{message} <Link href="/login">Log in →</Link></span>
        </div>
      )}
      <form onSubmit={onSubmit} className="form-stack">
        <div className="form-group">
          <label htmlFor="password">New password (min 8 characters)</label>
          <input id="password" type="password" minLength={8} className="form-control" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
          {loading ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <>
      <SiteHeader />
      <main className="main-content">
        <section className="auth-section container">
          <Suspense fallback={<div className="card auth-card">Loading...</div>}>
            <ResetForm />
          </Suspense>
        </section>
      </main>
    </>
  );
}
