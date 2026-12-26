import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { getSetting } from '@/lib/utils';
import { DashboardShell } from '@/components/DashboardShell';

export const dynamic = 'force-dynamic';

export default async function OwnerAppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireOwnerSession();
  if (!user) redirect('/login');

  const restaurant = await prisma.restaurant.findUnique({ where: { id: user.restaurantId } });
  if (!restaurant) redirect('/login');

  const announcement = await getSetting('announcement_banner', '');

  return (
    <DashboardShell
      restaurantName={restaurant.name}
      restaurantSlug={restaurant.slug}
      restaurantStatus={restaurant.status}
      userName={user.name}
      userEmail={user.email}
      announcement={announcement}
      impersonating={Boolean(user.impersonatorId)}
    >
      {children}
    </DashboardShell>
  );
}
