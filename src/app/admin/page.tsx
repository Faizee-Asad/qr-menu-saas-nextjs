import Link from 'next/link';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  const [totalRestaurants, activeCount, trialCount, pendingPayments, totalScans, recent] = await Promise.all([
    prisma.restaurant.count(),
    prisma.restaurant.count({ where: { status: 'active' } }),
    prisma.restaurant.count({ where: { status: 'trial' } }),
    prisma.payment.count({ where: { status: 'pending' } }),
    prisma.scanLog.count({ where: { event: 'scan' } }),
    prisma.restaurant.findMany({
      include: { owner: { select: { email: true } } },
      orderBy: { id: 'desc' },
      take: 8,
    }),
  ]);

  return (
    <div className="settings-form">
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Platform Overview</h1>
          <p className="muted-text">Super Admin summary across all restaurant tenants.</p>
        </div>
        <Link href="/admin/payments" className="btn btn-primary btn-sm">
          Pending Payments ({pendingPayments})
        </Link>
      </div>
      <div className="dash-grid-stats">
        <div className="stat-card"><span className="stat-label">Total Restaurants</span><strong className="stat-value">{totalRestaurants}</strong></div>
        <div className="stat-card"><span className="stat-label">Active Paid / Trial</span><strong className="stat-value">{activeCount} / {trialCount}</strong></div>
        <div className="stat-card"><span className="stat-label">Total Scans</span><strong className="stat-value">{totalScans}</strong></div>
        <div className="stat-card"><span className="stat-label">Pending Payments</span><strong className="stat-value">{pendingPayments}</strong></div>
      </div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Recent Signups</h2>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr><th>Restaurant</th><th>Slug</th><th>Owner</th><th>Status</th><th>Joined</th></tr>
            </thead>
            <tbody>
              {recent.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.name}</strong></td>
                  <td><Link href={`/m/${r.slug}`} target="_blank"><code>/m/{r.slug}</code></Link></td>
                  <td>{r.owner.email}</td>
                  <td><span className={`status-pill status-${r.status}`}>{r.status}</span></td>
                  <td>{r.createdAt.toLocaleDateString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
