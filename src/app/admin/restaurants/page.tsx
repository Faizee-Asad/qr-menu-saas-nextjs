import { prisma } from '@/lib/prisma';
import { AdminRestaurantsClient } from '@/components/AdminRestaurantsClient';

export const dynamic = 'force-dynamic';

export default async function AdminRestaurantsPage() {
  const rows = await prisma.restaurant.findMany({
    include: {
      owner: { select: { email: true } },
      _count: { select: { items: true, scanLogs: true } },
    },
    orderBy: { id: 'desc' },
    take: 100,
  });

  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Restaurants ({rows.length})</h1>
          <p className="muted-text">Manage tenant status, extend trials, or impersonate owners.</p>
        </div>
      </div>
      <AdminRestaurantsClient
        rows={rows.map((r) => ({
          id: r.id,
          name: r.name,
          slug: r.slug,
          ownerEmail: r.owner.email,
          status: r.status,
          itemsCount: r._count.items,
          scansCount: r._count.scanLogs,
          trialEndsAt: r.trialEndsAt?.toISOString() ?? null,
        }))}
      />
    </div>
  );
}
