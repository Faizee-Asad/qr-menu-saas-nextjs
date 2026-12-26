'use client';

import { useState } from 'react';

export function AdminSettingsClient({ initial }: { initial: Record<string, string> }) {
  const [form, setForm] = useState<Record<string, string>>({
    site_name: initial.site_name || 'MenuQR SaaS',
    support_email: initial.support_email || '',
    announcement_banner: initial.announcement_banner || '',
    trial_days: initial.trial_days || '14',
    gst_percent: initial.gst_percent || '18',
    razorpay_key_id: initial.razorpay_key_id || '',
    razorpay_key_secret: '',
    razorpay_webhook_secret: '',
  });
  const [msg, setMsg] = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) setMsg('Global settings saved!');
  };

  return (
    <form onSubmit={save} className="settings-form" style={{ maxWidth: 680 }}>
      {msg && <div className="alert alert-success">{msg}</div>}
      <div className="card form-section">
        <h2>Platform Details</h2>
        <div className="form-grid-2">
          <div className="form-group"><label>Site Name</label><input className="form-control" value={form.site_name} onChange={(e) => setForm({ ...form, site_name: e.target.value })} /></div>
          <div className="form-group"><label>Support Email</label><input className="form-control" value={form.support_email} onChange={(e) => setForm({ ...form, support_email: e.target.value })} /></div>
        </div>
        <div className="form-grid-2">
          <div className="form-group"><label>Trial Days</label><input type="number" className="form-control" value={form.trial_days} onChange={(e) => setForm({ ...form, trial_days: e.target.value })} /></div>
          <div className="form-group"><label>GST %</label><input type="number" className="form-control" value={form.gst_percent} onChange={(e) => setForm({ ...form, gst_percent: e.target.value })} /></div>
        </div>
        <div className="form-group"><label>Global Announcement Banner</label><input className="form-control" value={form.announcement_banner} onChange={(e) => setForm({ ...form, announcement_banner: e.target.value })} /></div>
      </div>
      <div className="card form-section">
        <h2>Razorpay Keys</h2>
        <div className="form-group"><label>Razorpay Key ID</label><input className="form-control" value={form.razorpay_key_id} onChange={(e) => setForm({ ...form, razorpay_key_id: e.target.value })} /></div>
        <div className="form-group"><label>Key Secret (leave blank to keep existing)</label><input type="password" className="form-control" value={form.razorpay_key_secret} onChange={(e) => setForm({ ...form, razorpay_key_secret: e.target.value })} /></div>
        <div className="form-group"><label>Webhook Secret (leave blank to keep existing)</label><input type="password" className="form-control" value={form.razorpay_webhook_secret} onChange={(e) => setForm({ ...form, razorpay_webhook_secret: e.target.value })} /></div>
        <div className="form-actions-bar"><button type="submit" className="btn btn-primary">Save Settings</button></div>
      </div>
    </form>
  );
}
