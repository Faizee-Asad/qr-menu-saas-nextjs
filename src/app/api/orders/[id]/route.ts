import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { generateBillForOrder, serializeBill } from '@/lib/billing';

const schema = z.object({
  status: z.enum(['new', 'preparing', 'ready', 'served', 'cancelled']),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid status.' }, { status: 422 });

  const existing = await prisma.order.findFirst({
    where: { id, restaurantId: user.restaurantId },
    include: {
      restaurant: { select: { autoBillEnabled: true } },
      bill: { select: { status: true, billNo: true } },
      tableSession: { select: { status: true, bill: { select: { status: true, billNo: true } } } },
    },
  });
  if (!existing) return NextResponse.json({ ok: false, error: 'Order not found.' }, { status: 404 });

  const linkedBill = existing.bill ?? existing.tableSession?.bill ?? null;
  if (linkedBill?.status === 'paid' || existing.tableSession?.status === 'billed') {
    return NextResponse.json(
      { ok: false, error: 'This order is already billed/paid and cannot change status.' },
      { status: 400 }
    );
  }

  const order = await prisma.order.update({ where: { id }, data: { status: parsed.data.status } });

  // Dine-in orders stay on their open TableSession tab until the guests finish at the bill counter!
  // Only auto-generate a single-order bill immediately for Takeaway / Delivery.
  let bill = null;
  if (parsed.data.status === 'served' && existing.mode !== 'dine_in' && existing.restaurant.autoBillEnabled) {
    try {
      const created = await generateBillForOrder(id, user.restaurantId);
      bill = serializeBill(created);
    } catch (err) {
      console.error('Auto-bill generation failed:', err);
    }
  }

  return NextResponse.json({ ok: true, order, bill });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  await prisma.order.deleteMany({ where: { id, restaurantId: user.restaurantId } });
  return NextResponse.json({ ok: true });
}
