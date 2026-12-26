import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { createPendingPaymentWithSubscription, markPaymentPaidAndActivate } from '@/lib/razorpay';
import { getSetting, recordAuditLog } from '@/lib/utils';

const schema = z.object({
  restaurantId: z.number().int().positive(),
  planId: z.number().int().positive(),
  billingCycle: z.enum(['monthly', 'yearly']).default('monthly'),
  method: z.string().default('manual_bank'),
  amount: z.number().min(0).optional(),
  gatewayRef: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ ok: false, error: 'Forbidden.' }, { status: 403 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid input.' }, { status: 422 });

  const restaurant = await prisma.restaurant.findUnique({ where: { id: parsed.data.restaurantId } });
  const plan = await prisma.plan.findUnique({ where: { id: parsed.data.planId } });
  if (!restaurant || !plan) return NextResponse.json({ ok: false, error: 'Restaurant or plan not found.' }, { status: 404 });

  const amount =
    parsed.data.amount !== undefined
      ? parsed.data.amount
      : parsed.data.billingCycle === 'yearly'
        ? Number(plan.priceYearly)
        : Number(plan.priceMonthly);
  const gstPct = Math.max(0, Number(await getSetting('gst_percent', '18')) || 18);
  const tax = Math.round((amount - amount / (1 + gstPct / 100)) * 100) / 100;
  const ref = parsed.data.gatewayRef || `ADM-${Date.now()}-${restaurant.id}`;

  const created = await createPendingPaymentWithSubscription({
    restaurantId: restaurant.id,
    planId: plan.id,
    billingCycle: parsed.data.billingCycle,
    amount,
    tax,
    method: parsed.data.method,
    gatewayRef: ref,
  });
  await markPaymentPaidAndActivate(created.paymentId, ref);
  await recordAuditLog('admin.manual_payment_recorded', admin.id, restaurant.id, { paymentId: created.paymentId, amount });

  return NextResponse.json({ ok: true });
}
