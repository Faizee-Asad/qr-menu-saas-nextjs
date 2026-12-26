import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  const existing = await prisma.diningTable.findFirst({ where: { id, restaurantId: user.restaurantId } });
  if (!existing) return NextResponse.json({ ok: false, error: 'Table not found.' }, { status: 404 });

  await prisma.diningTable.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
