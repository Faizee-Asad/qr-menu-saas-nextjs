import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, detectDevice, getClientIp } from '@/lib/utils';

const schema = z.object({
  restaurantId: z.number().int().nonnegative(),
  tableId: z.number().int().positive().nullable().optional(),
  tableLabel: z.string().max(60).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimit('call_waiter', ip, 10, 300))) {
      return NextResponse.json({ ok: false, error: 'Please wait a moment before calling again.' }, { status: 429 });
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 422 });
    }

    if (parsed.data.restaurantId === 0) {
      return NextResponse.json({ ok: true, message: 'Demo: Staff has been notified!' });
    }

    const restaurant = await prisma.restaurant.findUnique({ where: { id: parsed.data.restaurantId } });
    if (!restaurant || !restaurant.callWaiterEnabled) {
      return NextResponse.json({ ok: false, error: 'Call waiter is disabled for this restaurant.' }, { status: 400 });
    }

    await prisma.scanLog.create({
      data: {
        restaurantId: restaurant.id,
        tableId: parsed.data.tableId ?? null,
        event: 'call_waiter',
        device: detectDevice(req.headers.get('user-agent')),
      },
    });

    return NextResponse.json({ ok: true, message: 'Staff has been notified! Someone will be right with you.' });
  } catch (err) {
    console.error('Call waiter error:', err);
    return NextResponse.json({ ok: false, error: 'Unable to send waiter request.' }, { status: 500 });
  }
}
