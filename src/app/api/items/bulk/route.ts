import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

const schema = z.object({
  ids: z.array(z.number().int().positive()).min(1),
  action: z.enum(['activate', 'hide', 'soldout', 'instock', 'delete']),
});

export async function POST(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid bulk request.' }, { status: 422 });

  const where = { restaurantId: user.restaurantId, id: { in: parsed.data.ids } };
  if (parsed.data.action === 'delete') {
    await prisma.item.deleteMany({ where });
  } else if (parsed.data.action === 'activate') {
    await prisma.item.updateMany({ where, data: { isActive: true } });
  } else if (parsed.data.action === 'hide') {
    await prisma.item.updateMany({ where, data: { isActive: false } });
  } else if (parsed.data.action === 'soldout') {
    await prisma.item.updateMany({ where, data: { isSoldout: true } });
  } else if (parsed.data.action === 'instock') {
    await prisma.item.updateMany({ where, data: { isSoldout: false } });
  }

  return NextResponse.json({ ok: true });
}
