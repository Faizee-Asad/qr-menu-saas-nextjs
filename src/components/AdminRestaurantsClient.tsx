'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface PlanOption {
  id: number;
  name: string;
  slug: string;
}

interface AdminRestaurantRow {
  id: number;
  name: string;
  slug: string;
  ownerEmail: string;
  status: string;
  activePlanId: number;
  activePlanName: string;
  itemsCount: number;
  scansCount: number;
  trialEndsAt: string | null;
}

export function AdminRestaurantsClient({ rows, plans }: { rows: AdminRestaurantRow[]; plans: PlanOption[] }) {
  const router = useRouter();
  const [notice, setNotice] = useState('');

  const updateStatus = async (id: number, status: string) => {
    setNotice('');
    const res = await fetch(`/api/admin/restaurants/${id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (data.upgradedPlanName) {
      setNotice(`Status set to active & automatically upgraded to ${data.upgradedPlanName} plan (1 year)!`);
    }
    router.refresh();
  };

  const assignPlan = async (id: number, planId: number) => {
    setNotice('');
    const plan = plans.find((p) => p.id === planId);
    const days = plan?.slug === 'trial' ? 14 : 365;
    const res = await fetch(`/api/admin/restaurants/${id}/extend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days, planId }),
    });
    if (res.ok && plan) {
      setNotice(`Assigned ${plan.name} plan (${days} days)!`);
    }
    router.refresh();
  };

  const extend = async (id: number, days: number) => {
    setNotice('');
    await fetch(`/api/admin/restaurants/${id}/extend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days }),
    });
    setNotice(`Extended access by ${days} days.`);
    router.refresh();
  };

  const impersonate = async (id: number) => {
    const res = await fetch(`/api/admin/restaurants/${id}/impersonate`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      router.push(data.redirect || '/app');
      router.refresh();
    }
  };

  return (
    <div className="settings-form">
      {notice && <div className="alert alert-success">{notice}</div>}
      <div className="card">
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Restaurant</th>
                <th>Owner</th>
                <th>Status</th>
                <th>Plan</th>
                <th>Items / Scans</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong>{r.name}</strong>
                    <div><Link href={`/m/${r.slug}`} target="_blank" style={{ fontSize: '0.8rem' }}>/m/{r.slug}</Link></div>
                  </td>
                  <td>{r.ownerEmail}</td>
                  <td>
                    <select
                      className="form-control"
                      style={{ minHeight: 34, width: 'auto' }}
                      value={r.status}
                      onChange={(e) => updateStatus(r.id, e.target.value)}
                    >
                      <option value="trial">trial</option>
                      <option value="active">active</option>
                      <option value="expired">expired</option>
                      <option value="suspended">suspended</option>
                    </select>
                  </td>
                  <td>
                    <select
                      className="form-control"
                      style={{ minHeight: 34, width: 'auto' }}
                      value={r.activePlanId || ''}
                      onChange={(e) => assignPlan(r.id, Number(e.target.value))}
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </td>
                  <td>{r.itemsCount} / {r.scansCount}</td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => extend(r.id, 14)}>+14d</button>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => impersonate(r.id)}>Impersonate</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
