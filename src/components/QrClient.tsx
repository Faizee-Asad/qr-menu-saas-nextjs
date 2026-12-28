'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

type TableType = 'table' | 'family' | 'parcel';

interface TableRow {
  id: number;
  label: string;
  tableType?: TableType;
  token: string;
}

const TEMPLATES = [
  { id: 'bistro', label: 'Warm Bistro' },
  { id: 'dark', label: 'Espresso Dark' },
  { id: 'saffron', label: 'Saffron Promo' },
  { id: 'minimal', label: 'Minimal White' },
] as const;

const QR_TYPES: Array<{ id: TableType; label: string; prefix: string; badge: string; hint: string }> = [
  { id: 'table', label: '🍽️ Dine-in Table', prefix: 'Table', badge: 'TABLE QR', hint: 'Opens menu in Dine-in Running Tab mode.' },
  { id: 'family', label: '👨‍👩‍👧‍👦 Family Table', prefix: 'Family', badge: 'FAMILY DINING', hint: 'Opens menu in Family Dine-in Running Tab mode.' },
  { id: 'parcel', label: '🛍️ Parcel / Takeaway', prefix: 'Parcel', badge: 'PARCEL / TAKEAWAY', hint: 'Auto-switches guest cart to Takeaway / Parcel mode!' },
];

function getTypeMeta(t?: TableType) {
  return QR_TYPES.find((x) => x.id === (t || 'table')) || QR_TYPES[0];
}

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

  const [qrType, setQrType] = useState<TableType>('table');
  const [prefix, setPrefix] = useState('Table');
  const [count, setCount] = useState(5);
  const [startFrom, setStartFrom] = useState(initialTables.filter((t) => (t.tableType || 'table') === 'table').length + 1);
  const [filterType, setFilterType] = useState<'all' | TableType>('all');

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
        const modeParam = t.tableType === 'parcel' ? '&mode=takeaway' : '';
        const url = `${menuUrl}?t=${encodeURIComponent(t.token)}${modeParam}`;
        const img = await QRCode.toDataURL(url, { width: 200, margin: 1, color: { dark: qrDark, light: '#FFFFFF' } });
        return [t.id, img] as const;
      })
    ).then((entries) => setTableQrs(Object.fromEntries(entries)));
  }, [menuUrl, accent, tables, template]);

  const selectQrType = (next: TableType) => {
    setQrType(next);
    const meta = getTypeMeta(next);
    setPrefix(meta.prefix);
    setStartFrom(tables.filter((t) => (t.tableType || 'table') === next).length + 1);
  };

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const res = await fetch('/api/tables', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix, tableType: qrType, count, startFrom }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not generate QR codes.');
      return;
    }
    setTables((prev) => [...prev, ...data.tables]);
    setStartFrom((s) => s + count);
    setMsg(`Generated ${count} ${getTypeMeta(qrType).label} QR code(s)!`);
  };

  const removeTable = async (id: number) => {
    if (!confirm('Delete this QR code?')) return;
    await fetch(`/api/tables/${id}`, { method: 'DELETE' });
    setTables((prev) => prev.filter((t) => t.id !== id));
  };

  const visibleTables = tables.filter((t) => filterType === 'all' || (t.tableType || 'table') === filterType);
  const counts = {
    all: tables.length,
    table: tables.filter((t) => (t.tableType || 'table') === 'table').length,
    family: tables.filter((t) => t.tableType === 'family').length,
    parcel: tables.filter((t) => t.tableType === 'parcel').length,
  };

  return (
    <div className="settings-form">
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.65rem' }}>QR Standee Studio</h1>
          <p className="muted-text">Generate Dining Tables, Family Hall Tables &amp; Parcel / Takeaway QR codes.</p>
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
            <div className="qr-table-pill">{getTypeMeta(qrType).badge}</div>
            <div className="qr-canvas-mount">
              {mainQr && <img src={mainQr} alt="Main menu QR" width={210} height={210} />}
            </div>
            <div className="qr-frame-banner">
              {qrType === 'parcel' ? 'Scan to Order Parcel' : qrType === 'family' ? 'Family Table Menu' : 'Scan to Order & Browse'}
            </div>
            {wifiName && <div className="qr-wifi-strip">📶 Wi-Fi: <strong>{wifiName}</strong> {wifiPass ? `· ${wifiPass}` : ''}</div>}
          </div>

          <div className="head-actions" style={{ marginTop: '1rem' }}>
            <input type="color" className="color-swatch" value={accent} onChange={(e) => setAccent(e.target.value)} />
            {mainQr && <a href={mainQr} download={`${slug}-main-qr.png`} className="btn btn-primary btn-sm">Download PNG</a>}
          </div>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Generate Table / Family / Parcel QRs</h2>
          <p className="muted-text" style={{ marginBottom: '0.85rem' }}>{getTypeMeta(qrType).hint}</p>

          <div className="range-pills" style={{ marginBottom: '1rem' }}>
            {QR_TYPES.map((t) => (
              <button key={t.id} type="button" className={`btn btn-sm ${qrType === t.id ? 'btn-primary' : 'btn-outline'}`} onClick={() => selectQrType(t.id)}>
                {t.label}
              </button>
            ))}
          </div>

          <form onSubmit={generate} className="form-stack">
            <div className="form-group">
              <label>Label Prefix</label>
              <input className="form-control" value={prefix} onChange={(e) => setPrefix(e.target.value)} required placeholder="e.g. Table / Family / Parcel" />
            </div>
            <div className="form-grid-2">
              <div className="form-group"><label>How many?</label><input type="number" min={1} max={100} className="form-control" value={count} onChange={(e) => setCount(Number(e.target.value))} required /></div>
              <div className="form-group"><label>Start number</label><input type="number" min={1} className="form-control" value={startFrom} onChange={(e) => setStartFrom(Number(e.target.value))} required /></div>
            </div>
            <button type="submit" className="btn btn-primary">Generate {getTypeMeta(qrType).label} QRs</button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="page-head-row" style={{ marginBottom: '0.85rem' }}>
          <h2 style={{ margin: 0 }}>Generated QR Codes ({visibleTables.length})</h2>
          <div className="range-pills">
            <button type="button" className={`btn btn-sm ${filterType === 'all' ? 'btn-dark' : 'btn-outline'}`} onClick={() => setFilterType('all')}>All ({counts.all})</button>
            <button type="button" className={`btn btn-sm ${filterType === 'table' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFilterType('table')}>Tables ({counts.table})</button>
            <button type="button" className={`btn btn-sm ${filterType === 'family' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFilterType('family')}>Family ({counts.family})</button>
            <button type="button" className={`btn btn-sm ${filterType === 'parcel' ? 'btn-accent' : 'btn-outline'}`} onClick={() => setFilterType('parcel')}>Parcel ({counts.parcel})</button>
          </div>
        </div>

        {visibleTables.length === 0 ? <p className="muted-text">No QR codes in this category yet.</p> : (
          <div className="tables-qr-grid">
            {visibleTables.map((t) => {
              const meta = getTypeMeta(t.tableType);
              return (
                <div key={t.id} className="card table-qr-card" style={{ boxShadow: 'none' }}>
                  <div>
                    <span className="soon-tag" style={{ marginBottom: 4, display: 'inline-block' }}>{meta.badge}</span>
                    <div style={{ fontWeight: 800 }}>{t.label}</div>
                  </div>
                  <div className="table-qr-box">{tableQrs[t.id] && <img src={tableQrs[t.id]} alt={t.label} width={150} height={150} />}</div>
                  <div className="row-actions" style={{ justifyContent: 'center' }}>
                    {tableQrs[t.id] && <a href={tableQrs[t.id]} download={`${slug}-${t.label.toLowerCase().replace(/\s+/g, '-')}.png`} className="btn btn-outline btn-sm">PNG</a>}
                    <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => removeTable(t.id)}>Delete</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
