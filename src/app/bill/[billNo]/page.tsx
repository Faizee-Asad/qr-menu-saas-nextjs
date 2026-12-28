import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { BillReceiptClient } from '@/components/BillReceiptClient';

export const dynamic = 'force-dynamic';

export default async function PublicBillPage({ params }: { params: Promise<{ billNo: string }> }) {
  const { billNo } = await params;
  const bill = await prisma.bill.findUnique({
    where: { billNo: decodeURIComponent(billNo) },
    include: {
      items: true,
      restaurant: {
        select: { name: true, address: true, phone: true, logo: true, gstNumber: true, upiId: true, currencySymbol: true },
      },
    },
  });
  if (!bill) notFound();

  return (
    <div style={{ padding: '1.5rem 1rem', minHeight: '100vh', background: 'var(--color-bg)' }}>
      <BillReceiptClient
        isAdminView={false}
        bill={{
          ...bill,
          subtotal: Number(bill.subtotal),
          discount: Number(bill.discount),
          gstPercent: Number(bill.gstPercent),
          tax: Number(bill.tax),
          roundOff: Number(bill.roundOff),
          total: Number(bill.total),
          paidAt: bill.paidAt?.toISOString() ?? null,
          createdAt: bill.createdAt.toISOString(),
          items: bill.items.map((it) => ({ ...it, unitPrice: Number(it.unitPrice), lineTotal: Number(it.lineTotal) })),
        }}
      />
    </div>
  );
}
