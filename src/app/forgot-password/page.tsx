'use client';

import { useState } from 'react';
import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setPreviewUrl('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Request failed.');
        return;
      }
      setMessage(data.message);
      if (data.previewResetUrl) setPreviewUrl(data.previewResetUrl);
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <SiteHeader />
      <main className="main-content">
        <section className="auth-section container">
          <div className="card auth-card">
            <div className="auth-header">
              <h1>Reset password</h1>
              <p>Enter your email to receive a password reset link.</p>
            </div>
            {error && <div className="alert alert-error" style={{ marginBottom: '1rem' }}>{error}</div>}
            {message && (
              <div className="alert alert-success" style={{ marginBottom: '1rem', flexDirection: 'column', alignItems: 'flex-start' }}>
                <span>{message}</span>
                {previewUrl && (
                  <a href={previewUrl} style={{ fontSize: '0.82rem', wordBreak: 'break-all' }}>Dev reset link →</a>
                )}
              </div>
            )}
            <form onSubmit={onSubmit} className="form-stack">
              <div className="form-group">
                <label htmlFor="email">Email address</label>
                <input id="email" type="email" className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                {loading ? 'Sending...' : 'Send reset link'}
              </button>
            </form>
            <p className="auth-footer-note">
              <Link href="/login">← Back to login</Link>
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
