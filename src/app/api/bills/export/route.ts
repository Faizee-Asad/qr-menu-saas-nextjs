import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

function cell(v: unknown): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

export async function GET() {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const bills = await prisma.bill.findMany({
    where: { restaurantId: user.restaurantId },
    orderBy: { id: 'desc' },
    take: 500,
  });

  const csv = [
    'bill_no,date,table,guest,mode,subtotal,discount,gst_percent,tax,round_off,total,status,payment_method',
    ...bills.map((b) =>
      [
        cell(b.billNo),
        b.createdAt.toISOString(),
        cell(b.tableLabel || ''),
        cell(b.guestName || ''),
        b.mode,
        Number(b.subtotal).toFixed(2),
        Number(b.discount).toFixed(2),
        Number(b.gstPercent).toFixed(2),
        Number(b.tax).toFixed(2),
        Number(b.roundOff).toFixed(2),
        Number(b.total).toFixed(2),
        b.status,
        b.paymentMethod || '',
      ].join(',')
    ),
  ].join('\n');

  return new NextResponse('\uFEFF' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="bills-report.csv"',
    },
  });
}
