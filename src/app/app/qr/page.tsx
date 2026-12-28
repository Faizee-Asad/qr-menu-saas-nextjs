import { headers } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { QrClient } from '@/components/QrClient';

export const dynamic = 'force-dynamic';

export default async function QrPage() {
  const user = await requireOwnerSession();
  if (!user) return null;

  const h = await headers();
  const proto = h.get('x-forwarded-proto') || 'http';
  const host = h.get('x-forwarded-host') || h.get('host') || 'localhost:3000';
  const baseUrl = (process.env.APP_URL || `${proto}://${host}`).replace(/\/+$/, '');

  const [restaurant, tables] = await Promise.all([
    prisma.restaurant.findUniqueOrThrow({ where: { id: user.restaurantId } }),
    prisma.diningTable.findMany({ where: { restaurantId: user.restaurantId }, orderBy: [{ tableType: 'asc' }, { id: 'asc' }] }),
  ]);

  return (
    <QrClient
      restaurantName={restaurant.name}
      slug={restaurant.slug}
      primaryColor={restaurant.primaryColor}
      baseUrl={baseUrl}
      wifiName={restaurant.wifiName}
      wifiPass={restaurant.wifiPass}
      initialTables={tables.map((t) => ({ id: t.id, label: t.label, tableType: t.tableType, token: t.token }))}
    />
  );
}
