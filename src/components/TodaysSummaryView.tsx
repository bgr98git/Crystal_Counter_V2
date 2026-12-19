import { useMemo } from 'react';
import { FileDown } from 'lucide-react';
import type { Bill, StoreProfile } from '../types/models';
import { getTodayDateKey, roundMoney } from '../lib/validation';
import { calculateBillGst, formatINRFull } from '../lib/gst';
import { downloadBillReceiptPDF } from '../lib/pdfReceipt';
import { announce } from '../lib/announcer';

interface TodaysSummaryViewProps {
  store: StoreProfile;
  bills: Bill[];
}

export function TodaysSummaryView({ store, bills }: TodaysSummaryViewProps) {
  const todayKey = getTodayDateKey();

  const summary = useMemo(() => {
    const todaysBills = bills.filter((b) => b.dateKey === todayKey);
    const sales = roundMoney(todaysBills.reduce((s, b) => s + b.total, 0));
    const cash = roundMoney(
      todaysBills.filter((b) => b.paymentMethod === 'cash').reduce((s, b) => s + b.total, 0),
    );
    const upi = roundMoney(
      todaysBills.filter((b) => b.paymentMethod === 'upi').reduce((s, b) => s + b.total, 0),
    );
    const udhar = roundMoney(
      todaysBills.filter((b) => b.paymentMethod === 'udhar').reduce((s, b) => s + b.total, 0),
    );
    const gstBreakdown = todaysBills.map((b) => calculateBillGst(b.items));
    const gstCollected = roundMoney(gstBreakdown.reduce((s, g) => s + g.totalTax, 0));
    const cgst = roundMoney(gstBreakdown.reduce((s, g) => s + g.cgstTotal, 0));
    const sgst = roundMoney(gstBreakdown.reduce((s, g) => s + g.sgstTotal, 0));

    const itemMap = new Map<string, { name: string; qty: number; unit: string; revenue: number }>();
    for (const bill of todaysBills) {
      for (const item of bill.items) {
        const cur = itemMap.get(item.name) ?? {
          name: item.name,
          qty: 0,
          unit: item.unit,
          revenue: 0,
        };
        cur.qty = roundMoney(cur.qty + item.qty);
        cur.revenue = roundMoney(cur.revenue + item.amount);
        itemMap.set(item.name, cur);
      }
    }

    const topItems = Array.from(itemMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    return {
      todaysBills,
      sales,
      cash,
      upi,
      udhar,
      gstCollected,
      cgst,
      sgst,
      topItems,
    };
  }, [bills, todayKey]);

  const maxMode = Math.max(summary.cash, summary.upi, summary.udhar, 1);

  return (
    <div className="space-y-6 page-enter text-[#241710]">
      {/* KPI Cards */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="paper-card rounded-2xl p-5 hover:-translate-y-0.5 transition-transform">
          <p className="text-xs font-medium text-[#665142]">Today&apos;s Total Sales</p>
          <p className="font-mono text-2xl font-bold text-[#2b180d] tabular mt-1">
            {formatINRFull(summary.sales)}
          </p>
          <p className="text-xs text-[#665142] mt-1">{summary.todaysBills.length} bills generated</p>
        </div>

        <div className="paper-card rounded-2xl p-5 hover:-translate-y-0.5 transition-transform">
          <p className="text-xs font-medium text-[#665142]">Cash + UPI Collected</p>
          <p className="font-mono text-2xl font-bold text-[#166534] tabular mt-1">
            {formatINRFull(summary.cash + summary.upi)}
          </p>
          <p className="text-xs text-[#665142] mt-1">
            Cash {formatINRFull(summary.cash)} · UPI {formatINRFull(summary.upi)}
          </p>
        </div>

        <div className="paper-card rounded-2xl p-5 hover:-translate-y-0.5 transition-transform">
          <p className="text-xs font-medium text-[#665142]">Udhar Issued Today</p>
          <p className="font-mono text-2xl font-bold text-[#6e1c24] tabular mt-1">
            {formatINRFull(summary.udhar)}
          </p>
          <p className="text-xs text-[#665142] mt-1">Added to Bahi Khata</p>
        </div>

        <div className="paper-card rounded-2xl p-5 hover:-translate-y-0.5 transition-transform">
          <p className="text-xs font-medium text-[#665142]">GST Collected Today</p>
          <p className="font-mono text-2xl font-bold text-[#9a6b1f] tabular mt-1">
            {formatINRFull(summary.gstCollected)}
          </p>
          <p className="text-[11px] text-[#665142] mt-1">
            CGST 2.5% {formatINRFull(summary.cgst)} · SGST 2.5% {formatINRFull(summary.sgst)}
          </p>
        </div>
      </section>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Payment Method Split */}
        <section className="lg:col-span-5 paper-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#2b180d]">
            Today&apos;s Payment Split
          </h2>
          <div className="space-y-4 pt-1">
            {[
              { label: 'Cash', value: summary.cash, bar: 'bg-[#166534]' },
              { label: 'UPI', value: summary.upi, bar: 'bg-[#c9973e]' },
              { label: 'Udhar', value: summary.udhar, bar: 'bg-[#6e1c24]' },
            ].map((row) => (
              <div key={row.label}>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="font-medium text-[#665142]">{row.label}</span>
                  <span className="font-mono font-semibold tabular">
                    {formatINRFull(row.value)}
                  </span>
                </div>
                <div className="h-3 rounded-full bg-[#e8dfd0] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${row.bar}`}
                    style={{ width: `${summary.sales > 0 ? Math.round((row.value / maxMode) * 100) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Top-Selling Items Today */}
        <section className="lg:col-span-7 paper-card rounded-2xl p-6">
          <h2 className="font-display text-xl font-bold text-[#2b180d] mb-4">
            Top-Selling Items Today
          </h2>
          {summary.topItems.length === 0 ? (
            <p className="text-sm text-[#665142] py-6">
              No sales recorded today yet. Generate a bill on the Counter tab to see live totals.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold text-[#6e1c24] border-b paper-rule">
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 px-3 text-right">Qty Sold</th>
                    <th className="py-2 pl-3 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e8dfd0]">
                  {summary.topItems.map((it) => (
                    <tr key={it.name}>
                      <td className="py-2.5 pr-3 font-medium">{it.name}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular text-xs text-[#665142]">
                        {it.qty} {it.unit}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular font-semibold">
                        {formatINRFull(it.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Today's Bills Table */}
      <section className="paper-slip rounded-2xl p-6">
        <h2 className="font-display text-xl font-bold text-[#2b180d] mb-4">
          Today&apos;s Bills ({summary.todaysBills.length})
        </h2>
        {summary.todaysBills.length === 0 ? (
          <p className="text-sm text-[#665142] py-4">No bills created today yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-[#6e1c24] border-b paper-rule">
                  <th className="py-2 pr-3">Bill No</th>
                  <th className="py-2 px-3">Customer</th>
                  <th className="py-2 px-3">Mode</th>
                  <th className="py-2 px-3 text-right">GST</th>
                  <th className="py-2 px-3 text-right">Grand Total</th>
                  <th className="py-2 pl-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e8dfd0]">
                {summary.todaysBills.map((bill) => (
                  <tr key={bill.id}>
                    <td className="py-2.5 pr-3 font-mono text-xs">{bill.billNumber}</td>
                    <td className="py-2.5 px-3 font-medium">{bill.customerName}</td>
                    <td className="py-2.5 px-3 text-xs uppercase text-[#665142]">
                      {bill.paymentMethod}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular text-xs text-[#665142]">
                      {formatINRFull(calculateBillGst(bill.items).totalTax)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular font-bold">
                      {formatINRFull(bill.total)}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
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
    </div>
  );
}
