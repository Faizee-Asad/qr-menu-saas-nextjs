'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface AlertRow {
  id: number;
  tableLabel: string | null;
  type: 'waiter' | 'water' | 'bill';
  status: 'open' | 'resolved';
  createdAt: string;
}

const ICONS = { waiter: '🔔 Call Waiter', water: '💧 Water Request', bill: '🧾 Bill Request' };

export function AlertsClient({ initialAlerts }: { initialAlerts: AlertRow[] }) {
  const router = useRouter();
  const [alerts, setAlerts] = useState(initialAlerts);

  const refresh = async () => {
    const res = await fetch('/api/alerts');
    const data = await res.json();
    if (data.ok) setAlerts(data.alerts);
    router.refresh();
  };

  const resolve = async (id: number) => {
    await fetch(`/api/alerts/${id}`, { method: 'PATCH' });
    await refresh();
  };

  return (
    <div className="settings-form">
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.65rem' }}>Table Alerts</h1>
          <p className="muted-text">Guest requests for waiter service, water, or check please.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={refresh}>↻ Refresh</button>
      </div>

      <div className="card">
        {alerts.length === 0 ? (
          <p className="muted-text">No table alerts yet — everything is calm on the floor!</p>
        ) : (
          <div className="items-list">
            {alerts.map((a) => (
              <div key={a.id} className="mini-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <strong>{ICONS[a.type]}</strong> · <span className="soon-tag">{a.tableLabel || 'General'}</span>
                  <div className="muted-text" style={{ fontSize: '0.8rem', marginTop: 3 }}>
                    {new Date(a.createdAt).toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="row-actions">
                  <span className={`status-pill status-${a.status}`}>{a.status}</span>
                  {a.status === 'open' && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => resolve(a.id)}>Mark Done ✓</button>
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
