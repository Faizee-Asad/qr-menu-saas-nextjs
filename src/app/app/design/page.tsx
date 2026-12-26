import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { DesignClient } from '@/components/DesignClient';

export const dynamic = 'force-dynamic';

export default async function DesignPage() {
  const user = await requireOwnerSession();
  if (!user) return null;
  const restaurant = await prisma.restaurant.findUniqueOrThrow({ where: { id: user.restaurantId } });

  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Theme &amp; Design</h1>
          <p className="muted-text">Customize how your public QR menu looks on guests&apos; phones.</p>
        </div>
      </div>
      <DesignClient
        initialTheme={restaurant.theme}
        initialColor={restaurant.primaryColor}
        initialFont={restaurant.font}
      />
    </div>
  );
}
