import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { OrdersClient } from '@/components/OrdersClient';

export const dynamic = 'force-dynamic';

export default async function OrdersPage() {
  const user = await requireOwnerSession();
  if (!user) return null;

  const [restaurant, orders] = await Promise.all([
    prisma.restaurant.findUniqueOrThrow({ where: { id: user.restaurantId }, select: { currencySymbol: true } }),
    prisma.order.findMany({ where: { restaurantId: user.restaurantId }, include: { items: true }, orderBy: { id: 'desc' }, take: 100 }),
  ]);

  return (
    <OrdersClient
      currencySymbol={restaurant.currencySymbol}
      initialOrders={orders.map((o) => ({
        ...o,
        total: Number(o.total),
        createdAt: o.createdAt.toISOString(),
        items: o.items.map((it) => ({ ...it, lineTotal: Number(it.lineTotal) })),
      }))}
    />
  );
}
