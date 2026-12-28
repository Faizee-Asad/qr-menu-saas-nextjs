'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface OpenTab {
  id: number;
  sessionCode: string;
  tableLabel: string;
  roundsCount: number;
  pendingRounds: number;
  billRequested: boolean;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  mergedItems: Array<{ name: string; variantLabel: string | null; addonsText: string | null; qty: number; lineTotal: number }>;
}

interface BillRow {
  id: number;
  billNo: string;
  tableLabel: string | null;
  guestName: string | null;
  guestPhone: string | null;
  mode: string;
  total: number;
  status: 'unpaid' | 'paid' | 'void';
  paymentMethod: 'cash' | 'upi' | 'card' | 'online' | null;
  createdAt: string;
}

interface UnbilledOrder {
  id: number;
  orderNo: string;
  tableLabel: string | null;
  total: number;
}

export function BillsClient({
  initialBills,
  initialOpenTabs,
  unbilledOrders,
  currencySymbol,
  todayRevenue,
  paidCount,
  unpaidCount,
  avgBill,
}: {
  initialBills: BillRow[];
  initialOpenTabs: OpenTab[];
  unbilledOrders: UnbilledOrder[];
  currencySymbol: string;
  todayRevenue: number;
  paidCount: number;
  unpaidCount: number;
  avgBill: number;
}) {
  const router = useRouter();
  const [bills, setBills] = useState<BillRow[]>(initialBills);
  const [openTabs, setOpenTabs] = useState<OpenTab[]>(initialOpenTabs);
  const [expandedTab, setExpandedTab] = useState<number | null>(null);
  const [filter, setFilter] = useState<'all' | 'unpaid' | 'paid' | 'void'>('all');
  const [search, setSearch] = useState('');
  const [selectedOrderIds, setSelectedOrderIds] = useState<number[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const refresh = async () => {
    const [bRes, tRes] = await Promise.all([fetch('/api/bills'), fetch('/api/tabs')]);
    const [bData, tData] = await Promise.all([bRes.json(), tRes.json()]);
    if (bData.ok) setBills(bData.bills);
    if (tData.ok) setOpenTabs(tData.tabs);
    router.refresh();
  };

  const closeTableTab = async (tab: OpenTab) => {
    if (!confirm(`Close ${tab.tableLabel} (${tab.roundsCount} round(s)) and generate ONE final bill of ${currencySymbol}${tab.total}?`)) return;
    setErr('');
    const res = await fetch(`/api/tabs/${tab.id}/close`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not close table tab.');
      return;
    }
    router.push(`/app/bills/${data.bill.id}`);
  };

  const markPaid = async (id: number, paymentMethod: 'cash' | 'upi' | 'card') => {
    await fetch(`/api/bills/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'paid', paymentMethod }),
    });
    setMsg(`Bill marked paid (${paymentMethod.toUpperCase()}).`);
    await refresh();
  };

  const markVoid = async (id: number) => {
    if (!confirm('Void this bill?')) return;
    await fetch(`/api/bills/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'void' }),
    });
    await refresh();
  };

  const combineSelected = async () => {
    if (selectedOrderIds.length === 0) return;
    setErr('');
    setMsg('');
    const res = await fetch('/api/bills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderIds: selectedOrderIds }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not generate bill.');
      return;
    }
    setSelectedOrderIds([]);
    setMsg(`Generated bill ${data.bill.billNo}!`);
    await refresh();
  };

  const shareWhatsapp = (b: BillRow) => {
    const phone = (b.guestPhone || '').replace(/[^\d]/g, '');
    const url = `${window.location.origin}/bill/${encodeURIComponent(b.billNo)}`;
    const text = `Your bill *${b.billNo}* (${currencySymbol}${b.total}) is ready!\nView receipt: ${url}`;
    window.open(phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const filtered = bills.filter((b) => {
    if (filter !== 'all' && b.status !== filter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        b.billNo.toLowerCase().includes(q) ||
        (b.tableLabel || '').toLowerCase().includes(q) ||
        (b.guestName || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="settings-form">
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.65rem' }}>Bill Counter &amp; POS Invoices</h1>
          <p className="muted-text">Close running dining table tabs into ONE consolidated GST bill when guests finish.</p>
        </div>
        <div className="head-actions">
          <a href="/api/bills/export" className="btn btn-outline btn-sm">Export CSV</a>
          <button type="button" className="btn btn-outline btn-sm" onClick={refresh}>↻ Refresh</button>
        </div>
      </div>

      {err && <div className="alert alert-error">{err}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      <div className="dash-grid-stats">
        <div className="stat-card"><span className="stat-label">Active Tables</span><strong className="stat-value" style={{ color: 'var(--color-accent-dark)' }}>{openTabs.length}</strong></div>
        <div className="stat-card"><span className="stat-label">Today&apos;s Revenue</span><strong className="stat-value" style={{ color: 'var(--color-primary)' }}>{currencySymbol}{todayRevenue.toLocaleString('en-IN')}</strong></div>
        <div className="stat-card"><span className="stat-label">Unpaid Bills</span><strong className="stat-value">{unpaidCount}</strong></div>
        <div className="stat-card"><span className="stat-label">Avg Bill Value</span><strong className="stat-value">{currencySymbol}{Math.round(avgBill)}</strong></div>
      </div>

      {/* Active Dining Table Tabs (Bill Counter) */}
      <div className="card">
        <div className="card-head">
          <div>
            <h2>🍽️ Active Dining Tables (Ready to Bill)</h2>
            <p className="muted-text">All order rounds for each table automatically merge into one clean receipt (e.g., 2× Chicken + 2× Chicken = 4× Chicken).</p>
          </div>
        </div>
        {openTabs.length === 0 ? (
          <p className="muted-text">No open dining tables right now. When dine-in guests place orders, their running tab appears here!</p>
        ) : (
          <div className="items-list">
            {openTabs.map((t) => (
              <div key={t.id} className="mini-card" style={{ borderColor: t.billRequested ? 'var(--color-primary)' : undefined }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem' }}>{t.tableLabel}</strong>
                      <span className="soon-tag">{t.roundsCount} round{t.roundsCount > 1 ? 's' : ''}</span>
                      {t.billRequested && <span className="status-pill status-new">Bill Requested!</span>}
                    </div>
                    <div className="muted-text" style={{ fontSize: '0.8rem' }}>
                      {t.mergedItems.length} unique item(s) · {t.pendingRounds > 0 ? `${t.pendingRounds} round(s) in kitchen` : 'All served ✓'}
                    </div>
                  </div>
                  <div className="row-actions">
                    <strong style={{ fontSize: '1.1rem', color: 'var(--color-primary)' }}>{currencySymbol}{t.total}</strong>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setExpandedTab(expandedTab === t.id ? null : t.id)}>
                      {expandedTab === t.id ? 'Hide Items' : 'Preview Items'}
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => closeTableTab(t)}>
                      🧾 Generate Final Bill &amp; Close
                    </button>
                  </div>
                </div>
                {expandedTab === t.id && (
                  <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px dashed var(--color-border-strong)', display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.86rem' }}>
                    {t.mergedItems.map((it, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <span><strong>{it.qty}×</strong> {it.name}{it.variantLabel ? ` (${it.variantLabel})` : ''}{it.addonsText ? ` + ${it.addonsText}` : ''}</span>
                        <span>{currencySymbol}{it.lineTotal.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {unbilledOrders.length > 0 && (
        <div className="card">
          <div className="card-head">
            <div>
              <h2>Unbilled Takeaway / Legacy Orders</h2>
              <p className="muted-text">Manually combine any unlinked orders into one bill.</p>
            </div>
            <button type="button" className="btn btn-outline btn-sm" disabled={selectedOrderIds.length === 0} onClick={combineSelected}>
              Combine ({selectedOrderIds.length})
            </button>
          </div>
          <div className="chips-wrap">
            {unbilledOrders.map((o) => {
              const checked = selectedOrderIds.includes(o.id);
              return (
                <label key={o.id} className="chip-checkbox">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedOrderIds((prev) => checked ? prev.filter((id) => id !== o.id) : [...prev, o.id])
                    }
                  />
                  <span>#{o.orderNo} {o.tableLabel ? `· ${o.tableLabel}` : ''} ({currencySymbol}{o.total})</span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      <div className="card">
        <div className="form-grid-2" style={{ marginBottom: '1rem', alignItems: 'center' }}>
          <input className="form-control" placeholder="Search bill #, table or guest..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="range-pills">
            {(['all', 'unpaid', 'paid', 'void'] as const).map((s) => (
              <button key={s} type="button" className={`btn btn-sm ${filter === s ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFilter(s)}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="muted-text">No final bills generated yet.</p>
        ) : (
          <div className="items-list">
            {filtered.map((b) => (
              <div key={b.id} className="mini-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.05rem' }}>{b.billNo}</strong>
                    <span className={`status-pill status-${b.status === 'paid' ? 'active' : b.status === 'void' ? 'cancelled' : 'preparing'}`}>
                      {b.status}{b.paymentMethod ? ` · ${b.paymentMethod}` : ''}
                    </span>
                  </div>
                  <div className="muted-text" style={{ fontSize: '0.82rem', marginTop: 2 }}>
                    {b.tableLabel || b.mode.replace('_', ' ')} {b.guestName ? `· ${b.guestName}` : ''} · {new Date(b.createdAt).toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="row-actions">
                  <strong style={{ fontSize: '1.08rem', color: 'var(--color-primary)', marginRight: 4 }}>{currencySymbol}{b.total}</strong>
                  {b.status === 'unpaid' && (
                    <>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => markPaid(b.id, 'upi')}>UPI Paid</button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => markPaid(b.id, 'cash')}>Cash</button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => markPaid(b.id, 'card')}>Card</button>
                    </>
                  )}
                  <Link href={`/app/bills/${b.id}`} className="btn btn-outline btn-sm">View / Print</Link>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => shareWhatsapp(b)}>WhatsApp</button>
                  {b.status === 'unpaid' && (
                    <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => markVoid(b.id)}>Void</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
