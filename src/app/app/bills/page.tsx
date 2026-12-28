import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { BillsClient } from '@/components/BillsClient';

export const dynamic = 'force-dynamic';

export default async function BillsPage() {
  const user = await requireOwnerSession();
  if (!user) return null;

  const rid = user.restaurantId;
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [restaurant, bills, unbilledOrders] = await Promise.all([
    prisma.restaurant.findUniqueOrThrow({ where: { id: rid }, select: { currencySymbol: true } }),
    prisma.bill.findMany({ where: { restaurantId: rid }, orderBy: { id: 'desc' }, take: 150 }),
    prisma.order.findMany({
      where: { restaurantId: rid, bill: null, status: { not: 'cancelled' } },
      select: { id: true, orderNo: true, tableLabel: true, total: true },
      orderBy: { id: 'desc' },
      take: 40,
    }),
  ]);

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
