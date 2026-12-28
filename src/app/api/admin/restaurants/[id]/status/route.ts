import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { recordAuditLog } from '@/lib/utils';

const schema = z.object({
  status: z.enum(['trial', 'active', 'expired', 'suspended']),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ ok: false, error: 'Forbidden.' }, { status: 403 });
  const id = Number((await params).id);

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid status.' }, { status: 422 });

  const newStatus = parsed.data.status;
  const restaurant = await prisma.restaurant.update({ where: { id }, data: { status: newStatus } });

  // When Super Admin switches status to "active" and the restaurant is still stuck on the
  // Trial plan (or has no paid subscription), automatically attach the Pro plan (or highest paid plan)
  // so plan limits match the active status instead of blocking them at Trial's 5-QR limit.
  let upgradedPlanName: string | null = null;
  if (newStatus === 'active') {
    const activePaidSub = await prisma.subscription.findFirst({
      where: {
        restaurantId: id,
        status: 'active',
        endsAt: { gte: new Date() },
        plan: { priceMonthly: { gt: 0 } },
      },
      include: { plan: true },
    });

    if (!activePaidSub) {
      const targetPlan =
        (await prisma.plan.findUnique({ where: { slug: 'pro' } })) ??
        (await prisma.plan.findFirst({
          where: { isActive: true, priceMonthly: { gt: 0 } },
          orderBy: { priceMonthly: 'desc' },
        }));

      if (targetPlan) {
        const startsAt = new Date();
        const endsAt = new Date(startsAt);
        endsAt.setDate(endsAt.getDate() + 365);

        await prisma.$transaction([
          prisma.subscription.updateMany({
            where: { restaurantId: id, status: 'active' },
            data: { status: 'expired' },
          }),
          prisma.subscription.create({
            data: {
              restaurantId: id,
              planId: targetPlan.id,
              startsAt,
              endsAt,
              status: 'active',
              billingCycle: 'yearly',
            },
          }),
        ]);
        upgradedPlanName = targetPlan.name;
      }
    }
  }

  await recordAuditLog('admin.restaurant_status', admin.id, id, {
    status: newStatus,
    ...(upgradedPlanName ? { autoAssignedPlan: upgradedPlanName } : {}),
  });

  return NextResponse.json({ ok: true, restaurant, upgradedPlanName });
}
