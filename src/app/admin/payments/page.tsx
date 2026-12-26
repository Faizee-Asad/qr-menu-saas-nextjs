import { prisma } from '@/lib/prisma';
import { AdminPaymentsClient } from '@/components/AdminPaymentsClient';

export const dynamic = 'force-dynamic';

export default async function AdminPaymentsPage() {
  const payments = await prisma.payment.findMany({
    include: { restaurant: { select: { name: true } } },
    orderBy: { id: 'desc' },
    take: 100,
  });

  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Payments &amp; Approvals</h1>
          <p className="muted-text">Approve manual UPI/Bank transfers or audit Razorpay orders.</p>
        </div>
      </div>
      <AdminPaymentsClient
        payments={payments.map((p) => ({
          id: p.id,
          restaurantName: p.restaurant.name,
          amount: Number(p.amount),
          method: p.method,
          gatewayRef: p.gatewayRef,
          status: p.status,
          createdAt: p.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
