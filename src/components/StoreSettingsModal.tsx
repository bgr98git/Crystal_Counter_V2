import { useState, type FormEvent } from 'react';
import { Play, Store, Volume2, VolumeX, X } from 'lucide-react';
import type { LanguageCode, StoreProfile } from '../types/models';
import { announce } from '../lib/announcer';

interface StoreSettingsModalProps {
  store: StoreProfile;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onClose: () => void;
  onSave: (updates: {
    storeName: string;
    ownerName: string;
    phone: string;
    address: string;
    upiId: string;
    gstin: string;
    gstInclusive: boolean;
    defaultLanguage: LanguageCode;
  }) => Promise<void>;
}

export function StoreSettingsModal({
  store,
  soundEnabled = true,
  onToggleSound,
  onClose,
  onSave,
}: StoreSettingsModalProps) {
  const [storeName, setStoreName] = useState(store.storeName);
  const [ownerName, setOwnerName] = useState(store.ownerName);
  const [phone, setPhone] = useState(store.phone);
  const [address, setAddress] = useState(store.address);
  const [upiId, setUpiId] = useState(store.upiId);
  const [gstin, setGstin] = useState(store.gstin ?? '');
  const [defaultLanguage, setDefaultLanguage] = useState<LanguageCode>(store.defaultLanguage);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!storeName.trim() || !ownerName.trim()) {
      setError('Store name and owner name are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        storeName: storeName.trim(),
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        upiId: upiId.trim(),
        gstin: gstin.trim().toUpperCase(),
        gstInclusive: true,
        defaultLanguage,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save store settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm no-print">
      <div className="paper-card w-full max-w-lg rounded-2xl overflow-hidden text-[#241710] page-enter">
        <div className="px-6 py-4 bg-[#2b180d] text-[#f6e7c5] flex items-center justify-between border-b-2 border-[#c9973e]">
          <div className="flex items-center gap-2">
            <Store className="w-5 h-5 text-[#e6ba62]" />
            <h2 className="font-display text-xl font-bold text-[#e6ba62]">Store Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#d8c5a2] hover:text-white transition-colors"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
          <p className="text-xs text-[#665142]">
            Changes here update the header, bill slip, printed invoice, and PDF receipts everywhere.
          </p>

          {error && <div className="p-3 rounded-lg bg-[#fee2e2] text-[#991b1b] text-xs">{error}</div>}

          <div className="grid sm:grid-cols-2 gap-3.5">
            <label className="block">
              <span className="text-xs font-semibold text-[#665142] block mb-1">Store Name *</span>
              <input
                type="text"
                required
                maxLength={100}
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#665142] block mb-1">Owner Name *</span>
              <input
                type="text"
                required
                maxLength={80}
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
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
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#665142] block mb-1">Shop GSTIN</span>
              <input
                type="text"
                maxLength={20}
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="24ABCDE1234F1Z5"
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-[#665142] block mb-1">Address</span>
            <input
              type="text"
              maxLength={200}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Main Bazaar, Rajkot, Gujarat"
              className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
            />
          </label>

          <div className="grid sm:grid-cols-2 gap-3.5">
            <label className="block">
              <span className="text-xs font-semibold text-[#665142] block mb-1">UPI ID</span>
              <input
                type="text"
                maxLength={80}
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="myshop@upi"
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#665142] block mb-1">Voice Language</span>
              <select
                value={defaultLanguage}
                onChange={(e) => setDefaultLanguage(e.target.value as LanguageCode)}
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
              >
                <option value="mixed">Mixed (Gujlish / Hinglish)</option>
                <option value="gu">Gujarati</option>
                <option value="hi">Hindi</option>
                <option value="en">English</option>
              </select>
            </label>
          </div>

          {onToggleSound && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl bg-white border paper-rule">
              <div className="flex items-center gap-2 text-xs text-[#241710]">
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-[#166534]" />
                ) : (
                  <VolumeX className="w-4 h-4 text-[#8c7b6d]" />
                )}
                <span className="font-semibold">Soundbox Voice</span>
                <span className="text-[#665142]">{soundEnabled ? 'On' : 'Off'}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleSound}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    soundEnabled
                      ? 'bg-[#166534] text-white hover:bg-[#14532d]'
                      : 'bg-[#f2e8d4] text-[#665142] border paper-rule hover:text-[#241710]'
                  }`}
                >
                  {soundEnabled ? 'Turn Off' : 'Turn On'}
                </button>
                <button
                  type="button"
                  disabled={!soundEnabled}
                  onClick={() => announce('test_sample')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2b180d] text-[#e6ba62] text-xs font-semibold hover:bg-[#442715] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  <Play className="w-3 h-3 fill-current" />
                  Test sound
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-white border paper-rule text-sm text-[#665142] hover:text-[#241710]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#6e1c24] text-[#f6e7c5] text-sm font-semibold hover:bg-[#4f1218] disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
