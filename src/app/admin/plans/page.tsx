import { prisma } from '@/lib/prisma';
import { AdminPlansClient } from '@/components/AdminPlansClient';

export const dynamic = 'force-dynamic';

export default async function AdminPlansPage() {
  const plans = await prisma.plan.findMany({ orderBy: { sortOrder: 'asc' } });
  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Subscription Plans</h1>
          <p className="muted-text">Configure pricing tiers, limits, and feature flags.</p>
        </div>
      </div>
      <AdminPlansClient
        plans={plans.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          priceMonthly: Number(p.priceMonthly),
          priceYearly: Number(p.priceYearly),
          limits: p.limitsJson as { items: number; categories: number; tables: number },
          features: p.featuresJson as Record<string, boolean | string>,
          isActive: p.isActive,
          sortOrder: p.sortOrder,
        }))}
      />
    </div>
  );
}
