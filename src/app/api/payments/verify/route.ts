import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { markPaymentPaidAndActivate, verifyRazorpaySignature } from '@/lib/razorpay';
import { recordAuditLog } from '@/lib/utils';

const schema = z.object({
  paymentId: z.number().int().positive(),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid verification payload.' }, { status: 422 });

  const payment = await prisma.payment.findFirst({
    where: { id: parsed.data.paymentId, restaurantId: user.restaurantId },
  });
  if (!payment) return NextResponse.json({ ok: false, error: 'Payment record not found.' }, { status: 404 });
  if (payment.status === 'paid') return NextResponse.json({ ok: true, message: 'Plan already activated.' });
  if (payment.gatewayRef !== parsed.data.razorpayOrderId) {
    return NextResponse.json({ ok: false, error: 'Order reference mismatch.' }, { status: 422 });
  }

  const valid = await verifyRazorpaySignature(
    parsed.data.razorpayOrderId,
    parsed.data.razorpayPaymentId,
    parsed.data.razorpaySignature
  );
  if (!valid) return NextResponse.json({ ok: false, error: 'Payment signature verification failed.' }, { status: 400 });

  await markPaymentPaidAndActivate(payment.id, parsed.data.razorpayPaymentId);
  await recordAuditLog('billing.razorpay_verified', user.id, user.restaurantId, {
    paymentId: payment.id,
    razorpayPaymentId: parsed.data.razorpayPaymentId,
  });

  return NextResponse.json({ ok: true, message: 'Payment verified and subscription activated!' });
}
