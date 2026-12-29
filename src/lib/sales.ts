import { prisma } from './prisma';

export type SalesPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface SalesSeriesPoint {
  key: string;
  label: string;
  revenue: number;
  bills: number;
  tax: number;
  discount: number;
}

export interface SalesReportData {
  period: SalesPeriod;
  currencySymbol: string;
  kpis: {
    revenue: number;
    prevRevenue: number;
    growthPct: number | null;
    paidBills: number;
    unpaidBills: number;
    unpaidValue: number;
    aov: number;
    gstCollected: number;
    discountsGiven: number;
    returnedValue: number;
  };
  series: SalesSeriesPoint[];
  paymentSplit: Array<{ name: string; value: number; count: number }>;
  modeSplit: Array<{ name: string; revenue: number; count: number }>;
  peakHours: Array<{ hour: string; revenue: number; bills: number }>;
  topItems: Array<{ name: string; qty: number; revenue: number; returnedQty: number }>;
  slowItems: Array<{ name: string; price: number }>;
  insights: Array<{ title: string; detail: string; tone: 'good' | 'tip' | 'warn' }>;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function getWindowStart(period: SalesPeriod): Date {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (period === 'daily') start.setDate(start.getDate() - 13); // 14 days
  else if (period === 'weekly') start.setDate(start.getDate() - 7 * 11); // 12 weeks
  else if (period === 'monthly') start.setMonth(start.getMonth() - 11, 1); // 12 months
  else start.setFullYear(start.getFullYear() - 4, 0, 1); // 5 years
  return start;
}

function getBucketKey(date: Date, period: SalesPeriod): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  if (period === 'daily') return `${y}-${m}-${d}`;
  if (period === 'weekly') {
    const startOfWeek = new Date(date);
    const day = startOfWeek.getDay() || 7;
    startOfWeek.setDate(startOfWeek.getDate() - day + 1);
    return `${startOfWeek.getFullYear()}-${String(startOfWeek.getMonth() + 1).padStart(2, '0')}-${String(startOfWeek.getDate()).padStart(2, '0')}`;
  }
  if (period === 'monthly') return `${y}-${m}`;
  return `${y}`;
}

function buildEmptyBuckets(period: SalesPeriod): Map<string, SalesSeriesPoint> {
  const map = new Map<string, SalesSeriesPoint>();
  const now = new Date();

  if (period === 'daily') {
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(now);
      dt.setDate(dt.getDate() - i);
      const key = getBucketKey(dt, 'daily');
      const label = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      map.set(key, { key, label, revenue: 0, bills: 0, tax: 0, discount: 0 });
    }
  } else if (period === 'weekly') {
    for (let i = 11; i >= 0; i--) {
      const dt = new Date(now);
      dt.setDate(dt.getDate() - i * 7);
      const key = getBucketKey(dt, 'weekly');
      const label = `Wk ${new Date(key).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`;
      if (!map.has(key)) map.set(key, { key, label, revenue: 0, bills: 0, tax: 0, discount: 0 });
    }
  } else if (period === 'monthly') {
    for (let i = 11; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = getBucketKey(dt, 'monthly');
      const label = dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      map.set(key, { key, label, revenue: 0, bills: 0, tax: 0, discount: 0 });
    }
  } else {
    for (let i = 4; i >= 0; i--) {
      const y = now.getFullYear() - i;
      map.set(String(y), { key: String(y), label: String(y), revenue: 0, bills: 0, tax: 0, discount: 0 });
    }
  }
  return map;
}

export async function getSalesReport(restaurantId: number, period: SalesPeriod): Promise<SalesReportData> {
  const windowStart = getWindowStart(period);
  const windowDurationMs = Date.now() - windowStart.getTime();
  const prevWindowStart = new Date(windowStart.getTime() - windowDurationMs);

  const [restaurant, bills, prevBills, menuItems] = await Promise.all([
    prisma.restaurant.findUniqueOrThrow({ where: { id: restaurantId }, select: { currencySymbol: true } }),
    prisma.bill.findMany({
      where: { restaurantId, createdAt: { gte: windowStart } },
      include: { items: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.bill.findMany({
      where: { restaurantId, status: 'paid', createdAt: { gte: prevWindowStart, lt: windowStart } },
      select: { total: true },
    }),
    prisma.item.findMany({
      where: { restaurantId, isActive: true },
      select: { name: true, price: true },
    }),
  ]);

  const paidBills = bills.filter((b) => b.status === 'paid');
  const unpaidBills = bills.filter((b) => b.status === 'unpaid');
  const buckets = buildEmptyBuckets(period);

  let revenue = 0;
  let gstCollected = 0;
  let discountsGiven = 0;
  let returnedValue = 0;

  const payMap = new Map<string, { value: number; count: number }>();
  const modeMap = new Map<string, { revenue: number; count: number }>();
  const hourMap = new Map<number, { revenue: number; bills: number }>();
  const weekdayMap = new Map<number, number>();
  const itemMap = new Map<string, { qty: number; revenue: number; returnedQty: number }>();
  let couponBills = 0;
  let couponRevenue = 0;

  for (let h = 10; h <= 23; h++) {
    hourMap.set(h, { revenue: 0, bills: 0 });
  }

  for (const b of paidBills) {
    const total = Number(b.total);
    const tax = Number(b.tax);
    const discount = Number(b.discount);
    revenue += total;
    gstCollected += tax;
    discountsGiven += discount;
    if (b.couponCode) {
      couponBills++;
      couponRevenue += total;
    }

    const dt = b.paidAt ?? b.createdAt;
    const key = getBucketKey(dt, period);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.revenue = Math.round((bucket.revenue + total) * 100) / 100;
      bucket.bills += 1;
      bucket.tax = Math.round((bucket.tax + tax) * 100) / 100;
      bucket.discount = Math.round((bucket.discount + discount) * 100) / 100;
    }

    const pm = (b.paymentMethod || 'upi').toUpperCase();
    const pEntry = payMap.get(pm) ?? { value: 0, count: 0 };
    payMap.set(pm, { value: Math.round((pEntry.value + total) * 100) / 100, count: pEntry.count + 1 });

    const modeLabel = b.mode === 'dine_in' ? 'Dine-in' : b.mode === 'takeaway' ? 'Parcel / Takeaway' : 'Delivery';
    const mEntry = modeMap.get(modeLabel) ?? { revenue: 0, count: 0 };
    modeMap.set(modeLabel, { revenue: Math.round((mEntry.revenue + total) * 100) / 100, count: mEntry.count + 1 });

    const hr = dt.getHours();
    const hEntry = hourMap.get(hr) ?? { revenue: 0, bills: 0 };
    hourMap.set(hr, { revenue: Math.round((hEntry.revenue + total) * 100) / 100, bills: hEntry.bills + 1 });

    const wd = dt.getDay();
    weekdayMap.set(wd, (weekdayMap.get(wd) ?? 0) + total);

    for (const it of b.items) {
      const existing = itemMap.get(it.name) ?? { qty: 0, revenue: 0, returnedQty: 0 };
      existing.qty += it.qty;
      existing.revenue = Math.round((existing.revenue + Number(it.lineTotal)) * 100) / 100;
      existing.returnedQty += it.returnedQty;
      returnedValue += it.returnedQty * Number(it.unitPrice);
      itemMap.set(it.name, existing);
    }
  }

  const prevRevenue = prevBills.reduce((s, b) => s + Number(b.total), 0);
  const growthPct = prevRevenue > 0 ? Math.round(((revenue - prevRevenue) / prevRevenue) * 1000) / 10 : null;
  const unpaidValue = unpaidBills.reduce((s, b) => s + Number(b.total), 0);
  const aov = paidBills.length > 0 ? revenue / paidBills.length : 0;

  const topItems = Array.from(itemMap.entries())
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 12);

  const soldNames = new Set(Array.from(itemMap.keys()).map((n) => n.toLowerCase()));
  const slowItems = menuItems
    .filter((m) => !soldNames.has(m.name.toLowerCase()))
    .slice(0, 6)
    .map((m) => ({ name: m.name, price: Number(m.price) }));

  const peakHours = Array.from(hourMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([h, v]) => ({
      hour: h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`,
      ...v,
    }));

  // Build data-driven business strategy insights
  const sym = restaurant.currencySymbol || '₹';
  const insights: SalesReportData['insights'] = [];

  if (topItems[0]) {
    insights.push({
      tone: 'good',
      title: `Top Revenue Driver: ${topItems[0].name}`,
      detail: `Generated ${sym}${topItems[0].revenue.toLocaleString('en-IN')} (${topItems[0].qty} sold). Pin it in Chef's Picks & pair it with a drink combo to raise Average Order Value.`,
    });
  }

  const bestHourEntry = Array.from(hourMap.entries()).sort((a, b) => b[1].revenue - a[1].revenue)[0];
  const quietHourEntry = Array.from(hourMap.entries())
    .filter(([h]) => h >= 13 && h <= 18)
    .sort((a, b) => a[1].revenue - b[1].revenue)[0];
  if (bestHourEntry && bestHourEntry[1].revenue > 0) {
    const fmtHr = (h: number) => (h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`);
    insights.push({
      tone: 'tip',
      title: `Peak Rush Hour: ${fmtHr(bestHourEntry[0])}`,
      detail: `Most sales happen around ${fmtHr(bestHourEntry[0])} (${sym}${bestHourEntry[1].revenue.toLocaleString('en-IN')}). Ensure full kitchen staffing then${quietHourEntry ? `, and run a Happy Hour coupon around ${fmtHr(quietHourEntry[0])} to fill quiet seats.` : '.'}`,
    });
  }

  const bestDayEntry = Array.from(weekdayMap.entries()).sort((a, b) => b[1] - a[1])[0];
  if (bestDayEntry) {
    insights.push({
      tone: 'good',
      title: `Strongest Day: ${WEEKDAYS[bestDayEntry[0]]}`,
      detail: `${WEEKDAYS[bestDayEntry[0]]} brought in ${sym}${Math.round(bestDayEntry[1]).toLocaleString('en-IN')}. Push weekend specials & Instagram promos 24 hours earlier to maximize table turns.`,
    });
  }

  if (couponBills > 0) {
    insights.push({
      tone: 'tip',
      title: `Coupons Drove ${couponBills} Order${couponBills > 1 ? 's' : ''}`,
      detail: `${sym}${Math.round(discountsGiven).toLocaleString('en-IN')} in discounts unlocked ${sym}${Math.round(couponRevenue).toLocaleString('en-IN')} in sales. Consider raising min-order thresholds slightly to boost AOV.`,
    });
  }

  if (slowItems.length > 0) {
    insights.push({
      tone: 'warn',
      title: `${slowItems.length} Slow-Moving Menu Item(s)`,
      detail: `${slowItems.slice(0, 3).map((s) => s.name).join(', ')} had 0 sales in this period. Add crisp photos, feature them in a combo, or simplify your menu.`,
    });
  }

  const topReturned = Array.from(itemMap.entries())
    .filter(([, v]) => v.returnedQty > 0)
    .sort((a, b) => b[1].returnedQty - a[1].returnedQty)[0];
  if (topReturned) {
    insights.push({
      tone: 'warn',
      title: `Most Returned: ${topReturned[0]} (${topReturned[1].returnedQty}×)`,
      detail: `Returned value totals ${sym}${Math.round(returnedValue).toLocaleString('en-IN')}. Check if guests over-order sealed drinks or need portion guidance.`,
    });
  }

  return {
    period,
    currencySymbol: sym,
    kpis: {
      revenue: Math.round(revenue * 100) / 100,
      prevRevenue: Math.round(prevRevenue * 100) / 100,
      growthPct,
      paidBills: paidBills.length,
      unpaidBills: unpaidBills.length,
      unpaidValue: Math.round(unpaidValue * 100) / 100,
      aov: Math.round(aov * 100) / 100,
      gstCollected: Math.round(gstCollected * 100) / 100,
      discountsGiven: Math.round(discountsGiven * 100) / 100,
      returnedValue: Math.round(returnedValue * 100) / 100,
    },
    series: Array.from(buckets.values()),
    paymentSplit: Array.from(payMap.entries()).map(([name, v]) => ({ name, ...v })),
    modeSplit: Array.from(modeMap.entries()).map(([name, v]) => ({ name, ...v })),
    peakHours,
    topItems,
    slowItems,
    insights,
  };
}
