import { prisma } from '@/lib/prisma';
import { AdminRestaurantsClient } from '@/components/AdminRestaurantsClient';

export const dynamic = 'force-dynamic';

export default async function AdminRestaurantsPage() {
  const [rows, plans] = await Promise.all([
    prisma.restaurant.findMany({
      include: {
        owner: { select: { email: true } },
        _count: { select: { items: true, scanLogs: true } },
        subscriptions: {
          where: { status: 'active', endsAt: { gte: new Date() } },
          include: { plan: { select: { id: true, name: true, slug: true } } },
          orderBy: { endsAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { id: 'desc' },
      take: 100,
    }),
    prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Restaurants ({rows.length})</h1>
          <p className="muted-text">Manage tenant status, assign plans (Trial / Starter / Pro), extend access, or impersonate owners.</p>
        </div>
      </div>
      <AdminRestaurantsClient
        plans={plans}
        rows={rows.map((r) => ({
          id: r.id,
          name: r.name,
          slug: r.slug,
          ownerEmail: r.owner.email,
          status: r.status,
          activePlanId: r.subscriptions[0]?.plan.id ?? plans.find((p) => p.slug === 'trial')?.id ?? 0,
          activePlanName: r.subscriptions[0]?.plan.name ?? 'Trial (14 Days)',
          itemsCount: r._count.items,
          scansCount: r._count.scanLogs,
          trialEndsAt: r.trialEndsAt?.toISOString() ?? null,
        }))}
      />
    </div>
  );
}
