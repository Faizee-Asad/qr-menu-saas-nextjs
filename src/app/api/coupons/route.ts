import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

const schema = z.object({
  code: z.string().trim().min(2).max(40),
  discountType: z.enum(['percent', 'flat']).default('percent'),
  value: z.number().positive(),
  minOrder: z.number().min(0).default(0),
  expiresAt: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const coupons = await prisma.coupon.findMany({
    where: { restaurantId: user.restaurantId },
    orderBy: { id: 'desc' },
  });
  return NextResponse.json({
    ok: true,
    coupons: coupons.map((c) => ({ ...c, value: Number(c.value), minOrder: Number(c.minOrder) })),
  });
}

export async function POST(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid coupon.' }, { status: 422 });

  const code = parsed.data.code.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (code.length < 2) return NextResponse.json({ ok: false, error: 'Invalid coupon code.' }, { status: 422 });

  const dup = await prisma.coupon.findUnique({ where: { restaurantId_code: { restaurantId: user.restaurantId, code } } });
  if (dup) return NextResponse.json({ ok: false, error: 'Coupon code already exists.' }, { status: 409 });

  const coupon = await prisma.coupon.create({
    data: {
      restaurantId: user.restaurantId,
      code,
      discountType: parsed.data.discountType,
      value: parsed.data.value,
      minOrder: parsed.data.minOrder,
      isActive: parsed.data.isActive,
      expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
    },
  });
  return NextResponse.json({ ok: true, coupon: { ...coupon, value: Number(coupon.value), minOrder: Number(coupon.minOrder) } }, { status: 201 });
}
