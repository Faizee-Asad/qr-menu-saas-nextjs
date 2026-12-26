import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { recordAuditLog } from '@/lib/utils';

const schema = z.object({
  days: z.number().int().min(1).max(365).default(30),
  planId: z.number().int().positive().nullable().optional(),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ ok: false, error: 'Forbidden.' }, { status: 403 });
  const id = Number((await params).id);

  const restaurant = await prisma.restaurant.findUnique({ where: { id } });
  if (!restaurant) return NextResponse.json({ ok: false, error: 'Restaurant not found.' }, { status: 404 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid input.' }, { status: 422 });

  if (parsed.data.planId) {
    const plan = await prisma.plan.findUnique({ where: { id: parsed.data.planId } });
    if (!plan) return NextResponse.json({ ok: false, error: 'Plan not found.' }, { status: 404 });

    const endsAt = new Date();
    endsAt.setDate(endsAt.getDate() + parsed.data.days);

    await prisma.$transaction([
      prisma.subscription.updateMany({ where: { restaurantId: id, status: 'active' }, data: { status: 'expired' } }),
      prisma.subscription.create({
        data: { restaurantId: id, planId: plan.id, startsAt: new Date(), endsAt, status: 'active', billingCycle: 'monthly' },
      }),
      prisma.restaurant.update({
        where: { id },
        data: { status: plan.slug === 'trial' ? 'trial' : 'active', ...(plan.slug === 'trial' ? { trialEndsAt: endsAt } : {}) },
      }),
    ]);
  } else {
    const base = restaurant.trialEndsAt && restaurant.trialEndsAt > new Date() ? restaurant.trialEndsAt : new Date();
    const newTrialEnd = new Date(base);
    newTrialEnd.setDate(newTrialEnd.getDate() + parsed.data.days);

    await prisma.restaurant.update({
      where: { id },
      data: { trialEndsAt: newTrialEnd, ...(restaurant.status === 'expired' ? { status: 'trial' } : {}) },
    });

    const activeSub = await prisma.subscription.findFirst({
      where: { restaurantId: id, status: 'active' },
      orderBy: { endsAt: 'desc' },
    });
    if (activeSub) {
      const subBase = activeSub.endsAt > new Date() ? activeSub.endsAt : new Date();
      const subEnd = new Date(subBase);
      subEnd.setDate(subEnd.getDate() + parsed.data.days);
      await prisma.subscription.update({ where: { id: activeSub.id }, data: { endsAt: subEnd } });
    }
  }

  await recordAuditLog('admin.restaurant_extended', admin.id, id, { days: parsed.data.days, planId: parsed.data.planId });
  return NextResponse.json({ ok: true });
}
