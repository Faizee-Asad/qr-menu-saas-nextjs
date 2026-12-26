import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { getCurrentPlan } from '@/lib/plan-guard';

export async function GET(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const plan = await getCurrentPlan(user.restaurantId);
  if (plan.features.analytics !== 'advanced') {
    return NextResponse.json({ ok: false, error: 'Analytics CSV export is available on the Pro plan.' }, { status: 403 });
  }

  const days = Math.max(7, Math.min(90, Number(req.nextUrl.searchParams.get('days') || 30)));
  const start = new Date();
  start.setDate(start.getDate() - (days - 1));
  start.setHours(0, 0, 0, 0);

  const logs = await prisma.scanLog.findMany({
    where: { restaurantId: user.restaurantId, createdAt: { gte: start }, event: { in: ['scan', 'whatsapp_order'] } },
    select: { createdAt: true, event: true },
  });

  const map = new Map<string, { scans: number; orders: number }>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    map.set(d.toISOString().slice(0, 10), { scans: 0, orders: 0 });
  }
  for (const l of logs) {
    const key = l.createdAt.toISOString().slice(0, 10);
    const entry = map.get(key);
    if (entry) {
      if (l.event === 'scan') entry.scans++;
      if (l.event === 'whatsapp_order') entry.orders++;
    }
  }

  const csv = [
    'date,scans,whatsapp_orders',
    ...Array.from(map.entries()).map(([date, v]) => `${date},${v.scans},${v.orders}`),
  ].join('\n');

  return new NextResponse('\uFEFF' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="menu-analytics-${days}d.csv"`,
    },
  });
}
