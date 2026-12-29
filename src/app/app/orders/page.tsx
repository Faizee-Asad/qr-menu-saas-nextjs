import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { calcRoundOff, mergeOrderItems } from '@/lib/billing';
import { OrdersClient } from '@/components/OrdersClient';

export const dynamic = 'force-dynamic';

export default async function OrdersPage() {
  const user = await requireOwnerSession();
  if (!user) return null;

  const rid = user.restaurantId;
  const [restaurant, orders, sessions, billAlerts] = await Promise.all([
    prisma.restaurant.findUniqueOrThrow({ where: { id: rid }, select: { currencySymbol: true, gstPercent: true } }),
    prisma.order.findMany({
      where: { restaurantId: rid },
      include: {
        items: { orderBy: { id: 'asc' } },
        bill: { select: { id: true, billNo: true, status: true, total: true } },
        tableSession: {
          select: {
            id: true,
            sessionCode: true,
            tableLabel: true,
            status: true,
            bill: { select: { id: true, billNo: true, status: true, total: true } },
          },
        },
      },
      orderBy: { id: 'desc' },
      take: 100,
    }),
    prisma.tableSession.findMany({
      where: { restaurantId: rid, status: 'open' },
      include: { orders: { where: { status: { not: 'cancelled' } }, include: { items: true } } },
      orderBy: { openedAt: 'asc' },
    }),
    prisma.serviceRequest.findMany({
      where: { restaurantId: rid, status: 'open', type: 'bill' },
      select: { tableId: true, tableLabel: true },
    }),
  ]);

  const gstPercent = Number(restaurant.gstPercent ?? 5);
  const initialTabs = sessions
    .filter((s) => s.orders.length > 0)
    .map((s) => {
      const merged = mergeOrderItems(s.orders.flatMap((o) => o.items));
      const subtotal = merged.reduce((sum, it) => sum + it.lineTotal, 0);
      const discount = s.orders.reduce((sum, o) => sum + Number(o.discount), 0);
      const taxable = Math.max(0, subtotal - discount);
      const { rounded } = calcRoundOff(taxable + taxable * (gstPercent / 100));
      const billRequested = billAlerts.some(
        (a) => (s.tableId && a.tableId === s.tableId) || (a.tableLabel || '').toLowerCase() === s.tableLabel.toLowerCase()
      );
      return {
        id: s.id,
        sessionCode: s.sessionCode,
        tableLabel: s.tableLabel,
        roundsCount: s.orders.length,
        pendingRounds: s.orders.filter((o) => o.status !== 'served').length,
        billRequested,
        total: rounded,
      };
    });

  return (
    <OrdersClient
      currencySymbol={restaurant.currencySymbol}
      initialTabs={initialTabs}
      initialOrders={orders.map((o) => ({
        ...o,
        total: Number(o.total),
        createdAt: o.createdAt.toISOString(),
        bill: o.bill ? { ...o.bill, total: Number(o.bill.total) } : null,
        tableSession: o.tableSession
          ? {
              ...o.tableSession,
              bill: o.tableSession.bill
                ? { ...o.tableSession.bill, total: Number(o.tableSession.bill.total) }
                : null,
            }
          : null,
        items: o.items.map((it) => ({ ...it, lineTotal: Number(it.lineTotal) })),
      }))}
    />
  );
}
