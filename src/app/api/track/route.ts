import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, detectDevice, getClientIp } from '@/lib/utils';

const schema = z.object({
  restaurantId: z.number().int().nonnegative(),
  event: z.enum(['scan', 'item_view', 'whatsapp_order', 'call_waiter']),
  tableId: z.number().int().positive().nullable().optional(),
  itemId: z.number().int().positive().nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimit('track', ip, 120, 60))) {
      return NextResponse.json({ ok: false, error: 'Rate limit exceeded.' }, { status: 429 });
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Invalid tracking payload.' }, { status: 422 });
    }

    if (parsed.data.restaurantId === 0) {
      return NextResponse.json({ ok: true, demo: true });
    }

    await prisma.scanLog.create({
      data: {
        restaurantId: parsed.data.restaurantId,
        tableId: parsed.data.tableId ?? null,
        itemId: parsed.data.itemId ?? null,
        event: parsed.data.event,
        device: detectDevice(req.headers.get('user-agent')),
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
