'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

interface BillingPlan {
  id: number;
  name: string;
  slug: string;
  priceMonthly: number;
  priceYearly: number;
  limits: { items: number; categories: number; tables: number };
}

interface PaymentRow {
  id: number;
  amount: number;
  tax: number;
  method: string;
  gatewayRef: string | null;
  status: string;
  invoiceNo: string | null;
  createdAt: string;
}

export function BillingClient({
  currentPlanSlug,
  plans,
  payments,
  gstPercent,
  razorpayConfigured,
}: {
  currentPlanSlug: string;
  plans: BillingPlan[];
  payments: PaymentRow[];
  gstPercent: number;
  razorpayConfigured: boolean;
}) {
  const router = useRouter();
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [utrRef, setUtrRef] = useState('');
  const [manualPlanId, setManualPlanId] = useState<number>(plans[0]?.id || 0);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const loadRazorpayScript = () =>
    new Promise<boolean>((resolve) => {
      if (window.Razorpay) return resolve(true);
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.body.appendChild(s);
    });

  const payOnline = async (planId: number) => {
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const ok = await loadRazorpayScript();
      if (!ok) {
        setErr('Unable to load Razorpay Checkout.');
        return;
      }
      const res = await fetch('/api/payments/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId, billingCycle: cycle }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || 'Could not initiate payment.');
        return;
      }
      const rzp = new window.Razorpay!({
        key: data.keyId,
        amount: data.amountPaise,
        currency: data.currency,
        name: 'MenuQR SaaS',
        description: data.planName,
        order_id: data.orderId,
        prefill: { name: data.userName, email: data.userEmail, contact: data.userPhone },
        handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          const vRes = await fetch('/api/payments/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              paymentId: data.paymentId,
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            }),
          });
          const vData = await vRes.json();
          if (vRes.ok) {
            setMsg(vData.message);
            router.refresh();
          } else {
            setErr(vData.error || 'Verification failed.');
          }
        },
      });
      rzp.open();
    } finally {
      setBusy(false);
    }
  };

  const submitManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const res = await fetch('/api/payments/manual', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: manualPlanId, billingCycle: cycle, utrRef }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not submit payment reference.');
      return;
    }
    setMsg(data.message);
    setUtrRef('');
    router.refresh();
  };

  return (
    <div className="settings-form">
      {err && <div className="alert alert-error">{err}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      <div className="card">
        <div className="card-head">
          <div>
            <h2>Upgrade Your Plan</h2>
            <p className="muted-text">Prices exclude {gstPercent}% GST.</p>
          </div>
          <div className="cycle-switch">
            <button type="button" className={`btn btn-sm ${cycle === 'monthly' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setCycle('monthly')}>Monthly</button>
            <button type="button" className={`btn btn-sm ${cycle === 'yearly' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setCycle('yearly')}>Yearly</button>
          </div>
        </div>

        <div className="plans-grid">
          {plans.map((p) => {
            const isCurrent = p.slug === currentPlanSlug;
            const amount = cycle === 'yearly' && p.priceYearly > 0 ? p.priceYearly : p.priceMonthly;
            return (
              <div key={p.id} className={`plan-card ${isCurrent ? 'is-current' : ''}`}>
                <h3>{p.name}</h3>
                <div className="plan-price">
                  <strong>₹{amount.toLocaleString('en-IN')}</strong>
                  <span>/{cycle === 'yearly' ? 'year' : 'month'}</span>
                </div>
                <ul className="plan-features">
                  <li>✓ {p.limits.items === -1 ? 'Unlimited' : p.limits.items} Items</li>
                  <li>✓ {p.limits.categories === -1 ? 'Unlimited' : p.limits.categories} Categories</li>
                  <li>✓ {p.limits.tables === -1 ? 'Unlimited' : p.limits.tables} Table QRs</li>
                </ul>
                {razorpayConfigured ? (
                  <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={() => payOnline(p.id)}>
                    {isCurrent ? 'Renew Plan' : `Pay ₹${Math.round(amount * (1 + gstPercent / 100))}`}
                  </button>
                ) : (
                  <button type="button" className="btn btn-outline btn-block" onClick={() => setManualPlanId(p.id)}>
                    Select for Manual UPI
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Manual UPI / Bank Transfer</h2>
        <p className="muted-text" style={{ marginBottom: '0.875rem' }}>
          Already paid via UPI or Bank transfer? Submit your UTR / Reference below for Super Admin approval.
        </p>
        <form onSubmit={submitManual} className="form-grid-3" style={{ alignItems: 'end' }}>
          <div className="form-group">
            <label>Plan</label>
            <select className="form-control" value={manualPlanId} onChange={(e) => setManualPlanId(Number(e.target.value))}>
              {plans.map((p) => <option key={p.id} value={p.id}>{p.name} ({cycle})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>UTR / Transaction Ref</label>
            <input className="form-control" value={utrRef} onChange={(e) => setUtrRef(e.target.value)} required placeholder="e.g. 412345678901" />
          </div>
          <button type="submit" className="btn btn-primary">Submit Reference</button>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Payment History</h2>
        {payments.length === 0 ? (
          <p className="muted-text">No payments recorded yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Method</th>
                  <th>Reference</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Invoice</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((pay) => (
                  <tr key={pay.id}>
                    <td>{new Date(pay.createdAt).toLocaleDateString('en-IN')}</td>
                    <td>{pay.method}</td>
                    <td><code>{pay.gatewayRef || '—'}</code></td>
                    <td>₹{pay.amount.toLocaleString('en-IN')}</td>
                    <td><span className={`status-pill status-${pay.status === 'failed' ? 'suspended' : 'active'}`}>{pay.status}</span></td>
                    <td>
                      {pay.status === 'paid' ? (
                        <Link href={`/app/billing/invoice/${pay.id}`} className="text-link">View</Link>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
