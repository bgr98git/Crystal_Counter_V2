import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FileDown } from 'lucide-react';
import type { Bill, Customer, Payment, StoreProfile } from '../types/models';
import { formatDateShort, getTodayDateKey, roundMoney } from '../lib/validation';
import { calculateBillGst, formatINRFull } from '../lib/gst';
import { downloadBillReceiptPDF } from '../lib/pdfReceipt';
import { announce } from '../lib/announcer';

interface DashboardViewProps {
  store: StoreProfile;
  bills: Bill[];
  payments: Payment[];
  customers: Customer[];
  onOpenLedgerForCustomer: (customerId: string) => void;
}

type RangeKey = 'today' | '7d' | '30d';

const PIE_COLORS = ['#166534', '#c9973e', '#6e1c24'];

function getDaysBackKey(daysBack: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysBack);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function DashboardView({
  store,
  bills,
  payments,
  customers,
  onOpenLedgerForCustomer,
}: DashboardViewProps) {
  const [range, setRange] = useState<RangeKey>('7d');

  const todayKey = getTodayDateKey();
  const cutoffKey = range === 'today' ? todayKey : getDaysBackKey(range === '7d' ? 6 : 29);

  const metrics = useMemo(() => {
    const filteredBills = bills.filter((b) => b.dateKey >= cutoffKey);
    const filteredPayments = payments.filter((p) => p.dateKey >= cutoffKey);

    const sales = roundMoney(filteredBills.reduce((s, b) => s + b.total, 0));
    const gstCollected = roundMoney(
      filteredBills.reduce((s, b) => s + calculateBillGst(b.items).totalTax, 0),
    );
    const cashSales = roundMoney(
      filteredBills.filter((b) => b.paymentMethod === 'cash').reduce((s, b) => s + b.total, 0),
    );
    const upiSales = roundMoney(
      filteredBills.filter((b) => b.paymentMethod === 'upi').reduce((s, b) => s + b.total, 0),
    );
    const udharSales = roundMoney(
      filteredBills.filter((b) => b.paymentMethod === 'udhar').reduce((s, b) => s + b.total, 0),
    );
    const collections = roundMoney(filteredPayments.reduce((s, p) => s + p.amount, 0));
    const totalUdhar = roundMoney(customers.reduce((s, c) => s + c.udharBalance, 0));

    // Daily sales trend array
    const dayCount = range === 'today' ? 1 : range === '7d' ? 7 : 30;
    const trendMap = new Map<string, number>();
    for (let i = dayCount - 1; i >= 0; i--) {
      trendMap.set(getDaysBackKey(i), 0);
    }
    for (const b of filteredBills) {
      if (trendMap.has(b.dateKey)) {
        trendMap.set(b.dateKey, roundMoney((trendMap.get(b.dateKey) ?? 0) + b.total));
      }
    }
    const salesTrend = Array.from(trendMap.entries()).map(([key, total]) => ({
      label: key.slice(5),
      total,
    }));

    // Payment donut
    const paymentDonut = [
      { name: 'Cash', value: cashSales },
      { name: 'UPI', value: upiSales },
      { name: 'Udhar', value: udharSales },
    ].filter((d) => d.value > 0);

    // Top products bar chart
    const prodMap = new Map<string, number>();
    for (const b of filteredBills) {
      for (const it of b.items) {
        prodMap.set(it.name, roundMoney((prodMap.get(it.name) ?? 0) + it.amount));
      }
    }
    const topProducts = Array.from(prodMap.entries())
      .map(([name, revenue]) => ({
        name: name.length > 14 ? `${name.slice(0, 14)}…` : name,
        revenue,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);

    // Pending Udhar by customer
    const pendingUdharData = [...customers]
      .filter((c) => c.udharBalance > 0)
      .sort((a, b) => b.udharBalance - a.udharBalance)
      .slice(0, 6)
      .map((c) => ({
        id: c.id,
        name: c.name.length > 14 ? `${c.name.slice(0, 14)}…` : c.name,
        balance: c.udharBalance,
      }));

    return {
      filteredBills,
      sales,
      gstCollected,
      collections,
      totalUdhar,
      salesTrend,
      paymentDonut,
      topProducts,
      pendingUdharData,
    };
  }, [bills, payments, customers, cutoffKey, range]);

  return (
    <div className="space-y-6 page-enter text-[#241710]">
      {/* Date Range Filter Header */}
      <div className="paper-card rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#2b180d]">Business Reports</h1>
          <p className="text-xs text-[#665142]">
            {store.storeName} · Visual sales, GST &amp; Udhar analytics
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#f2e8d4] border paper-rule">
          {(
            [
              { id: 'today', label: 'Today' },
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                range === opt.id
                  ? 'bg-[#6e1c24] text-[#f6e7c5] shadow-sm'
                  : 'text-[#665142] hover:text-[#241710]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Animated KPI Cards */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="paper-card rounded-2xl p-5 hover:-translate-y-0.5 transition-transform">
          <p className="text-xs font-medium text-[#665142]">Total Sales</p>
          <p className="font-mono text-2xl font-bold text-[#2b180d] tabular mt-1">
            {formatINRFull(metrics.sales)}
          </p>
          <p className="text-xs text-[#665142] mt-1">{metrics.filteredBills.length} invoices</p>
        </div>

        <div className="paper-card rounded-2xl p-5 hover:-translate-y-0.5 transition-transform">
          <p className="text-xs font-medium text-[#665142]">GST Collected</p>
          <p className="font-mono text-2xl font-bold text-[#9a6b1f] tabular mt-1">
            {formatINRFull(metrics.gstCollected)}
          </p>
          <p className="text-xs text-[#665142] mt-1">CGST 2.5% + SGST 2.5% (5% incl.)</p>
        </div>

        <div className="paper-card rounded-2xl p-5 hover:-translate-y-0.5 transition-transform">
          <p className="text-xs font-medium text-[#665142]">Udhar Recovered</p>
          <p className="font-mono text-2xl font-bold text-[#166534] tabular mt-1">
            {formatINRFull(metrics.collections)}
          </p>
          <p className="text-xs text-[#665142] mt-1">Cash &amp; UPI settlements</p>
        </div>

        <div className="paper-card rounded-2xl p-5 hover:-translate-y-0.5 transition-transform">
          <p className="text-xs font-medium text-[#665142]">Pending Udhar</p>
          <p className="font-mono text-2xl font-bold text-[#6e1c24] tabular mt-1">
            {formatINRFull(metrics.totalUdhar)}
          </p>
          <p className="text-xs text-[#665142] mt-1">
            {metrics.pendingUdharData.length} accounts due
          </p>
        </div>
      </section>

      {/* Row 1 Charts: Sales Trend Area + Payment Donut */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 paper-card rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-[#2b180d] mb-4">Sales Trend</h2>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.salesTrend} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="goldTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#c9973e" stopOpacity={0.55} />
                    <stop offset="95%" stopColor="#c9973e" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4d7bf" />
                <XAxis dataKey="label" tick={{ fill: '#665142', fontSize: 11 }} />
                <YAxis tick={{ fill: '#665142', fontSize: 11 }} />
                <Tooltip
                  formatter={(value) => formatINRFull(Number(value ?? 0))}
                  contentStyle={{
                    backgroundColor: '#2b180d',
                    border: '1px solid #c9973e',
                    borderRadius: 10,
                    color: '#f6e7c5',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="#6e1c24"
                  strokeWidth={2.5}
                  fill="url(#goldTrendFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-4 paper-card rounded-2xl p-6 flex flex-col">
          <h2 className="font-display text-lg font-bold text-[#2b180d] mb-2">Payment Methods</h2>
          {metrics.paymentDonut.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-[#665142]">
              No sales in this range yet.
            </div>
          ) : (
            <div className="h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.paymentDonut}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {metrics.paymentDonut.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => formatINRFull(Number(value ?? 0))}
                    contentStyle={{
                      backgroundColor: '#2b180d',
                      border: '1px solid #c9973e',
                      borderRadius: 10,
                      color: '#f6e7c5',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="flex justify-center gap-4 text-xs text-[#665142] mt-1">
            {metrics.paymentDonut.map((d, idx) => (
              <span key={d.name} className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                />
                {d.name}
              </span>
            ))}
          </div>
        </section>
      </div>

      {/* Row 2 Charts: Top Products Bar + Pending Udhar Bar */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 paper-card rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-[#2b180d] mb-4">Top Products</h2>
          {metrics.topProducts.length === 0 ? (
            <p className="text-xs text-[#665142] py-16 text-center">No product sales yet.</p>
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.topProducts} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4d7bf" />
                  <XAxis dataKey="name" tick={{ fill: '#665142', fontSize: 10 }} />
                  <YAxis tick={{ fill: '#665142', fontSize: 11 }} />
                  <Tooltip
                    formatter={(value) => formatINRFull(Number(value ?? 0))}
                    contentStyle={{
                      backgroundColor: '#2b180d',
                      border: '1px solid #c9973e',
                      borderRadius: 10,
                      color: '#f6e7c5',
                    }}
                  />
                  <Bar dataKey="revenue" fill="#6e1c24" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="lg:col-span-6 paper-card rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-[#2b180d] mb-4">
            Pending Udhar by Customer
          </h2>
          {metrics.pendingUdharData.length === 0 ? (
            <p className="text-xs text-[#665142] py-16 text-center">No pending Udhar balances.</p>
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.pendingUdharData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4d7bf" />
                  <XAxis dataKey="name" tick={{ fill: '#665142', fontSize: 10 }} />
                  <YAxis tick={{ fill: '#665142', fontSize: 11 }} />
                  <Tooltip
                    formatter={(value) => formatINRFull(Number(value ?? 0))}
                    contentStyle={{
                      backgroundColor: '#2b180d',
                      border: '1px solid #c9973e',
                      borderRadius: 10,
                      color: '#f6e7c5',
                    }}
                  />
                  <Bar dataKey="balance" fill="#c9973e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Recent Bills & Payments */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 paper-slip rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-[#2b180d] mb-3">Recent Bills</h2>
          {bills.length === 0 ? (
            <p className="text-xs text-[#665142] py-6">No bills saved yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold text-[#6e1c24] border-b paper-rule">
                    <th className="py-2 pr-3">Bill</th>
                    <th className="py-2 px-2">Customer</th>
                    <th className="py-2 px-2">Mode</th>
                    <th className="py-2 px-2 text-right">Total</th>
                    <th className="py-2 pl-2 text-right">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e8dfd0]">
                  {bills.slice(0, 10).map((bill) => (
                    <tr key={bill.id}>
                      <td className="py-2.5 pr-3 font-mono text-xs whitespace-nowrap">
                        {bill.billNumber} · {formatDateShort(bill.dateKey)}
                      </td>
                      <td className="py-2.5 px-2 font-medium">{bill.customerName}</td>
                      <td className="py-2.5 px-2 text-xs uppercase text-[#665142]">
                        {bill.paymentMethod}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular font-semibold">
                        {formatINRFull(bill.total)}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              downloadBillReceiptPDF(bill, store);
                              announce('bill_downloaded');
                            } catch {
                              // do not announce on failure
                            }
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#6e1c24] hover:underline"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 paper-slip rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-[#2b180d] mb-3">Recent Payments</h2>
          {payments.length === 0 ? (
            <p className="text-xs text-[#665142] py-6">No payments recorded yet.</p>
          ) : (
            <ul className="divide-y divide-[#e8dfd0]">
              {payments.slice(0, 10).map((p) => (
                <li key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenLedgerForCustomer(p.customerId)}
                    className="min-w-0 text-left hover:text-[#6e1c24]"
                  >
                    <p className="text-sm font-medium truncate">{p.customerName}</p>
                    <p className="text-xs text-[#665142]">
                      {formatDateShort(p.dateKey)} · {p.paymentMethod.toUpperCase()}
                    </p>
                  </button>
                  <span className="font-mono text-sm font-semibold text-[#166534] tabular shrink-0">
                    +{formatINRFull(p.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
