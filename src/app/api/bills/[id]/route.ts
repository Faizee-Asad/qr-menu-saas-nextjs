import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { serializeBill } from '@/lib/billing';

const patchSchema = z.object({
  status: z.enum(['unpaid', 'paid', 'void']).optional(),
  paymentMethod: z.enum(['cash', 'upi', 'card', 'online']).nullable().optional(),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  const bill = await prisma.bill.findFirst({
    where: { id, restaurantId: user.restaurantId },
    include: { items: true },
  });
  if (!bill) return NextResponse.json({ ok: false, error: 'Bill not found.' }, { status: 404 });
  return NextResponse.json({ ok: true, bill: serializeBill(bill) });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid bill update.' }, { status: 422 });

  const existing = await prisma.bill.findFirst({ where: { id, restaurantId: user.restaurantId } });
  if (!existing) return NextResponse.json({ ok: false, error: 'Bill not found.' }, { status: 404 });

  const updated = await prisma.bill.update({
    where: { id },
    data: {
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
      ...(parsed.data.paymentMethod !== undefined ? { paymentMethod: parsed.data.paymentMethod } : {}),
      ...(parsed.data.status === 'paid' ? { paidAt: existing.paidAt ?? new Date() } : {}),
    },
    include: { items: true },
  });

  return NextResponse.json({ ok: true, bill: serializeBill(updated) });
}
