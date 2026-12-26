'use client';

import { useRouter } from 'next/navigation';

interface PayRow {
  id: number;
  restaurantName: string;
  amount: number;
  method: string;
  gatewayRef: string | null;
  status: string;
  createdAt: string;
}

export function AdminPaymentsClient({ payments }: { payments: PayRow[] }) {
  const router = useRouter();

  const act = async (id: number, action: 'approve' | 'reject') => {
    await fetch(`/api/admin/payments/${id}/${action}`, { method: 'POST' });
    router.refresh();
  };

  return (
    <div className="card">
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr><th>Date</th><th>Restaurant</th><th>Method</th><th>Ref</th><th>Amount</th><th>Status</th><th>Action</th></tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td>{new Date(p.createdAt).toLocaleDateString('en-IN')}</td>
                <td><strong>{p.restaurantName}</strong></td>
                <td>{p.method}</td>
                <td><code>{p.gatewayRef || '—'}</code></td>
                <td>₹{p.amount}</td>
                <td><span className={`status-pill status-${p.status === 'failed' ? 'suspended' : 'active'}`}>{p.status}</span></td>
                <td>
                  {p.status === 'pending' && (
                    <div className="row-actions">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => act(p.id, 'approve')}>Approve</button>
                      <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => act(p.id, 'reject')}>Reject</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
