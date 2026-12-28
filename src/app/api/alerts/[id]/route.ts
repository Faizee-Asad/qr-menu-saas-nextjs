import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

export async function PATCH(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  const updated = await prisma.serviceRequest.updateMany({
    where: { id, restaurantId: user.restaurantId },
    data: { status: 'resolved' },
  });
  if (updated.count === 0) return NextResponse.json({ ok: false, error: 'Alert not found.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
