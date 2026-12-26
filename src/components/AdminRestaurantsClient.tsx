'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface AdminRestaurantRow {
  id: number;
  name: string;
  slug: string;
  ownerEmail: string;
  status: string;
  itemsCount: number;
  scansCount: number;
  trialEndsAt: string | null;
}

export function AdminRestaurantsClient({ rows }: { rows: AdminRestaurantRow[] }) {
  const router = useRouter();

  const updateStatus = async (id: number, status: string) => {
    await fetch(`/api/admin/restaurants/${id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    router.refresh();
  };

  const extend = async (id: number, days: number) => {
    await fetch(`/api/admin/restaurants/${id}/extend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days }),
    });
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
    <div className="card">
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Restaurant</th>
              <th>Owner</th>
              <th>Status</th>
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
  );
}
