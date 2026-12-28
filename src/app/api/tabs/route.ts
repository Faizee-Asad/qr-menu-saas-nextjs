import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { calcRoundOff, mergeOrderItems } from '@/lib/billing';

export async function GET() {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const [restaurant, sessions, billAlerts] = await Promise.all([
    prisma.restaurant.findUniqueOrThrow({ where: { id: user.restaurantId }, select: { gstPercent: true } }),
    prisma.tableSession.findMany({
      where: { restaurantId: user.restaurantId, status: 'open' },
      include: {
        orders: {
          where: { status: { not: 'cancelled' } },
          include: { items: true },
          orderBy: { id: 'asc' },
        },
      },
      orderBy: { openedAt: 'asc' },
    }),
    prisma.serviceRequest.findMany({
      where: { restaurantId: user.restaurantId, status: 'open', type: 'bill' },
      select: { tableId: true, tableLabel: true },
    }),
  ]);

  const gstPercent = Number(restaurant.gstPercent ?? 5);
  const tabs = sessions
    .filter((s) => s.orders.length > 0)
    .map((s) => {
      const mergedItems = mergeOrderItems(s.orders.flatMap((o) => o.items));
      const subtotal = Math.round(mergedItems.reduce((sum, it) => sum + it.lineTotal, 0) * 100) / 100;
      const discount = Math.round(s.orders.reduce((sum, o) => sum + Number(o.discount), 0) * 100) / 100;
      const taxable = Math.max(0, subtotal - discount);
      const tax = Math.round(taxable * (gstPercent / 100) * 100) / 100;
      const { rounded } = calcRoundOff(taxable + tax);
      const billRequested = billAlerts.some(
        (a) =>
          (s.tableId && a.tableId === s.tableId) ||
          (a.tableLabel || '').toLowerCase() === s.tableLabel.toLowerCase()
      );
      return {
        id: s.id,
        sessionCode: s.sessionCode,
        tableLabel: s.tableLabel,
        openedAt: s.openedAt.toISOString(),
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

  return NextResponse.json({ ok: true, tabs });
}
