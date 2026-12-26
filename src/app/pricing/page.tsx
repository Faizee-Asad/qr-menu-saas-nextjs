import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { SiteFooter, SiteHeader } from '@/components/SiteHeader';
import { PricingClient, type DisplayPlan } from '@/components/PricingClient';

export const dynamic = 'force-dynamic';

export default async function PricingPage() {
  const user = await getCurrentUser().catch(() => null);
  let plans: DisplayPlan[] = [];
  try {
    const rows = await prisma.plan.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } });
    plans = rows.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      priceMonthly: Number(p.priceMonthly),
      priceYearly: Number(p.priceYearly),
      limits: p.limitsJson as DisplayPlan['limits'],
      features: p.featuresJson as DisplayPlan['features'],
    }));
  } catch {
    plans = [];
  }

  return (
    <>
      <SiteHeader isLoggedIn={Boolean(user)} isAdmin={user?.role === 'super_admin'} />
      <main className="main-content">
        <div className="container">
          <div className="section-head">
            <h1>Simple, transparent pricing</h1>
            <p>Start with a 14-day free trial — no credit card required.</p>
          </div>
          <PricingClient plans={plans} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
