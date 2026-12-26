import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { AddonsClient } from '@/components/AddonsClient';

export const dynamic = 'force-dynamic';

export default async function AddonsPage() {
  const user = await requireOwnerSession();
  if (!user) return null;

  const groups = await prisma.addonGroup.findMany({
    where: { restaurantId: user.restaurantId },
    include: { addons: { orderBy: { id: 'asc' } } },
    orderBy: { id: 'asc' },
  });

  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Add-on Groups</h1>
          <p className="muted-text">Create reusable extras like toppings, dips, or bread choices.</p>
        </div>
      </div>
      <AddonsClient
        initialGroups={groups.map((g) => ({
          id: g.id,
          name: g.name,
          minSelect: g.minSelect,
          maxSelect: g.maxSelect,
          addons: g.addons.map((a) => ({ id: a.id, name: a.name, price: Number(a.price) })),
        }))}
      />
    </div>
  );
}
