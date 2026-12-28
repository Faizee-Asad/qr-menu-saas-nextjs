import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { calcRoundOff, mergeOrderItems } from '@/lib/billing';
import { BillsClient } from '@/components/BillsClient';

export const dynamic = 'force-dynamic';

export default async function BillsPage() {
  const user = await requireOwnerSession();
  if (!user) return null;

  const rid = user.restaurantId;
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [restaurant, bills, sessions, billAlerts, unbilledOrders] = await Promise.all([
    prisma.restaurant.findUniqueOrThrow({ where: { id: rid }, select: { currencySymbol: true, gstPercent: true } }),
    prisma.bill.findMany({ where: { restaurantId: rid }, orderBy: { id: 'desc' }, take: 150 }),
    prisma.tableSession.findMany({
      where: { restaurantId: rid, status: 'open' },
      include: { orders: { where: { status: { not: 'cancelled' } }, include: { items: true }, orderBy: { id: 'asc' } } },
      orderBy: { openedAt: 'asc' },
    }),
    prisma.serviceRequest.findMany({
      where: { restaurantId: rid, status: 'open', type: 'bill' },
      select: { tableId: true, tableLabel: true },
    }),
    prisma.order.findMany({
      where: { restaurantId: rid, bill: null, tableSessionId: null, status: { not: 'cancelled' } },
      select: { id: true, orderNo: true, tableLabel: true, total: true },
      orderBy: { id: 'desc' },
      take: 40,
    }),
  ]);

  const gstPercent = Number(restaurant.gstPercent ?? 5);
  const openTabs = sessions
    .filter((s) => s.orders.length > 0)
    .map((s) => {
      const mergedItems = mergeOrderItems(s.orders.flatMap((o) => o.items));
      const subtotal = Math.round(mergedItems.reduce((sum, it) => sum + it.lineTotal, 0) * 100) / 100;
      const discount = Math.round(s.orders.reduce((sum, o) => sum + Number(o.discount), 0) * 100) / 100;
      const taxable = Math.max(0, subtotal - discount);
      const tax = Math.round(taxable * (gstPercent / 100) * 100) / 100;
      const { rounded } = calcRoundOff(taxable + tax);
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
        subtotal,
        discount,
        tax,
        total: rounded,
        mergedItems,
      };
    });

  const paidBills = bills.filter((b) => b.status === 'paid');
  const todayRevenue = paidBills
    .filter((b) => (b.paidAt ?? b.createdAt) >= startOfDay)
    .reduce((s, b) => s + Number(b.total), 0);
  const unpaidCount = bills.filter((b) => b.status === 'unpaid').length;
  const avgBill = paidBills.length > 0 ? paidBills.reduce((s, b) => s + Number(b.total), 0) / paidBills.length : 0;

  return (
    <BillsClient
      currencySymbol={restaurant.currencySymbol}
      todayRevenue={todayRevenue}
      paidCount={paidBills.length}
      unpaidCount={unpaidCount}
      avgBill={avgBill}
      initialOpenTabs={openTabs}
      unbilledOrders={unbilledOrders.map((o) => ({ ...o, total: Number(o.total) }))}
      initialBills={bills.map((b) => ({
        id: b.id,
        billNo: b.billNo,
        tableLabel: b.tableLabel,
        guestName: b.guestName,
        guestPhone: b.guestPhone,
        mode: b.mode,
        total: Number(b.total),
        status: b.status,
        paymentMethod: b.paymentMethod,
        createdAt: b.createdAt.toISOString(),
      }))}
    />
  );
}
