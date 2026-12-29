'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface TabSummary {
  id: number;
  sessionCode: string;
  tableLabel: string;
  roundsCount: number;
  pendingRounds: number;
  billRequested: boolean;
  total: number;
}

interface OrderItemRow {
  id: number;
  name: string;
  variantLabel: string | null;
  addonsText: string | null;
  qty: number;
  returnedQty?: number;
  returnReason?: string | null;
  lineTotal: number;
}
interface OrderRow {
  id: number;
  orderNo: string;
  mode: string;
  status: 'new' | 'preparing' | 'ready' | 'served' | 'cancelled';
  tableLabel: string | null;
  guestName: string | null;
  guestPhone: string | null;
  guestAddress: string | null;
  pickupTime: string | null;
  note: string | null;
  couponCode: string | null;
  total: number;
  createdAt: string;
  items: OrderItemRow[];
  bill?: { id: number; billNo: string; status: string; total: number } | null;
  tableSession?: {
    id: number;
    sessionCode: string;
    tableLabel: string;
    status: string;
    bill?: { id: number; billNo: string; status: string; total: number } | null;
  } | null;
}

export function OrdersClient({
  initialOrders,
  initialTabs,
  currencySymbol,
}: {
  initialOrders: OrderRow[];
  initialTabs: TabSummary[];
  currencySymbol: string;
}) {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderRow[]>(initialOrders);
  const [tabs, setTabs] = useState<TabSummary[]>(initialTabs);
  const [filter, setFilter] = useState('all');
  const [reason, setReason] = useState('Unopened Return');
  const [notice, setNotice] = useState('');
  const [err, setErr] = useState('');

  const adjustOrderItem = async (orderId: number, item: OrderItemRow, newQty: number) => {
    setErr('');
    setNotice('');
    const res = await fetch(`/api/orders/${orderId}/items/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qty: Math.max(0, newQty), ...(newQty < item.qty ? { reason } : {}) }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not adjust item quantity.');
      return;
    }
    setNotice(
      newQty < item.qty
        ? `Returned ${item.qty - newQty}× ${item.name} (${reason}). Order & tab total updated!`
        : `Updated ${item.name} qty to ${newQty}.`
    );
    await refresh();
  };

  const refresh = async () => {
    const [oRes, tRes] = await Promise.all([fetch('/api/orders'), fetch('/api/tabs')]);
    const [oData, tData] = await Promise.all([oRes.json(), tRes.json()]);
    if (oData.ok) setOrders(oData.orders);
    if (tData.ok) setTabs(tData.tabs);
    router.refresh();
  };

  const setStatus = async (id: number, status: OrderRow['status']) => {
    setNotice('');
    setErr('');
    const res = await fetch(`/api/orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (data.bill?.billNo) {
      setNotice(`🧾 Takeaway/Delivery bill ${data.bill.billNo} auto-generated!`);
    } else if (status === 'served') {
      setNotice('Round marked Served & kept on the table\'s running tab. Close tab at the bill counter when guests finish.');
    }
    await refresh();
  };

  const closeTableTab = async (tab: TabSummary) => {
    if (!confirm(`Generate ONE final consolidated bill for ${tab.tableLabel} (${tab.roundsCount} round(s), ~${currencySymbol}${tab.total}) and close this table?`)) return;
    setErr('');
    const res = await fetch(`/api/tabs/${tab.id}/close`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not close table tab.');
      return;
    }
    router.push(`/app/bills/${data.bill.id}`);
  };

  const visible = orders.filter((o) => filter === 'all' || o.status === filter);

  return (
    <div className="settings-form">
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.65rem' }}>Live Kitchen Orders &amp; Table Tabs</h1>
          <p className="muted-text">Dine-in rounds stay on one open table tab until guests finish &amp; request the final bill at the counter.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={refresh}>↻ Refresh</button>
      </div>

      {err && <div className="alert alert-error">{err}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {/* Open Table Tabs Strip */}
      {tabs.length > 0 && (
        <div className="card">
          <div className="card-head">
            <div>
              <h2>🍽️ Open Dining Table Tabs ({tabs.length})</h2>
              <p className="muted-text">All rounds for a table combine automatically when you click Final Bill.</p>
            </div>
            <Link href="/app/bills" className="btn btn-outline btn-sm">Open Bill Counter →</Link>
          </div>
          <div className="orders-grid">
            {tabs.map((t) => (
              <div key={t.id} className="mini-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', borderColor: t.billRequested ? 'var(--color-primary)' : undefined }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                  <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.08rem' }}>{t.tableLabel}</strong>
                  {t.billRequested ? (
                    <span className="status-pill status-new">Bill Requested!</span>
                  ) : (
                    <span className="soon-tag">{t.roundsCount} round{t.roundsCount > 1 ? 's' : ''}</span>
                  )}
                </div>
                <div className="muted-text" style={{ fontSize: '0.8rem' }}>
                  {t.pendingRounds > 0 ? `${t.pendingRounds} round(s) still in kitchen` : 'All rounds served ✓'}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ color: 'var(--color-primary)' }}>Running: {currencySymbol}{t.total}</strong>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => closeTableTab(t)}>
                    Final Bill →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="page-head-row" style={{ marginBottom: 0 }}>
        <div className="range-pills">
          {['all', 'new', 'preparing', 'ready', 'served', 'cancelled'].map((s) => (
            <button key={s} type="button" className={`btn btn-sm ${filter === s ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFilter(s)}>
              {s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', fontWeight: 700 }}>
          Return reason:
          <select className="form-control" style={{ minHeight: 34, width: 'auto' }} value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="Unopened Return">Unopened Return</option>
            <option value="Guest Cancelled">Guest Cancelled</option>
            <option value="Wrong Item">Wrong Item</option>
            <option value="Out of Stock">Out of Stock</option>
            <option value="Complimentary">Complimentary</option>
          </select>
        </label>
      </div>

      {visible.length === 0 ? (
        <div className="card"><p className="muted-text">No orders in this queue yet.</p></div>
      ) : (
        <div className="orders-grid">
          {visible.map((o) => (
            <div key={o.id} className={`card order-card order-${o.status}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem' }}>#{o.orderNo}</strong>
                  <div className="muted-text" style={{ fontSize: '0.78rem' }}>
                    {o.mode.replace('_', ' ')} {o.tableLabel ? `· ${o.tableLabel}` : ''} · {new Date(o.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                <span className={`status-pill status-${o.status}`}>{o.status}</span>
              </div>

              {o.tableSession && (
                <div>
                  <span className="soon-tag">
                    Tab: {o.tableSession.tableLabel} · {o.tableSession.status === 'open' ? 'Open Tab' : 'Closed'}
                  </span>
                </div>
              )}

              {(o.guestName || o.guestPhone || o.guestAddress || o.pickupTime) && (
                <div className="muted-text" style={{ fontSize: '0.82rem' }}>
                  {o.guestName && <div>👤 {o.guestName} {o.guestPhone ? `(${o.guestPhone})` : ''}</div>}
                  {o.pickupTime && <div>🕒 Pickup: {o.pickupTime}</div>}
                  {o.guestAddress && <div>📍 {o.guestAddress}</div>}
                </div>
              )}

              <div className="order-lines">
                {o.items.map((it) => {
                  const linkedBill = o.bill ?? o.tableSession?.bill ?? null;
                  const isLocked =
                    o.status === 'cancelled' ||
                    Boolean(linkedBill) ||
                    o.tableSession?.status === 'billed' ||
                    (o.status === 'served' && o.tableSession?.status !== 'open');
                  const canAdjust = !isLocked;
                  return (
                    <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', opacity: it.qty === 0 ? 0.5 : 1 }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <span style={{ textDecoration: it.qty === 0 ? 'line-through' : 'none' }}>
                          <strong>{it.qty}×</strong> {it.name}{it.variantLabel ? ` (${it.variantLabel})` : ''}{it.addonsText ? ` + ${it.addonsText}` : ''}
                        </span>
                        {(it.returnedQty ?? 0) > 0 && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--color-primary)', fontWeight: 700 }}>
                            ↩ {it.returnedQty} returned{it.returnReason ? ` (${it.returnReason})` : ''}
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                        {canAdjust && (
                          <div className="qty-stepper" style={{ height: 28 }}>
                            <button type="button" title="Return 1" className="qty-btn" style={{ width: 24, height: 26, fontSize: '0.9rem' }} disabled={it.qty <= 0} onClick={() => adjustOrderItem(o.id, it, it.qty - 1)}>−</button>
                            <button type="button" title="Add 1" className="qty-btn" style={{ width: 24, height: 26, fontSize: '0.9rem' }} onClick={() => adjustOrderItem(o.id, it, it.qty + 1)}>+</button>
                          </div>
                        )}
                        <span style={{ whiteSpace: 'nowrap' }}>{currencySymbol}{it.lineTotal}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {o.note && <div style={{ fontSize: '0.8rem', background: 'var(--color-accent-soft)', padding: '0.45rem 0.65rem', borderRadius: 8 }}>Note: {o.note}</div>}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>Round: {currencySymbol}{o.total}</strong>
                {o.couponCode && <span className="soon-tag">{o.couponCode}</span>}
              </div>

              <div className="row-actions">
                {(() => {
                  const linkedBill = o.bill ?? o.tableSession?.bill ?? null;
                  const isClosed = Boolean(linkedBill) || o.tableSession?.status === 'billed';
                  return (
                    <>
                      {!isClosed && o.status === 'new' && <button type="button" className="btn btn-accent btn-sm" onClick={() => setStatus(o.id, 'preparing')}>Start Preparing</button>}
                      {!isClosed && o.status === 'preparing' && <button type="button" className="btn btn-primary btn-sm" onClick={() => setStatus(o.id, 'ready')}>Mark Ready</button>}
                      {!isClosed && o.status === 'ready' && (
                        <button type="button" className="btn btn-dark btn-sm" onClick={() => setStatus(o.id, 'served')}>
                          {o.mode === 'dine_in' ? 'Mark Served' : 'Mark Served & Bill'}
                        </button>
                      )}
                      {linkedBill && (
                        <Link href={`/app/bills/${linkedBill.id}`} className="btn btn-outline btn-sm">
                          {linkedBill.status === 'paid' ? '🔒' : '🧾'} {linkedBill.billNo} ({linkedBill.status}) →
                        </Link>
                      )}
                      {!linkedBill && isClosed && (
                        <span className="soon-tag">🔒 Billed &amp; Locked</span>
                      )}
                      {!isClosed && (o.status === 'new' || o.status === 'preparing') && (
                        <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setStatus(o.id, 'cancelled')}>Cancel</button>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
