import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);
  const body = (await req.json()) as { isActive?: boolean };

  await prisma.coupon.updateMany({
    where: { id, restaurantId: user.restaurantId },
    data: { ...(body.isActive !== undefined ? { isActive: body.isActive } : {}) },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);
  await prisma.coupon.deleteMany({ where: { id, restaurantId: user.restaurantId } });
  return NextResponse.json({ ok: true });
}
