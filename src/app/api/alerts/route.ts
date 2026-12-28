import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

export async function GET() {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const alerts = await prisma.serviceRequest.findMany({
    where: { restaurantId: user.restaurantId },
    orderBy: [{ status: 'asc' }, { id: 'desc' }],
    take: 100,
  });

  return NextResponse.json({ ok: true, alerts });
}
