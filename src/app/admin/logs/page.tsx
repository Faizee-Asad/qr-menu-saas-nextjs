import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function AdminLogsPage() {
  const logs = await prisma.auditLog.findMany({
    include: {
      user: { select: { email: true } },
      restaurant: { select: { name: true } },
    },
    orderBy: { id: 'desc' },
    take: 100,
  });

  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Audit Logs</h1>
          <p className="muted-text">Latest 100 platform actions and security events.</p>
        </div>
      </div>
      <div className="card">
        <div className="table-responsive">
          <table className="data-table">
            <thead><tr><th>Time</th><th>Action</th><th>User</th><th>Restaurant</th><th>IP</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td>{l.createdAt.toLocaleString('en-IN')}</td>
                  <td><code>{l.action}</code></td>
                  <td>{l.user?.email || 'system'}</td>
                  <td>{l.restaurant?.name || '—'}</td>
                  <td>{l.ip || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
