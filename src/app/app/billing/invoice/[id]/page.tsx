import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { getSetting } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) notFound();
  const id = Number((await params).id);

  const [payment, restaurant, siteName, supportEmail] = await Promise.all([
    prisma.payment.findFirst({ where: { id, restaurantId: user.restaurantId, status: 'paid' } }),
    prisma.restaurant.findUnique({ where: { id: user.restaurantId } }),
    getSetting('site_name', 'MenuQR SaaS'),
    getSetting('support_email', 'support@example.com'),
  ]);

  if (!payment || !restaurant) notFound();
  const amount = Number(payment.amount);
  const tax = Number(payment.tax);
  const subtotal = Math.max(0, amount - tax);

  return (
    <div className="card" style={{ maxWidth: 680, margin: '1rem auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
        <div>
          <h1 style={{ margin: 0 }}>{siteName}</h1>
          <p className="muted-text">{supportEmail}</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <span className="status-pill">PAID</span>
          <div style={{ fontWeight: 700, marginTop: 6 }}>{payment.invoiceNo || `INV-${payment.id}`}</div>
          <div className="muted-text" style={{ fontSize: '0.85rem' }}>
            {(payment.paidAt || payment.createdAt).toLocaleDateString('en-IN')}
          </div>
        </div>
      </div>
      <div className="mini-card" style={{ marginBottom: '1.25rem' }}>
        <div className="muted-text" style={{ fontSize: '0.8rem' }}>BILLED TO</div>
        <strong>{restaurant.name}</strong>
        {restaurant.address && <div className="muted-text">{restaurant.address}</div>}
      </div>
      <table className="data-table">
        <tbody>
          <tr><td>Subscription Subtotal</td><td style={{ textAlign: 'right' }}>₹{subtotal.toFixed(2)}</td></tr>
          <tr><td>GST / Tax</td><td style={{ textAlign: 'right' }}>₹{tax.toFixed(2)}</td></tr>
          <tr><td><strong>Total Paid</strong></td><td style={{ textAlign: 'right' }}><strong>₹{amount.toFixed(2)}</strong></td></tr>
        </tbody>
      </table>
      <p className="muted-text" style={{ fontSize: '0.82rem', marginTop: '1rem' }}>
        Method: {payment.method} · Ref: {payment.gatewayRef || '—'}
      </p>
    </div>
  );
}
