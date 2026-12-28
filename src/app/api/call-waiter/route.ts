import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, detectDevice, getClientIp } from '@/lib/utils';

const schema = z.object({
  restaurantId: z.number().int().nonnegative(),
  tableId: z.number().int().positive().nullable().optional(),
  tableLabel: z.string().max(60).optional(),
  type: z.enum(['waiter', 'water', 'bill']).default('waiter'),
  note: z.string().max(255).optional(),
});

const LABELS = {
  waiter: 'Staff has been notified! Someone will be right with you.',
  water: 'Water request sent! Staff will bring it shortly.',
  bill: 'Bill requested! Staff is bringing your check.',
};

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimit('call_waiter', ip, 12, 300))) {
      return NextResponse.json({ ok: false, error: 'Please wait a moment before calling again.' }, { status: 429 });
    }

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 422 });
    }

    const d = parsed.data;
    if (d.restaurantId === 0) {
      return NextResponse.json({ ok: true, message: `Demo: ${LABELS[d.type]}` });
    }

    const restaurant = await prisma.restaurant.findUnique({ where: { id: d.restaurantId } });
    if (!restaurant || !restaurant.callWaiterEnabled) {
      return NextResponse.json({ ok: false, error: 'Service requests are disabled for this restaurant.' }, { status: 400 });
    }

    await prisma.$transaction([
      prisma.serviceRequest.create({
        data: {
          restaurantId: restaurant.id,
          tableId: d.tableId ?? null,
          tableLabel: d.tableLabel || null,
          type: d.type,
          status: 'open',
          note: d.note || null,
        },
      }),
      prisma.scanLog.create({
        data: {
          restaurantId: restaurant.id,
          tableId: d.tableId ?? null,
          event: 'call_waiter',
          device: detectDevice(req.headers.get('user-agent')),
        },
      }),
    ]);

    return NextResponse.json({ ok: true, message: LABELS[d.type] });
  } catch (err) {
    console.error('Call waiter error:', err);
    return NextResponse.json({ ok: false, error: 'Unable to send request.' }, { status: 500 });
  }
}
