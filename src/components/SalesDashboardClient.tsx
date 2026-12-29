'use client';

import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  ComposedChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SalesPeriod, SalesReportData } from '@/lib/sales';

const PIE_COLORS = ['#C83E2B', '#E89A2C', '#1E7E45', '#5C4B44'];

const PERIOD_TABS: Array<{ id: SalesPeriod; label: string }> = [
  { id: 'daily', label: 'Daily (14d)' },
  { id: 'weekly', label: 'Weekly (12w)' },
  { id: 'monthly', label: 'Monthly (12m)' },
  { id: 'yearly', label: 'Yearly (5y)' },
];

export function SalesDashboardClient({ data }: { data: SalesReportData }) {
  const sym = data.currencySymbol || '₹';

  return (
    <div className="settings-form">
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.7rem' }}>Sales Dashboard &amp; Strategy</h1>
          <p className="muted-text">Daily, weekly, monthly &amp; yearly revenue trends with actionable growth insights.</p>
        </div>
        <div className="head-actions no-print">
          <a href={`/api/sales/export?period=${data.period}`} className="btn btn-primary btn-sm">⬇ Download CSV</a>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()}>🖨️ Print / PDF</button>
        </div>
      </div>

      {/* Period Switcher */}
      <div className="range-pills no-print">
        {PERIOD_TABS.map((t) => (
          <Link key={t.id} href={`/app/sales?period=${t.id}`} className={`btn btn-sm ${data.period === t.id ? 'btn-primary' : 'btn-outline'}`}>
            {t.label}
          </Link>
        ))}
      </div>

      {/* KPI Row */}
      <div className="dash-grid-stats">
        <div className="stat-card">
          <span className="stat-label">Total Revenue</span>
          <strong className="stat-value" style={{ color: 'var(--color-primary)' }}>
            {sym}{data.kpis.revenue.toLocaleString('en-IN')}
          </strong>
          {data.kpis.growthPct !== null && (
            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: data.kpis.growthPct >= 0 ? 'var(--color-basil)' : 'var(--color-primary)' }}>
              {data.kpis.growthPct >= 0 ? '▲' : '▼'} {Math.abs(data.kpis.growthPct)}% vs previous period
            </span>
          )}
        </div>
        <div className="stat-card">
          <span className="stat-label">Paid Bills</span>
          <strong className="stat-value">{data.kpis.paidBills}</strong>
          <span className="muted-text" style={{ fontSize: '0.76rem' }}>
            {data.kpis.unpaidBills} unpaid ({sym}{Math.round(data.kpis.unpaidValue).toLocaleString('en-IN')})
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Avg Order Value</span>
          <strong className="stat-value">{sym}{Math.round(data.kpis.aov).toLocaleString('en-IN')}</strong>
          <span className="muted-text" style={{ fontSize: '0.76rem' }}>
            Discounts: {sym}{Math.round(data.kpis.discountsGiven).toLocaleString('en-IN')}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">GST Collected</span>
          <strong className="stat-value">{sym}{Math.round(data.kpis.gstCollected).toLocaleString('en-IN')}</strong>
          <span className="muted-text" style={{ fontSize: '0.76rem' }}>
            Returns: {sym}{Math.round(data.kpis.returnedValue).toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {/* Main Revenue + Orders Chart */}
      <div className="card">
        <div className="card-head">
          <div>
            <h2>Revenue &amp; Bill Volume ({data.period.toUpperCase()})</h2>
            <p className="muted-text">Compare cash flow bars against number of completed bills.</p>
          </div>
        </div>
        <div style={{ width: '100%', height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data.series}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eae0d5" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis yAxisId="left" tick={{ fontSize: 12 }} />
              <YAxis yAxisId="right" orientation="right" allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Bar yAxisId="left" dataKey="revenue" name={`Revenue (${sym})`} fill="#C83E2B" radius={[6, 6, 0, 0]} />
              <Line yAxisId="right" type="monotone" dataKey="bills" name="Bills" stroke="#E89A2C" strokeWidth={3} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Payment Split + Order Mode Split */}
      <div className="dash-two-col">
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Payment Methods</h2>
          {data.paymentSplit.length === 0 ? (
            <p className="muted-text">No paid bills in this period yet.</p>
          ) : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.paymentSplit} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={82} label>
                    {data.paymentSplit.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Sales by Order Mode</h2>
          {data.modeSplit.length === 0 ? (
            <p className="muted-text">No order mode data yet.</p>
          ) : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.modeSplit}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eae0d5" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="revenue" name={`Revenue (${sym})`} fill="#E89A2C" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Peak Hours Chart */}
      <div className="card">
        <div className="card-head">
          <div>
            <h2>Peak Hours (10 AM – 11 PM)</h2>
            <p className="muted-text">Identify rush hours for staffing &amp; quiet hours for Happy Hour coupons.</p>
          </div>
        </div>
        <div style={{ width: '100%', height: 240 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.peakHours}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eae0d5" />
              <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="revenue" name={`Revenue (${sym})`} fill="#1E7E45" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Data-Driven Business Strategy Insights */}
      {data.insights.length > 0 && (
        <div className="card">
          <div className="card-head">
            <div>
              <h2>💡 Smart Growth Insights &amp; Sales Strategy</h2>
              <p className="muted-text">Auto-generated recommendations from your real restaurant sales data.</p>
            </div>
          </div>
          <div className="features-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 270px), 1fr))' }}>
            {data.insights.map((ins) => (
              <div
                key={ins.title}
                className="mini-card"
                style={{
                  background: ins.tone === 'good' ? 'var(--color-success-bg)' : ins.tone === 'warn' ? 'var(--color-error-bg)' : 'var(--color-accent-soft)',
                  borderColor: ins.tone === 'good' ? '#b7e4c7' : ins.tone === 'warn' ? '#f3c4bc' : '#f2d49b',
                }}
              >
                <strong style={{ display: 'block', marginBottom: 4 }}>{ins.title}</strong>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--color-text)' }}>{ins.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Selling Dishes Table */}
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Top Selling Items</h2>
        {data.topItems.length === 0 ? (
          <p className="muted-text">No item sales recorded in this period yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Dish</th>
                  <th>Qty Sold</th>
                  <th>Returned</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {data.topItems.map((it) => (
                  <tr key={it.name}>
                    <td><strong>{it.name}</strong></td>
                    <td>{it.qty}</td>
                    <td>{it.returnedQty > 0 ? <span className="status-pill status-new">{it.returnedQty}</span> : '—'}</td>
                    <td><strong style={{ color: 'var(--color-primary)' }}>{sym}{it.revenue.toLocaleString('en-IN')}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
