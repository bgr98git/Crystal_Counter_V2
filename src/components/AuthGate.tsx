import { useState, type FormEvent } from 'react';
import { BookOpen, LogIn, Store } from 'lucide-react';
import type { LanguageCode, UiLocale } from '../types/models';
import { UI_COPY } from '../lib/i18n';

const MASCOT_SRC = '/assets/aistudio/image_a98bb75d.png';

interface LoginViewProps {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
  locale: UiLocale;
  onChangeLocale: (loc: UiLocale) => void;
}

export function LoginView({
  onSignIn,
  loading,
  error,
  locale,
  onChangeLocale,
}: LoginViewProps) {
  const copy = UI_COPY[locale];

  return (
    <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-8">
      {/* Language pill switcher above clipboard */}
      <div className="mb-6 inline-flex items-center gap-1 p-1 rounded-full bg-[#1d1008]/90 border border-[#c9973e]/40 shadow-lg">
        {(
          [
            { id: 'en', label: 'EN' },
            { id: 'hi', label: 'हिन्दी' },
            { id: 'gu', label: 'ગુજરાતી' },
          ] as const
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChangeLocale(opt.id)}
            className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors ${
              locale === opt.id
                ? 'bg-[#e6ba62] text-[#241710]'
                : 'text-[#e5d5b6] hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Mascot + Clipboard Card side-by-side on desktop */}
      <div className="w-full max-w-4xl flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-10 page-enter">
        {/* Friendly Munim Ji Mascot */}
        <div className="flex flex-col items-center text-center shrink-0">
          <div className="relative w-56 sm:w-64 lg:w-72">
            <div
              className="absolute inset-0 rounded-full blur-2xl opacity-45"
              style={{
                background:
                  'radial-gradient(circle, rgba(230,186,98,0.55) 0%, rgba(110,28,36,0.22) 55%, transparent 75%)',
              }}
            />
            <img
              src={MASCOT_SRC}
              alt="Crystal Counter friendly shopkeeper mascot welcoming you"
              className="relative w-full h-auto rounded-3xl object-contain mix-blend-lighten drop-shadow-[0_20px_35px_rgba(0,0,0,0.65)]"
            />
          </div>
          <p className="font-hand text-2xl text-[#f6e7c5] mt-1 tracking-wide">
            Namaste! Welcome to your digital munim ji
          </p>
        </div>

        {/* Clipboard Login Card */}
        <div className="w-full max-w-md relative pt-5">
          {/* Metallic gold clipboard clip */}
          <div className="clipboard-clip absolute top-0 left-1/2 -translate-x-1/2 w-28 h-10 rounded-t-lg rounded-b-md z-20 flex items-center justify-center">
            <div className="w-12 h-2 rounded-full bg-[#4a3110]/60 shadow-inner" />
          </div>

          <div className="clipboard-frame rounded-2xl p-3.5 sm:p-4">
            <div className="paper-slip rounded-xl px-7 py-9 text-[#241710] text-center">
              <div className="inline-flex items-center justify-center gap-2 mb-1.5">
                <BookOpen className="w-6 h-6 text-[#6e1c24]" />
                <h1 className="font-display text-3xl font-bold text-[#6e1c24] tracking-tight">
                  {copy.loginTitle}
                </h1>
              </div>
              <p className="text-sm text-[#665142] mb-7">{copy.loginSubtitle}</p>

              <div className="space-y-2.5 text-left text-xs text-[#665142] py-4 border-y paper-rule mb-7">
                <p>
                  <strong className="text-[#241710]">• Multilingual Voice Billing:</strong> Gujarati,
                  Hindi &amp; English
                </p>
                <p>
                  <strong className="text-[#241710]">• India GST Ready:</strong> Fixed 5% GST
                  (CGST 2.5% + SGST 2.5%) &amp; PDF Invoice
                </p>
                <p>
                  <strong className="text-[#241710]">• Red Leather Bahi Khata:</strong> Live customer
                  Udhar ledger
                </p>
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-[#fee2e2] text-[#991b1b] text-xs text-left">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={() => void onSignIn()}
                className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#6e1c24] text-[#f6e7c5] font-semibold text-sm hover:bg-[#4f1218] disabled:opacity-60 transition-colors shadow-md"
              >
                <LogIn className="w-4 h-4 text-[#e6ba62]" />
                {loading ? 'Signing in...' : copy.continueGoogle}
              </button>

              <p className="text-[11px] text-[#665142] mt-5 leading-relaxed">
                28 Indian grocery items with Hindi &amp; Gujarati aliases can be seeded
                automatically for every new store.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface StoreSetupViewProps {
  defaultOwnerName: string;
  userEmail: string;
  onCreateStore: (
    data: {
      storeName: string;
      ownerName: string;
      phone: string;
      address: string;
      upiId: string;
      gstin: string;
      gstInclusive: boolean;
      defaultLanguage: LanguageCode;
    },
    seedSamples: boolean,
  ) => Promise<void>;
  onSignOut: () => void;
  saving: boolean;
  error: string | null;
}

export function StoreSetupView({
  defaultOwnerName,
  userEmail,
  onCreateStore,
  onSignOut,
  saving,
  error,
}: StoreSetupViewProps) {
  const [storeName, setStoreName] = useState('');
  const [ownerName, setOwnerName] = useState(defaultOwnerName);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [upiId, setUpiId] = useState('');
  const [gstin, setGstin] = useState('');
  const [defaultLanguage, setDefaultLanguage] = useState<LanguageCode>('mixed');
  const [seedSamples, setSeedSamples] = useState(true);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!storeName.trim() || !ownerName.trim()) return;
    void onCreateStore(
      {
        storeName: storeName.trim(),
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        upiId: upiId.trim(),
        gstin: gstin.trim().toUpperCase(),
        gstInclusive: true,
        defaultLanguage,
      },
      seedSamples,
    );
  };

  return (
    <div className="relative z-10 min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl relative pt-5 page-enter">
        <div className="clipboard-clip absolute top-0 left-1/2 -translate-x-1/2 w-28 h-10 rounded-t-lg rounded-b-md z-20 flex items-center justify-center">
          <div className="w-12 h-2 rounded-full bg-[#4a3110]/60 shadow-inner" />
        </div>

        <div className="clipboard-frame rounded-2xl p-3.5 sm:p-4">
          <div className="paper-slip rounded-xl p-6 sm:p-8 text-[#241710]">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <div className="flex items-center gap-1.5 text-[#6e1c24] text-xs font-semibold mb-1">
                  <Store className="w-4 h-4 text-[#c9973e]" />
                  New Store Setup
                </div>
                <h1 className="font-display text-3xl font-bold tracking-tight">Create Your Store</h1>
                <p className="text-xs text-[#665142] mt-1">Signed in as {userEmail}</p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="text-xs font-medium text-[#6e1c24] hover:underline whitespace-nowrap"
              >
                Logout
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-[#fee2e2] text-[#991b1b] text-xs">{error}</div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid sm:grid-cols-2 gap-3.5">
                <label className="block">
                  <span className="text-xs font-semibold text-[#665142] block mb-1">
                    Shop Name *
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="e.g. Patel Kirana Store"
                    className="w-full px-3 py-2.5 rounded-lg bg-white border paper-rule text-sm focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[#665142] block mb-1">
                    Owner Name *
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g. Rajesh Patel"
                    className="w-full px-3 py-2.5 rounded-lg bg-white border paper-rule text-sm focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                  />
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <label className="block">
                  <span className="text-xs font-semibold text-[#665142] block mb-1">Phone</span>
                  <input
                    type="tel"
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full px-3 py-2.5 rounded-lg bg-white border paper-rule text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[#665142] block mb-1">
                    Shop GSTIN (optional)
                  </span>
                  <input
                    type="text"
                    maxLength={20}
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    placeholder="24ABCDE1234F1Z5"
                    className="w-full px-3 py-2.5 rounded-lg bg-white border paper-rule text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-[#665142] block mb-1">
                  Shop Address (optional)
                </span>
                <input
                  type="text"
                  maxLength={200}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Main Bazaar, Rajkot, Gujarat"
                  className="w-full px-3 py-2.5 rounded-lg bg-white border paper-rule text-sm focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                />
              </label>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <label className="block">
                  <span className="text-xs font-semibold text-[#665142] block mb-1">
                    UPI ID (optional)
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="patelkirana@upi"
                    className="w-full px-3 py-2.5 rounded-lg bg-white border paper-rule text-sm focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[#665142] block mb-1">
                    Voice Language
                  </span>
                  <select
                    value={defaultLanguage}
                    onChange={(e) => setDefaultLanguage(e.target.value as LanguageCode)}
                    className="w-full px-3 py-2.5 rounded-lg bg-white border paper-rule text-sm focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                  >
                    <option value="mixed">Mixed (Gujlish / Hinglish)</option>
                    <option value="gu">Gujarati</option>
                    <option value="hi">Hindi</option>
                    <option value="en">English</option>
                  </select>
                </label>
              </div>

              <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seedSamples}
                  onChange={(e) => setSeedSamples(e.target.checked)}
                  className="mt-0.5 accent-[#6e1c24]"
                />
                <span className="text-xs text-[#241710]">
                  Load <strong>28 Indian grocery items</strong> with Hindi/Gujarati aliases plus 2
                  sample customers.
                </span>
              </label>

              <button
                type="submit"
                disabled={saving || !storeName.trim() || !ownerName.trim()}
                className="w-full mt-2 px-6 py-3 rounded-xl bg-[#6e1c24] text-[#f6e7c5] font-semibold text-sm hover:bg-[#4f1218] disabled:opacity-60 transition-colors shadow-md"
              >
                {saving ? 'Setting up your counter...' : 'Open My Shop Counter'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
