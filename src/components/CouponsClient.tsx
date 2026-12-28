'use client';

import { useState } from 'react';

interface CouponRow {
  id: number;
  code: string;
  discountType: 'percent' | 'flat';
  value: number;
  minOrder: number;
  isActive: boolean;
}

export function CouponsClient({ initialCoupons }: { initialCoupons: CouponRow[] }) {
  const [coupons, setCoupons] = useState(initialCoupons);
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'flat'>('percent');
  const [value, setValue] = useState(10);
  const [minOrder, setMinOrder] = useState(0);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const refresh = async () => {
    const res = await fetch('/api/coupons');
    const data = await res.json();
    if (data.ok) setCoupons(data.coupons);
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const res = await fetch('/api/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, discountType, value, minOrder, isActive: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not create coupon.');
      return;
    }
    setMsg(`Coupon ${data.coupon.code} created!`);
    setCode('');
    await refresh();
  };

  const toggle = async (c: CouponRow) => {
    await fetch(`/api/coupons/${c.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    await refresh();
  };

  const remove = async (id: number) => {
    await fetch(`/api/coupons/${id}`, { method: 'DELETE' });
    await refresh();
  };

  return (
    <div className="settings-form">
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Create Promo Code</h2>
        {err && <div className="alert alert-error" style={{ marginBottom: '0.75rem' }}>{err}</div>}
        {msg && <div className="alert alert-success" style={{ marginBottom: '0.75rem' }}>{msg}</div>}
        <form onSubmit={create} className="form-grid-3" style={{ alignItems: 'end' }}>
          <div className="form-group">
            <label>Code</label>
            <input className="form-control" placeholder="FLAT10" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required />
          </div>
          <div className="form-group">
            <label>Type &amp; Value</label>
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              <select className="form-control" value={discountType} onChange={(e) => setDiscountType(e.target.value as 'percent' | 'flat')}>
                <option value="percent">% Off</option>
                <option value="flat">₹ Flat</option>
              </select>
              <input type="number" min={1} className="form-control" value={value} onChange={(e) => setValue(Number(e.target.value))} required />
            </div>
          </div>
          <div className="form-group">
            <label>Min Order (₹)</label>
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              <input type="number" min={0} className="form-control" value={minOrder} onChange={(e) => setMinOrder(Number(e.target.value))} />
              <button type="submit" className="btn btn-primary btn-sm">Add</button>
            </div>
          </div>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Active &amp; Saved Coupons ({coupons.length})</h2>
        {coupons.length === 0 ? <p className="muted-text">No coupons yet. Create one above!</p> : (
          <div className="items-list">
            {coupons.map((c) => (
              <div key={c.id} className="mini-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <strong style={{ fontSize: '1.05rem', color: 'var(--color-primary)' }}>{c.code}</strong>
                  <div className="muted-text" style={{ fontSize: '0.84rem' }}>
                    {c.discountType === 'percent' ? `${c.value}% off` : `₹${c.value} flat off`} · Min order ₹{c.minOrder}
                  </div>
                </div>
                <div className="row-actions">
                  <button type="button" className={`toggle-chip ${c.isActive ? 'is-active' : 'is-hidden'}`} onClick={() => toggle(c)}>
                    {c.isActive ? 'Active' : 'Paused'}
                  </button>
                  <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => remove(c.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
