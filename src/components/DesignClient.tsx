'use client';

import { useState } from 'react';

const THEMES = [
  { id: 'classic', title: 'Classic', desc: 'Clean, balanced two-column grid ideal for most restaurants.' },
  { id: 'modern', title: 'Modern', desc: 'Rounded soft cards with spacious visual hierarchy.' },
  { id: 'compact', title: 'Compact', desc: 'Tight list density for large menus with 100+ items.' },
  { id: 'dark', title: 'Dark Mode', desc: 'Sleek dark backdrop tailored for lounges, bars, and cafés.' },
  { id: 'editorial', title: 'Editorial', desc: 'Large photo-first cards for signature bistro & bakery dishes.' },
];

export function DesignClient({
  initialTheme,
  initialColor,
  initialFont,
}: {
  initialTheme: string;
  initialColor: string;
  initialFont: string;
}) {
  const [theme, setTheme] = useState(initialTheme || 'classic');
  const [primaryColor, setPrimaryColor] = useState(initialColor || '#C83E2B');
  const [font, setFont] = useState(initialFont || 'Inter');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const res = await fetch('/api/design', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme, primaryColor, font }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not save design.');
      return;
    }
    setMsg('Theme & branding saved! Refresh your live menu to see changes.');
  };

  return (
    <form onSubmit={save} className="settings-form">
      {err && <div className="alert alert-error">{err}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}
      <div className="card form-section">
        <h2>Choose Menu Theme</h2>
        <div className="theme-grid">
          {THEMES.map((t) => (
            <label key={t.id} className={`theme-option ${theme === t.id ? 'is-selected' : ''}`}>
              <input type="radio" name="theme" value={t.id} checked={theme === t.id} onChange={() => setTheme(t.id)} />
              <span className="theme-title">{t.title}</span>
              <span className="theme-desc">{t.desc}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="card form-section">
        <h2>Brand Color &amp; Typography</h2>
        <div className="form-grid-2">
          <div className="form-group">
            <label>Primary Accent Color</label>
            <div className="color-picker-row">
              <input type="color" className="color-swatch" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
              <input className="form-control" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} pattern="^#[0-9a-fA-F]{6}$" />
            </div>
          </div>
          <div className="form-group">
            <label>Font Family</label>
            <select className="form-control" value={font} onChange={(e) => setFont(e.target.value)}>
              <option value="Plus Jakarta Sans">Plus Jakarta Sans (Modern Hospitality)</option>
              <option value="Fraunces">Fraunces (Editorial Serif)</option>
              <option value="Inter">Inter (Clean Sans)</option>
              <option value="Georgia">Georgia (Classic Serif)</option>
            </select>
          </div>
        </div>
        <div className="form-actions-bar">
          <button type="submit" className="btn btn-primary">Save Design</button>
        </div>
      </div>
    </form>
  );
}
