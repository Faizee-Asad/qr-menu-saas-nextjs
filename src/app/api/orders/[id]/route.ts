import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

const schema = z.object({
  status: z.enum(['new', 'preparing', 'ready', 'served', 'cancelled']),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid status.' }, { status: 422 });

  const existing = await prisma.order.findFirst({ where: { id, restaurantId: user.restaurantId } });
  if (!existing) return NextResponse.json({ ok: false, error: 'Order not found.' }, { status: 404 });

  const order = await prisma.order.update({ where: { id }, data: { status: parsed.data.status } });
  return NextResponse.json({ ok: true, order });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  await prisma.order.deleteMany({ where: { id, restaurantId: user.restaurantId } });
  return NextResponse.json({ ok: true });
}
