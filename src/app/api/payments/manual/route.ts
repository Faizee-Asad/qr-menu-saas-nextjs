import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { createPendingPaymentWithSubscription } from '@/lib/razorpay';
import { getSetting, recordAuditLog } from '@/lib/utils';

const schema = z.object({
  planId: z.number().int().positive(),
  billingCycle: z.enum(['monthly', 'yearly']).default('monthly'),
  utrRef: z.string().trim().min(6, 'UTR / reference must be at least 6 characters.').max(120),
});

export async function POST(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });

  const plan = await prisma.plan.findUnique({ where: { id: parsed.data.planId } });
  if (!plan || !plan.isActive || Number(plan.priceMonthly) <= 0) {
    return NextResponse.json({ ok: false, error: 'Please select a valid paid plan.' }, { status: 422 });
  }

  const dup = await prisma.payment.findUnique({ where: { gatewayRef: parsed.data.utrRef } });
  if (dup) return NextResponse.json({ ok: false, error: 'This transaction reference has already been submitted.' }, { status: 409 });

  const baseAmount =
    parsed.data.billingCycle === 'yearly' && Number(plan.priceYearly) > 0
      ? Number(plan.priceYearly)
      : Number(plan.priceMonthly);
  const gstPercent = Math.max(0, Number(await getSetting('gst_percent', '18')) || 18);
  const tax = Math.round(baseAmount * (gstPercent / 100) * 100) / 100;
  const total = Math.round((baseAmount + tax) * 100) / 100;

  const created = await createPendingPaymentWithSubscription({
    restaurantId: user.restaurantId,
    planId: plan.id,
    billingCycle: parsed.data.billingCycle,
    amount: total,
    tax,
    method: 'manual_upi',
    gatewayRef: parsed.data.utrRef,
  });

  await recordAuditLog('billing.manual_submitted', user.id, user.restaurantId, {
    paymentId: created.paymentId,
    utrRef: parsed.data.utrRef,
  });

  return NextResponse.json({ ok: true, message: 'Payment reference submitted! Super Admin will verify and activate your plan shortly.' });
}
