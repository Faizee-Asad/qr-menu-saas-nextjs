import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

const schema = z.object({
  order: z.array(z.number().int().positive()),
});

export async function POST(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'Invalid order array.' }, { status: 422 });
  }

  await prisma.$transaction(
    parsed.data.order.map((catId, index) =>
      prisma.category.updateMany({
        where: { id: catId, restaurantId: user.restaurantId },
        data: { sortOrder: index },
      })
    )
  );

  return NextResponse.json({ ok: true });
}
