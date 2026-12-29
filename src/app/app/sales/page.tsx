import { requireOwnerSession } from '@/lib/auth';
import { getSalesReport, type SalesPeriod } from '@/lib/sales';
import { SalesDashboardClient } from '@/components/SalesDashboardClient';

export const dynamic = 'force-dynamic';

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const user = await requireOwnerSession();
  if (!user) return null;

  const sp = await searchParams;
  const raw = sp.period || 'daily';
  const period: SalesPeriod = ['daily', 'weekly', 'monthly', 'yearly'].includes(raw)
    ? (raw as SalesPeriod)
    : 'daily';

  const data = await getSalesReport(user.restaurantId, period);
  return <SalesDashboardClient data={data} />;
}
