import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { CategoriesClient } from '@/components/CategoriesClient';

export const dynamic = 'force-dynamic';

export default async function CategoriesPage() {
  const user = await requireOwnerSession();
  if (!user) return null;

  const rows = await prisma.category.findMany({
    where: { restaurantId: user.restaurantId },
    include: { _count: { select: { items: true } } },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });

  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Categories</h1>
          <p className="muted-text">Organize your menu and reorder how guests browse it.</p>
        </div>
      </div>
      <CategoriesClient
        initialCategories={rows.map((c) => ({
          id: c.id,
          name: c.name,
          nameAlt: c.nameAlt,
          sortOrder: c.sortOrder,
          isActive: c.isActive,
          availableFrom: c.availableFrom,
          availableTo: c.availableTo,
          itemsCount: c._count.items,
        }))}
      />
    </div>
  );
}
