import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { CouponsClient } from '@/components/CouponsClient';

export const dynamic = 'force-dynamic';

export default async function CouponsPage() {
  const user = await requireOwnerSession();
  if (!user) return null;

  const coupons = await prisma.coupon.findMany({ where: { restaurantId: user.restaurantId }, orderBy: { id: 'desc' } });

  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.65rem' }}>Coupons &amp; Offers</h1>
          <p className="muted-text">Create discount codes guests can apply right inside the menu cart.</p>
        </div>
      </div>
      <CouponsClient initialCoupons={coupons.map((c) => ({ ...c, value: Number(c.value), minOrder: Number(c.minOrder) }))} />
    </div>
  );
}
