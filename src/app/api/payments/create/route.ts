import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { createPendingPaymentWithSubscription, createRazorpayOrder, getRazorpayCredentials } from '@/lib/razorpay';
import { getSetting } from '@/lib/utils';

const schema = z.object({
  planId: z.number().int().positive(),
  billingCycle: z.enum(['monthly', 'yearly']).default('monthly'),
});

export async function POST(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid plan selection.' }, { status: 422 });

  const restaurant = await prisma.restaurant.findUnique({ where: { id: user.restaurantId } });
  const plan = await prisma.plan.findUnique({ where: { id: parsed.data.planId } });
  if (!restaurant || !plan || !plan.isActive || Number(plan.priceMonthly) <= 0) {
    return NextResponse.json({ ok: false, error: 'Invalid subscription plan selected.' }, { status: 422 });
  }

  const baseAmount =
    parsed.data.billingCycle === 'yearly' && Number(plan.priceYearly) > 0
      ? Number(plan.priceYearly)
      : Number(plan.priceMonthly);

  const gstPercent = Math.max(0, Number(await getSetting('gst_percent', '18')) || 18);
  const tax = Math.round(baseAmount * (gstPercent / 100) * 100) / 100;
  const total = Math.round((baseAmount + tax) * 100) / 100;
  const amountPaise = Math.round(total * 100);

  try {
    const receipt = `rcpt_${restaurant.id}_${Date.now()}`;
    const order = await createRazorpayOrder(amountPaise, receipt, {
      restaurant_id: String(restaurant.id),
      plan_id: String(plan.id),
      billing_cycle: parsed.data.billingCycle,
    });

    const created = await createPendingPaymentWithSubscription({
      restaurantId: restaurant.id,
      planId: plan.id,
      billingCycle: parsed.data.billingCycle,
      amount: total,
      tax,
      method: 'razorpay',
      gatewayRef: order.id,
    });

    const creds = await getRazorpayCredentials();
    return NextResponse.json({
      ok: true,
      keyId: creds.keyId,
      orderId: order.id,
      amountPaise,
      currency: 'INR',
      paymentId: created.paymentId,
      planName: `${plan.name} (${parsed.data.billingCycle})`,
      restaurantName: restaurant.name,
      userName: user.name,
      userEmail: user.email,
      userPhone: user.phone || restaurant.phone || '',
    });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'Order creation failed.' }, { status: 422 });
  }
}
