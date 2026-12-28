import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { AlertsClient } from '@/components/AlertsClient';

export const dynamic = 'force-dynamic';

export default async function AlertsPage() {
  const user = await requireOwnerSession();
  if (!user) return null;

  const alerts = await prisma.serviceRequest.findMany({
    where: { restaurantId: user.restaurantId },
    orderBy: [{ status: 'asc' }, { id: 'desc' }],
    take: 100,
  });

  return <AlertsClient initialAlerts={alerts.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() }))} />;
}
