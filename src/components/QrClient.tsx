'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface TableRow {
  id: number;
  label: string;
  token: string;
}

const TEMPLATES = [
  { id: 'bistro', label: 'Warm Bistro' },
  { id: 'dark', label: 'Espresso Dark' },
  { id: 'saffron', label: 'Saffron Promo' },
  { id: 'minimal', label: 'Minimal White' },
] as const;

export function QrClient({
  restaurantName,
  slug,
  primaryColor,
  baseUrl,
  wifiName,
  wifiPass,
  initialTables,
}: {
  restaurantName: string;
  slug: string;
  primaryColor: string;
  baseUrl: string;
  wifiName?: string | null;
  wifiPass?: string | null;
  initialTables: TableRow[];
}) {
  const [tables, setTables] = useState<TableRow[]>(initialTables);
  const [mainQr, setMainQr] = useState('');
  const [tableQrs, setTableQrs] = useState<Record<number, string>>({});
  const [accent, setAccent] = useState(primaryColor || '#C83E2B');
  const [template, setTemplate] = useState<'bistro' | 'dark' | 'saffron' | 'minimal'>('bistro');
  const [prefix, setPrefix] = useState('Table');
  const [count, setCount] = useState(5);
  const [startFrom, setStartFrom] = useState(initialTables.length + 1);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const menuUrl = `${baseUrl}/m/${slug}`;

  useEffect(() => {
    const qrDark = template === 'dark' ? '#1F1714' : accent;
    QRCode.toDataURL(menuUrl, { width: 260, margin: 1, color: { dark: qrDark, light: '#FFFFFF' } })
      .then(setMainQr)
      .catch(() => {});

    Promise.all(
      tables.map(async (t) => {
        const url = `${menuUrl}?t=${encodeURIComponent(t.token)}`;
        const img = await QRCode.toDataURL(url, { width: 200, margin: 1, color: { dark: qrDark, light: '#FFFFFF' } });
        return [t.id, img] as const;
      })
    ).then((entries) => setTableQrs(Object.fromEntries(entries)));
  }, [menuUrl, accent, tables, template]);

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const res = await fetch('/api/tables', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix, count, startFrom }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not generate tables.');
      return;
    }
    setTables((prev) => [...prev, ...data.tables]);
    setStartFrom((s) => s + count);
    setMsg(`Generated ${count} table QR code(s).`);
  };

  const removeTable = async (id: number) => {
    if (!confirm('Delete this table QR code?')) return;
    await fetch(`/api/tables/${id}`, { method: 'DELETE' });
    setTables((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <div className="settings-form">
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.65rem' }}>QR Standee Studio</h1>
          <p className="muted-text">Pick a standee template, customize color, download PNGs or print a table sheet.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()}>🖨️ Print Sheet</button>
      </div>

      {err && <div className="alert alert-error">{err}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      <div className="dash-two-col">
        <div className="card qr-preview-panel">
          <div className="range-pills" style={{ marginBottom: '1rem', justifyContent: 'center' }}>
            {TEMPLATES.map((t) => (
              <button key={t.id} type="button" className={`btn btn-sm ${template === t.id ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTemplate(t.id)}>
                {t.label}
              </button>
            ))}
          </div>

          <div className={`qr-standee tpl-${template}`} style={{ '--qr-accent': accent } as React.CSSProperties}>
            <div className="qr-standee-brand">{restaurantName}</div>
            <div className="qr-table-pill">Main Menu QR</div>
            <div className="qr-canvas-mount">
              {mainQr && <img src={mainQr} alt="Main menu QR" width={210} height={210} />}
            </div>
            <div className="qr-frame-banner">Scan to Order &amp; Browse</div>
            {wifiName && <div className="qr-wifi-strip">📶 Wi-Fi: <strong>{wifiName}</strong> {wifiPass ? `· ${wifiPass}` : ''}</div>}
          </div>

          <div className="head-actions" style={{ marginTop: '1rem' }}>
            <input type="color" className="color-swatch" value={accent} onChange={(e) => setAccent(e.target.value)} />
            {mainQr && <a href={mainQr} download={`${slug}-main-qr.png`} className="btn btn-primary btn-sm">Download PNG</a>}
          </div>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Generate Table QR Codes</h2>
          <p className="muted-text" style={{ marginBottom: '1rem' }}>Create unique tracked QR codes for every dining table.</p>
          <form onSubmit={generate} className="form-stack">
            <div className="form-group"><label>Prefix</label><input className="form-control" value={prefix} onChange={(e) => setPrefix(e.target.value)} required /></div>
            <div className="form-grid-2">
              <div className="form-group"><label>How many?</label><input type="number" min={1} max={50} className="form-control" value={count} onChange={(e) => setCount(Number(e.target.value))} required /></div>
              <div className="form-group"><label>Start number</label><input type="number" min={1} className="form-control" value={startFrom} onChange={(e) => setStartFrom(Number(e.target.value))} required /></div>
            </div>
            <button type="submit" className="btn btn-primary">Generate Table QRs</button>
          </form>
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Your Tables ({tables.length})</h2>
        {tables.length === 0 ? <p className="muted-text">No table QR codes generated yet.</p> : (
          <div className="tables-qr-grid">
            {tables.map((t) => (
              <div key={t.id} className="card table-qr-card" style={{ boxShadow: 'none' }}>
                <strong>{t.label}</strong>
                <div className="table-qr-box">{tableQrs[t.id] && <img src={tableQrs[t.id]} alt={t.label} width={150} height={150} />}</div>
                <div className="row-actions" style={{ justifyContent: 'center' }}>
                  {tableQrs[t.id] && <a href={tableQrs[t.id]} download={`${slug}-${t.label.toLowerCase().replace(/\s+/g, '-')}.png`} className="btn btn-outline btn-sm">PNG</a>}
                  <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => removeTable(t.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
