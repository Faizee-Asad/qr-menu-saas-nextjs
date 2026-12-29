import { NextRequest, NextResponse } from 'next/server';
import { requireOwnerSession } from '@/lib/auth';
import { getSalesReport, type SalesPeriod } from '@/lib/sales';

function cell(v: unknown): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

export async function GET(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const rawPeriod = req.nextUrl.searchParams.get('period') || 'monthly';
  const period: SalesPeriod = ['daily', 'weekly', 'monthly', 'yearly'].includes(rawPeriod)
    ? (rawPeriod as SalesPeriod)
    : 'monthly';

  const report = await getSalesReport(user.restaurantId, period);

  const lines: string[] = [
    `Sales Report (${period.toUpperCase()})`,
    `Total Revenue,${report.kpis.revenue.toFixed(2)}`,
    `Paid Bills,${report.kpis.paidBills}`,
    `Unpaid Bills,${report.kpis.unpaidBills}`,
    `Unpaid Value,${report.kpis.unpaidValue.toFixed(2)}`,
    `Average Order Value,${report.kpis.aov.toFixed(2)}`,
    `GST Collected,${report.kpis.gstCollected.toFixed(2)}`,
    `Discounts Given,${report.kpis.discountsGiven.toFixed(2)}`,
    `Returned Items Value,${report.kpis.returnedValue.toFixed(2)}`,
    '',
    'Period Trend',
    'period,revenue,bills,gst,discounts',
    ...report.series.map((s) => [cell(s.label), s.revenue.toFixed(2), s.bills, s.tax.toFixed(2), s.discount.toFixed(2)].join(',')),
    '',
    'Payment Method Breakdown',
    'method,revenue,bills',
    ...report.paymentSplit.map((p) => [cell(p.name), p.value.toFixed(2), p.count].join(',')),
    '',
    'Order Mode Breakdown',
    'mode,revenue,bills',
    ...report.modeSplit.map((m) => [cell(m.name), m.revenue.toFixed(2), m.count].join(',')),
    '',
    'Top Selling Items',
    'item,qty_sold,revenue,returned_qty',
    ...report.topItems.map((it) => [cell(it.name), it.qty, it.revenue.toFixed(2), it.returnedQty].join(',')),
  ];

  return new NextResponse('\uFEFF' + lines.join('\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="sales-report-${period}.csv"`,
    },
  });
}
