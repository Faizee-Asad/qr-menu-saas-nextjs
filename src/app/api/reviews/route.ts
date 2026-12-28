import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/utils';

const schema = z.object({
  restaurantId: z.number().int().nonnegative(),
  guestName: z.string().trim().max(80).optional(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
});

export async function GET() {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const reviews = await prisma.review.findMany({
    where: { restaurantId: user.restaurantId },
    orderBy: { id: 'desc' },
    take: 100,
  });
  return NextResponse.json({ ok: true, reviews });
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await checkRateLimit('review', ip, 10, 600))) {
    return NextResponse.json({ ok: false, error: 'Please wait before submitting another review.' }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Please choose a rating between 1 and 5.' }, { status: 422 });

  if (parsed.data.restaurantId === 0) {
    return NextResponse.json({ ok: true, message: 'Demo: Thanks for your feedback!' });
  }

  await prisma.review.create({
    data: {
      restaurantId: parsed.data.restaurantId,
      guestName: parsed.data.guestName || 'Guest',
      rating: parsed.data.rating,
      comment: parsed.data.comment || null,
    },
  });
  return NextResponse.json({ ok: true, message: 'Thank you for rating your experience!' }, { status: 201 });
}
