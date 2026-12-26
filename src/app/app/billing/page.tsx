import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { getCurrentPlan } from '@/lib/plan-guard';
import { getRazorpayCredentials } from '@/lib/razorpay';
import { getSetting } from '@/lib/utils';
import { BillingClient } from '@/components/BillingClient';

export const dynamic = 'force-dynamic';

export default async function BillingPage() {
  const user = await requireOwnerSession();
  if (!user) return null;

  const [currentPlan, plans, payments, gstRaw, rzp] = await Promise.all([
    getCurrentPlan(user.restaurantId),
    prisma.plan.findMany({ where: { isActive: true, priceMonthly: { gt: 0 } }, orderBy: { sortOrder: 'asc' } }),
    prisma.payment.findMany({ where: { restaurantId: user.restaurantId }, orderBy: { id: 'desc' } }),
    getSetting('gst_percent', '18'),
    getRazorpayCredentials(),
  ]);

  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Billing &amp; Subscription</h1>
          <p className="muted-text">Current Plan: <strong>{currentPlan.name}</strong></p>
        </div>
      </div>
      <BillingClient
        currentPlanSlug={currentPlan.slug}
        plans={plans.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          priceMonthly: Number(p.priceMonthly),
          priceYearly: Number(p.priceYearly),
          limits: p.limitsJson as { items: number; categories: number; tables: number },
        }))}
        payments={payments.map((pay) => ({
          id: pay.id,
          amount: Number(pay.amount),
          tax: Number(pay.tax),
          method: pay.method,
          gatewayRef: pay.gatewayRef,
          status: pay.status,
          invoiceNo: pay.invoiceNo,
          createdAt: pay.createdAt.toISOString(),
        }))}
        gstPercent={Number(gstRaw) || 18}
        razorpayConfigured={rzp.configured}
      />
    </div>
  );
}
