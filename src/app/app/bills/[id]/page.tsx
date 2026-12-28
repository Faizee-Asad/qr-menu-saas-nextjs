import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { BillReceiptClient } from '@/components/BillReceiptClient';

export const dynamic = 'force-dynamic';

export default async function OwnerBillDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) notFound();
  const id = Number((await params).id);

  const bill = await prisma.bill.findFirst({
    where: { id, restaurantId: user.restaurantId },
    include: {
      items: true,
      restaurant: {
        select: { name: true, address: true, phone: true, logo: true, gstNumber: true, upiId: true, currencySymbol: true },
      },
    },
  });
  if (!bill) notFound();

  return (
    <BillReceiptClient
      isAdminView={true}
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
  );
}
