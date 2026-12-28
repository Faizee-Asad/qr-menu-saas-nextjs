'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface OrderItemRow {
  id: number;
  name: string;
  variantLabel: string | null;
  addonsText: string | null;
  qty: number;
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
}

export function OrdersClient({ initialOrders, currencySymbol }: { initialOrders: OrderRow[]; currencySymbol: string }) {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderRow[]>(initialOrders);
  const [filter, setFilter] = useState('all');
  const [notice, setNotice] = useState('');

  const refresh = async () => {
    const res = await fetch('/api/orders');
    const data = await res.json();
    if (data.ok) setOrders(data.orders);
    router.refresh();
  };

  const setStatus = async (id: number, status: OrderRow['status']) => {
    setNotice('');
    const res = await fetch(`/api/orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (data.bill?.billNo) {
      setNotice(`🧾 Bill ${data.bill.billNo} automatically generated!`);
    }
    await refresh();
  };

  const visible = orders.filter((o) => filter === 'all' || o.status === filter);

  return (
    <div className="settings-form">
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.65rem' }}>Live Kitchen Orders</h1>
          <p className="muted-text">Marking an order Served automatically generates its GST bill.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={refresh}>↻ Refresh</button>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="range-pills">
        {['all', 'new', 'preparing', 'ready', 'served', 'cancelled'].map((s) => (
          <button key={s} type="button" className={`btn btn-sm ${filter === s ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFilter(s)}>
            {s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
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

              {(o.guestName || o.guestPhone || o.guestAddress || o.pickupTime) && (
                <div className="muted-text" style={{ fontSize: '0.82rem' }}>
                  {o.guestName && <div>👤 {o.guestName} {o.guestPhone ? `(${o.guestPhone})` : ''}</div>}
                  {o.pickupTime && <div>🕒 Pickup: {o.pickupTime}</div>}
                  {o.guestAddress && <div>📍 {o.guestAddress}</div>}
                </div>
              )}

              <div className="order-lines">
                {o.items.map((it) => (
                  <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <span><strong>{it.qty}×</strong> {it.name}{it.variantLabel ? ` (${it.variantLabel})` : ''}{it.addonsText ? ` + ${it.addonsText}` : ''}</span>
                    <span>{currencySymbol}{it.lineTotal}</span>
                  </div>
                ))}
              </div>

              {o.note && <div style={{ fontSize: '0.8rem', background: 'var(--color-accent-soft)', padding: '0.45rem 0.65rem', borderRadius: 8 }}>Note: {o.note}</div>}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>Total: {currencySymbol}{o.total}</strong>
                {o.couponCode && <span className="soon-tag">{o.couponCode}</span>}
              </div>

              <div className="row-actions">
                {o.status === 'new' && <button type="button" className="btn btn-accent btn-sm" onClick={() => setStatus(o.id, 'preparing')}>Start Preparing</button>}
                {o.status === 'preparing' && <button type="button" className="btn btn-primary btn-sm" onClick={() => setStatus(o.id, 'ready')}>Mark Ready</button>}
                {o.status === 'ready' && <button type="button" className="btn btn-dark btn-sm" onClick={() => setStatus(o.id, 'served')}>Mark Served &amp; Bill</button>}
                {o.bill && (
                  <Link href={`/app/bills/${o.bill.id}`} className="btn btn-outline btn-sm">
                    🧾 {o.bill.billNo} →
                  </Link>
                )}
                {(o.status === 'new' || o.status === 'preparing') && (
                  <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setStatus(o.id, 'cancelled')}>Cancel</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
