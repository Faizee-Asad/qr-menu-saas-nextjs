import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';

const schema = z.object({
  restaurantId: z.number().int().nonnegative(),
  code: z.string().trim().min(1).max(40),
  subtotal: z.number().min(0),
});

export async function POST(req: NextRequest) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid coupon request.' }, { status: 422 });

  const code = parsed.data.code.toUpperCase();
  if (parsed.data.restaurantId === 0) {
    if (code === 'DEMO10' || code === 'FLAT10') {
      const discount = Math.round(parsed.data.subtotal * 0.1 * 100) / 100;
      return NextResponse.json({ ok: true, code, discount, message: '10% demo discount applied!' });
    }
    return NextResponse.json({ ok: false, error: 'Try code DEMO10 on the demo menu!' }, { status: 404 });
  }

  const coupon = await prisma.coupon.findUnique({
    where: { restaurantId_code: { restaurantId: parsed.data.restaurantId, code } },
  });
  if (!coupon || !coupon.isActive || (coupon.expiresAt && coupon.expiresAt < new Date())) {
    return NextResponse.json({ ok: false, error: 'Invalid or expired coupon code.' }, { status: 404 });
  }
  if (parsed.data.subtotal < Number(coupon.minOrder)) {
    return NextResponse.json({ ok: false, error: `Minimum order of ₹${Number(coupon.minOrder)} required.` }, { status: 422 });
  }

  const discount =
    coupon.discountType === 'percent'
      ? Math.round((parsed.data.subtotal * Number(coupon.value)) / 100 * 100) / 100
      : Math.min(parsed.data.subtotal, Number(coupon.value));

  return NextResponse.json({
    ok: true,
    code: coupon.code,
    discount,
    message: coupon.discountType === 'percent' ? `${Number(coupon.value)}% off applied!` : `₹${Number(coupon.value)} off applied!`,
  });
}
