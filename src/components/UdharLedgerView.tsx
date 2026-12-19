import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BookOpen, FileDown, Plus, Search, Trash2, X } from 'lucide-react';
import type {
  Customer,
  LedgerEntry,
  SettlementMethod,
  StoreProfile,
} from '../types/models';
import { formatDateShort } from '../lib/validation';
import { formatINRFull } from '../lib/gst';
import { downloadCustomerStatementPDF } from '../lib/pdfReceipt';
import { listCustomerLedger } from '../lib/firestoreService';

interface UdharLedgerViewProps {
  uid: string;
  store: StoreProfile;
  customers: Customer[];
  initialCustomerId: string | null;
  onAddCustomer: (input: { name: string; phone: string; gstin?: string }) => Promise<Customer>;
  onDeleteCustomer: (customerId: string) => Promise<void>;
  onRecordPayment: (params: {
    customer: Customer;
    amount: number;
    paymentMethod: SettlementMethod;
    note: string;
  }) => Promise<void>;
}

export function UdharLedgerView({
  uid,
  store,
  customers,
  initialCustomerId,
  onAddCustomer,
  onDeleteCustomer,
  onRecordPayment,
}: UdharLedgerViewProps) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'settled'>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialCustomerId);

  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newGstin, setNewGstin] = useState('');
  const [addingCustomer, setAddingCustomer] = useState(false);

  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<SettlementMethod>('cash');
  const [payNote, setPayNote] = useState('');
  const [savingPay, setSavingPay] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialCustomerId) setSelectedId(initialCustomerId);
  }, [initialCustomerId]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedId) ?? customers[0] ?? null,
    [customers, selectedId],
  );

  useEffect(() => {
    let active = true;
    const loadLedger = async () => {
      if (!selectedCustomer) {
        setLedgerEntries([]);
        return;
      }
      setLoadingLedger(true);
      try {
        const rows = await listCustomerLedger(uid, selectedCustomer.id);
        if (active) setLedgerEntries(rows);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load ledger.');
      } finally {
        if (active) setLoadingLedger(false);
      }
    };
    void loadLedger();
    return () => {
      active = false;
    };
  }, [uid, selectedCustomer]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (filter === 'pending' && c.udharBalance <= 0) return false;
        if (filter === 'settled' && c.udharBalance > 0) return false;
        if (!q) return true;
        return c.normalizedName.includes(q) || c.phone.toLowerCase().includes(q);
      })
      .sort((a, b) => b.udharBalance - a.udharBalance);
  }, [customers, filter, search]);

  const totalPending = useMemo(
    () => customers.reduce((sum, c) => sum + c.udharBalance, 0),
    [customers],
  );

  const handleAddCustomer = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setAddingCustomer(true);
    setError(null);
    try {
      const created = await onAddCustomer({
        name: newName.trim(),
        phone: newPhone.trim(),
        gstin: newGstin.trim().toUpperCase(),
      });
      setSelectedId(created.id);
      setNewName('');
      setNewPhone('');
      setNewGstin('');
      setShowAddForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add customer.');
    } finally {
      setAddingCustomer(false);
    }
  };

  const handleSettlePayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    const amount = Number(payAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a payment amount greater than 0.');
      return;
    }
    setSavingPay(true);
    setError(null);
    setFeedback(null);
    try {
      await onRecordPayment({
        customer: selectedCustomer,
        amount,
        paymentMethod: payMode,
        note: payNote.trim(),
      });
      setFeedback(`Recorded ${formatINRFull(amount)} (${payMode.toUpperCase()}) payment.`);
      setPayAmount('');
      setPayNote('');
      const refreshed = await listCustomerLedger(uid, selectedCustomer.id);
      setLedgerEntries(refreshed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment.');
    } finally {
      setSavingPay(false);
    }
  };

  return (
    <div className="bahi-khata-cover rounded-3xl p-4 sm:p-6 page-enter">
      {/* Bahi Khata Spine Heading */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-[#e6ba62]/35 text-[#f6e7c5]">
        <div className="flex items-center gap-3">
          <BookOpen className="w-7 h-7 text-[#e6ba62]" />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#e6ba62] tracking-tight">
              Digital Bahi Khata
            </h1>
            <p className="text-xs text-[#e5d5b6]">
              {store.storeName} · Customer Udhar Book &amp; Payment History
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-[#e5d5b6]">Total Outstanding Udhar</p>
          <p className="font-mono text-2xl font-bold text-[#e6ba62] tabular">
            {formatINRFull(totalPending)}
          </p>
        </div>
      </div>

      {/* Open Two-Page Ledger Spread */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch relative">
        {/* Left Page: Customer Directory */}
        <section className="lg:col-span-4 paper-slip rounded-2xl p-5 flex flex-col text-[#241710]">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-xl font-bold text-[#6e1c24]">Customers</h2>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#6e1c24] text-[#f6e7c5] text-xs font-semibold hover:bg-[#4f1218] whitespace-nowrap"
            >
              {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {showAddForm ? 'Close' : 'Add'}
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={(e) => void handleAddCustomer(e)}
              className="p-3.5 mb-3 rounded-xl bg-[#f2e8d4] border paper-rule space-y-2"
            >
              <input
                type="text"
                required
                maxLength={80}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Customer name *"
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm"
              />
              <input
                type="tel"
                maxLength={20}
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Phone (optional)"
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm font-mono"
              />
              <input
                type="text"
                maxLength={20}
                value={newGstin}
                onChange={(e) => setNewGstin(e.target.value.toUpperCase())}
                placeholder="GSTIN (optional)"
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm font-mono uppercase"
              />
              <button
                type="submit"
                disabled={addingCustomer}
                className="w-full py-2 rounded-lg bg-[#166534] text-white text-xs font-semibold hover:bg-[#14532d] disabled:opacity-60"
              >
                {addingCustomer ? 'Saving...' : 'Save Customer'}
              </button>
            </form>
          )}

          {/* Filter tabs */}
          <div className="flex items-center gap-1 p-1 bg-[#f2e8d4] rounded-xl mb-3">
            {(['all', 'pending', 'settled'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors capitalize ${
                  filter === tab
                    ? 'bg-[#6e1c24] text-[#f6e7c5] shadow-sm'
                    : 'text-[#665142] hover:text-[#241710]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative mb-3">
            <Search className="w-4 h-4 text-[#8c7b6d] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border paper-rule text-sm"
            />
          </div>

          <ul className="max-h-[460px] overflow-y-auto divide-y divide-[#e6d9c2] pr-1">
            {filteredCustomers.map((c) => {
              const active = selectedCustomer?.id === c.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(c.id);
                      setFeedback(null);
                      setError(null);
                    }}
                    className={`w-full py-3 px-2.5 rounded-xl flex items-center justify-between gap-2 text-left transition-colors ${
                      active ? 'bg-[#f6e7c5]' : 'hover:bg-[#f2e8d4]/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#241710] truncate">{c.name}</p>
                      <p className="text-[11px] text-[#665142] truncate">
                        {c.phone || 'No phone'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-xs font-bold tabular ${
                          c.udharBalance > 0 ? 'text-[#6e1c24]' : 'text-[#166534]'
                        }`}
                      >
                        {formatINRFull(c.udharBalance)}
                      </p>
                      <span
                        className={`inline-block mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          c.udharBalance > 0
                            ? 'bg-[#fee2e2] text-[#7f1d1d]'
                            : 'bg-[#dcfce7] text-[#14532d]'
                        }`}
                      >
                        {c.udharBalance > 0 ? 'Pending' : 'Settled'}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
            {filteredCustomers.length === 0 && (
              <li className="py-8 text-center text-xs text-[#665142]">No matching customers.</li>
            )}
          </ul>
        </section>

        {/* Decorative gold stitched thread between pages on desktop */}
        <div
          className="hidden lg:block bahi-khata-thread w-1 rounded-full absolute left-[33.333%] top-4 bottom-4 -translate-x-1/2 pointer-events-none"
          aria-hidden="true"
        />

        {/* Right Page: Account Statement & Settlement */}
        <section className="lg:col-span-8 paper-slip rounded-2xl overflow-hidden flex flex-col text-[#241710]">
          {!selectedCustomer ? (
            <div className="p-12 text-center text-sm text-[#665142]">
              Select or add a customer to open their Bahi Khata page.
            </div>
          ) : (
            <>
              <div className="px-6 py-4 bg-[#f6e7c5]/80 border-b-2 border-[#c9973e]/50 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#2b180d]">
                    {selectedCustomer.name}
                  </h2>
                  <p className="text-xs text-[#665142]">
                    {selectedCustomer.phone ? `Ph: ${selectedCustomer.phone} · ` : ''}
                    {selectedCustomer.gstin ? `GSTIN: ${selectedCustomer.gstin} · ` : ''}
                    Total Purchases: {formatINRFull(selectedCustomer.totalPurchases)} · Paid:{' '}
                    {formatINRFull(selectedCustomer.totalPaid)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      downloadCustomerStatementPDF(selectedCustomer, ledgerEntries, store)
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2b180d] text-[#e6ba62] text-xs font-semibold hover:bg-[#442715] whitespace-nowrap"
                  >
                    <FileDown className="w-4 h-4" />
                    PDF Statement
                  </button>
                  {selectedCustomer.udharBalance === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        void onDeleteCustomer(selectedCustomer.id);
                        setSelectedId(null);
                      }}
                      className="p-2 rounded-lg text-[#665142] hover:bg-[#fee2e2] hover:text-[#991b1b]"
                      title="Delete settled customer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="p-6 space-y-5">
                {/* Record Payment Box */}
                <form
                  onSubmit={(e) => void handleSettlePayment(e)}
                  className="p-4 rounded-xl bg-white/85 border paper-rule space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#241710]">
                      Receive Udhar Payment
                    </span>
                    <span className="font-mono text-sm font-bold text-[#6e1c24] tabular">
                      Due: {formatINRFull(selectedCustomer.udharBalance)}
                    </span>
                  </div>

                  {error && (
                    <p className="text-xs text-[#991b1b] bg-[#fee2e2] p-2.5 rounded-lg">{error}</p>
                  )}
                  {feedback && (
                    <p className="text-xs text-[#14532d] bg-[#dcfce7] p-2.5 rounded-lg">
                      {feedback}
                    </p>
                  )}

                  <div className="grid sm:grid-cols-12 gap-2.5">
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      placeholder="Amount (₹)"
                      className="sm:col-span-3 px-3 py-2 rounded-lg bg-white border paper-rule text-sm font-mono tabular"
                    />
                    <select
                      value={payMode}
                      onChange={(e) => setPayMode(e.target.value as SettlementMethod)}
                      className="sm:col-span-2 px-3 py-2 rounded-lg bg-white border paper-rule text-sm"
                    >
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                    </select>
                    <input
                      type="text"
                      maxLength={200}
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                      placeholder="Note (optional)"
                      className="sm:col-span-4 px-3 py-2 rounded-lg bg-white border paper-rule text-sm"
                    />
                    <button
                      type="submit"
                      disabled={savingPay || !payAmount}
                      className="sm:col-span-3 px-4 py-2 rounded-lg bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532d] disabled:opacity-50 whitespace-nowrap"
                    >
                      {savingPay ? 'Saving...' : 'Save Payment'}
                    </button>
                  </div>
                </form>

                {/* Ledger History */}
                <div>
                  <h3 className="font-display text-lg font-bold text-[#6e1c24] mb-2.5">
                    Ledger &amp; Payment History
                  </h3>
                  {loadingLedger ? (
                    <p className="text-xs text-[#665142] py-6">Loading ledger...</p>
                  ) : ledgerEntries.length === 0 ? (
                    <p className="text-xs text-[#665142] py-6">
                      No transactions recorded yet for {selectedCustomer.name}.
                    </p>
                  ) : (
                    <div className="overflow-x-auto border-y paper-rule">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-[11px] font-semibold text-[#6e1c24] bg-[#f6e7c5]/60 border-b paper-rule">
                            <th className="py-2 pl-2 pr-3">Date</th>
                            <th className="py-2 px-2">Details</th>
                            <th className="py-2 px-2">Mode</th>
                            <th className="py-2 px-2 text-right">Debit (+)</th>
                            <th className="py-2 px-2 text-right">Credit (−)</th>
                            <th className="py-2 pr-2 pl-2 text-right">Balance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#e6d9c2]">
                          {ledgerEntries.map((entry) => (
                            <tr key={entry.id} className="hover:bg-[#f6e7c5]/30">
                              <td className="py-2.5 pl-2 pr-3 text-xs text-[#665142] whitespace-nowrap">
                                {formatDateShort(entry.dateKey)}
                              </td>
                              <td className="py-2.5 px-2 text-xs text-[#241710]">
                                {entry.description}
                              </td>
                              <td className="py-2.5 px-2 text-[11px] text-[#665142] uppercase">
                                {entry.paymentMethod}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono tabular text-xs text-[#6e1c24]">
                                {entry.debit > 0 ? formatINRFull(entry.debit) : '—'}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono tabular text-xs text-[#166534]">
                                {entry.credit > 0 ? formatINRFull(entry.credit) : '—'}
                              </td>
                              <td className="py-2.5 pr-2 pl-2 text-right font-mono tabular text-xs font-bold">
                                {formatINRFull(entry.balanceAfter)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
