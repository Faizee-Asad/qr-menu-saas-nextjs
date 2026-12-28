import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { getCurrentPlan } from '@/lib/plan-guard';
import { AnalyticsChart } from '@/components/AnalyticsChart';

export const dynamic = 'force-dynamic';

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return null;
  const rid = user.restaurantId;

  const plan = await getCurrentPlan(rid);
  const isAdvanced = plan.features.analytics === 'advanced';
  const allowedDays = isAdvanced ? [7, 14, 30, 90] : [7, 14, 30];
  const sp = await searchParams;
  const rawDays = Number(sp.days || 14);
  const days = allowedDays.includes(rawDays) ? rawDays : 14;

  const start = new Date();
  start.setDate(start.getDate() - (days - 1));
  start.setHours(0, 0, 0, 0);

  const logs = await prisma.scanLog.findMany({
    where: { restaurantId: rid, createdAt: { gte: start } },
    include: {
      table: { select: { label: true } },
      item: { select: { name: true } },
    },
  });

  const dayMap = new Map<string, { date: string; label: string; scans: number; orders: number }>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    dayMap.set(iso, { date: iso, label, scans: 0, orders: 0 });
  }

  let totalScans = 0;
  let itemViews = 0;
  let whatsappOrders = 0;
  let waiterCalls = 0;
  const tableCounts = new Map<string, number>();
  const itemCounts = new Map<string, number>();
  const deviceCounts = new Map<string, number>();

  for (const l of logs) {
    const iso = l.createdAt.toISOString().slice(0, 10);
    const row = dayMap.get(iso);
    if (l.event === 'scan') {
      totalScans++;
      if (row) row.scans++;
      const tLabel = l.table?.label || 'Main Menu (No Table)';
      tableCounts.set(tLabel, (tableCounts.get(tLabel) || 0) + 1);
      deviceCounts.set(l.device, (deviceCounts.get(l.device) || 0) + 1);
    } else if (l.event === 'item_view') {
      itemViews++;
      if (l.item?.name) itemCounts.set(l.item.name, (itemCounts.get(l.item.name) || 0) + 1);
    } else if (l.event === 'whatsapp_order') {
      whatsappOrders++;
      if (row) row.orders++;
    } else if (l.event === 'call_waiter') {
      waiterCalls++;
    }
  }

  const series = Array.from(dayMap.values());
  const topTables = Array.from(tableCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const topItems = Array.from(itemCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const deviceEntries = Array.from(deviceCounts.entries()).sort((a, b) => b[1] - a[1]);

  return (
    <div className="settings-form">
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Menu Analytics</h1>
          <p className="muted-text">Last {days} days of guest scans and engagement.</p>
        </div>
        <div className="range-pills">
          {allowedDays.map((d) => (
            <Link key={d} href={`/app/analytics?days=${d}`} className={`btn btn-sm ${d === days ? 'btn-primary' : 'btn-outline'}`}>
              {d}d
            </Link>
          ))}
          {isAdvanced && (
            <a href={`/api/analytics/export?days=${days}`} className="btn btn-outline btn-sm">Export CSV</a>
          )}
        </div>
      </div>

      <div className="dash-grid-stats">
        <div className="stat-card"><span className="stat-label">Total Scans</span><strong className="stat-value">{totalScans}</strong></div>
        <div className="stat-card"><span className="stat-label">Item Views</span><strong className="stat-value">{itemViews}</strong></div>
        <div className="stat-card"><span className="stat-label">WhatsApp Orders</span><strong className="stat-value">{whatsappOrders}</strong></div>
        <div className="stat-card"><span className="stat-label">Waiter Calls</span><strong className="stat-value">{waiterCalls}</strong></div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Daily Activity Trend</h2>
        <AnalyticsChart data={series} />
      </div>

      <div className="dash-two-col">
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Top Dishes</h2>
          {topItems.length === 0 ? <p className="muted-text">No item views recorded yet.</p> : (
            <div className="analytics-list">
              {topItems.map(([name, cnt]) => (
                <div key={name} className="analytics-bar-row">
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{name}</span><strong>{cnt}</strong></div>
                  <div className="progress-track"><div className="progress-fill" style={{ width: `${Math.min(100, (cnt / (topItems[0][1] || 1)) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Scans by Table</h2>
          {topTables.length === 0 ? <p className="muted-text">No table scans recorded yet.</p> : (
            <div className="analytics-list">
              {topTables.map(([label, cnt]) => (
                <div key={label} className="analytics-bar-row">
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{label}</span><strong>{cnt}</strong></div>
                  <div className="progress-track"><div className="progress-fill progress-accent" style={{ width: `${Math.min(100, (cnt / (topTables[0][1] || 1)) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Device Breakdown</h2>
        {deviceEntries.length === 0 ? <p className="muted-text">No device data yet.</p> : (
          <div className="analytics-list">
            {deviceEntries.map(([dev, cnt]) => (
              <div key={dev} className="analytics-bar-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', textTransform: 'capitalize' }}><span>{dev}</span><strong>{cnt} ({Math.round((cnt / (totalScans || 1)) * 100)}%)</strong></div>
                <div className="progress-track"><div className="progress-fill" style={{ width: `${Math.min(100, (cnt / (totalScans || 1)) * 100)}%` }} /></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
