'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface SettingsData {
  name: string;
  slug: string;
  tagline: string;
  address: string;
  phone: string;
  whatsapp: string;
  mapsUrl: string;
  wifiName: string;
  wifiPass: string;
  currencySymbol: string;
  currencyPosition: 'before' | 'after';
  taxLabel: string;
  serviceChargeNote: string;
  logo: string;
  coverImage: string;
  whatsappOrderEnabled: boolean;
  callWaiterEnabled: boolean;
  noindexEnabled: boolean;
  promoBanner: string;
  gstPercent: number;
  autoBillEnabled: boolean;
  gstNumber: string;
  upiId: string;
  defaultLang: string;
}

export function SettingsClient({ initial }: { initial: SettingsData }) {
  const router = useRouter();
  const [form, setForm] = useState<SettingsData>(initial);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [uploading, setUploading] = useState('');

  const update = <K extends keyof SettingsData>(k: K, v: SettingsData[K]) => setForm((p) => ({ ...p, [k]: v }));

  const upload = async (field: 'logo' | 'coverImage', file: File) => {
    setUploading(field);
    setErr('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', field);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || 'Upload failed.');
        return;
      }
      update(field, data.url);
    } finally {
      setUploading('');
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not save settings.');
      return;
    }
    setMsg('Restaurant settings saved!');
    router.refresh();
  };

  return (
    <form onSubmit={save} className="settings-form">
      {err && <div className="alert alert-error">{err}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      <div className="card form-section">
        <h2>Restaurant Identity</h2>
        <div className="form-grid-2">
          <div className="form-group">
            <label>Restaurant Name</label>
            <input className="form-control" value={form.name} onChange={(e) => update('name', e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Menu URL Slug</label>
            <div className="input-prefix-wrap">
              <span className="input-prefix">/m/</span>
              <input className="form-control" value={form.slug} onChange={(e) => update('slug', e.target.value)} required />
            </div>
          </div>
        </div>
        <div className="form-group">
          <label>Tagline</label>
          <input className="form-control" value={form.tagline} onChange={(e) => update('tagline', e.target.value)} />
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label>Logo Image</label>
            {form.logo && <img src={form.logo} alt="Logo" className="preview-thumb" />}
            <input type="file" accept="image/*" className="form-control file-input" onChange={(e) => e.target.files?.[0] && upload('logo', e.target.files[0])} />
            <input className="form-control" placeholder="Or image URL" value={form.logo} onChange={(e) => update('logo', e.target.value)} />
            {uploading === 'logo' && <span className="muted-text">Uploading...</span>}
          </div>
          <div className="form-group">
            <label>Cover Banner</label>
            {form.coverImage && <img src={form.coverImage} alt="Cover" className="preview-cover" />}
            <input type="file" accept="image/*" className="form-control file-input" onChange={(e) => e.target.files?.[0] && upload('coverImage', e.target.files[0])} />
            <input className="form-control" placeholder="Or image URL" value={form.coverImage} onChange={(e) => update('coverImage', e.target.value)} />
            {uploading === 'coverImage' && <span className="muted-text">Uploading...</span>}
          </div>
        </div>
      </div>

      <div className="card form-section">
        <h2>Contact, Wi-Fi &amp; Currency</h2>
        <div className="form-grid-2">
          <div className="form-group">
            <label>Phone</label>
            <input className="form-control" value={form.phone} onChange={(e) => update('phone', e.target.value)} />
          </div>
          <div className="form-group">
            <label>WhatsApp Order Number</label>
            <input className="form-control" placeholder="+919876543210" value={form.whatsapp} onChange={(e) => update('whatsapp', e.target.value)} />
          </div>
        </div>
        <div className="form-group">
          <label>Address</label>
          <textarea className="form-control" rows={2} value={form.address} onChange={(e) => update('address', e.target.value)} />
        </div>
        <div className="form-grid-3">
          <div className="form-group">
            <label>Google Maps URL</label>
            <input className="form-control" value={form.mapsUrl} onChange={(e) => update('mapsUrl', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Guest Wi-Fi Name</label>
            <input className="form-control" value={form.wifiName} onChange={(e) => update('wifiName', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Wi-Fi Password</label>
            <input className="form-control" value={form.wifiPass} onChange={(e) => update('wifiPass', e.target.value)} />
          </div>
        </div>
        <div className="form-grid-3">
          <div className="form-group">
            <label>Currency Symbol</label>
            <input className="form-control" value={form.currencySymbol} onChange={(e) => update('currencySymbol', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Tax Label</label>
            <input className="form-control" placeholder="Prices incl. 5% GST" value={form.taxLabel} onChange={(e) => update('taxLabel', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Service Charge Note</label>
            <input className="form-control" placeholder="No service charge" value={form.serviceChargeNote} onChange={(e) => update('serviceChargeNote', e.target.value)} />
          </div>
        </div>
      </div>

      <div className="card form-section">
        <h2>Features &amp; Visibility</h2>
        <div className="toggle-stack">
          <label className="toggle-row">
            <input type="checkbox" checked={form.whatsappOrderEnabled} onChange={(e) => update('whatsappOrderEnabled', e.target.checked)} />
            <span><strong>Enable WhatsApp Ordering</strong> — Allow guests to build a cart and send orders on WhatsApp.</span>
          </label>
          <label className="toggle-row">
            <input type="checkbox" checked={form.callWaiterEnabled} onChange={(e) => update('callWaiterEnabled', e.target.checked)} />
            <span><strong>Enable Call Waiter Button</strong> — One-tap button on your menu page.</span>
          </label>
          <label className="toggle-row">
            <input type="checkbox" checked={form.noindexEnabled} onChange={(e) => update('noindexEnabled', e.target.checked)} />
            <span><strong>Hide from Search Engines</strong> — Exclude menu from sitemap.xml.</span>
          </label>
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label>Top Promo Banner (Optional)</label>
            <input className="form-control" placeholder="✨ Use code FLAT10 for 10% off today!" value={form.promoBanner} onChange={(e) => update('promoBanner', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Cart GST %</label>
            <input type="number" min={0} max={50} step="0.5" className="form-control" value={form.gstPercent} onChange={(e) => update('gstPercent', Number(e.target.value))} />
          </div>
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label>GSTIN Number (Printed on Bills)</label>
            <input className="form-control" placeholder="e.g. 29ABCDE1234F1Z5" value={form.gstNumber} onChange={(e) => update('gstNumber', e.target.value)} />
          </div>
          <div className="form-group">
            <label>UPI ID (for Scan-to-Pay QR on Bills)</label>
            <input className="form-control" placeholder="e.g. bistro@okaxis" value={form.upiId} onChange={(e) => update('upiId', e.target.value)} />
          </div>
        </div>
        <label className="toggle-row">
          <input type="checkbox" checked={form.autoBillEnabled} onChange={(e) => update('autoBillEnabled', e.target.checked)} />
          <span><strong>Auto-generate Bill when Order is Served</strong> — Instantly creates an itemized GST bill on /app/bills.</span>
        </label>
        <div className="form-actions-bar">
          <button type="submit" className="btn btn-primary">Save Settings</button>
        </div>
      </div>
    </form>
  );
}
