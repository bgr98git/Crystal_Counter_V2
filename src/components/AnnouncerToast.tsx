import { useEffect, useState } from 'react';
import { Volume2, X } from 'lucide-react';
import {
  subscribeAnnouncerToast,
  type AnnouncerToastPayload,
} from '../lib/announcer';

export function AnnouncerToast() {
  const [toast, setToast] = useState<AnnouncerToastPayload | null>(null);

  useEffect(() => {
    return subscribeAnnouncerToast((next) => {
      setToast(next);
    });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(id);
  }, [toast]);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[60] max-w-sm w-[calc(100vw-2.5rem)] rounded-2xl bg-[#2b180d] text-[#f6e7c5] border-2 border-[#c9973e] shadow-2xl px-4 py-3.5 no-print"
    >
      <div className="flex items-start gap-3">
        <span className="w-8 h-8 rounded-full bg-[#6e1c24] border border-[#c9973e]/60 flex items-center justify-center shrink-0 mt-0.5">
          <Volume2 className="w-4 h-4 text-[#e6ba62]" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium leading-snug">{toast.message}</p>
          {toast.note && (
            <p className="text-[11px] text-[#e6ba62] mt-1 leading-snug">
              {toast.note}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setToast(null)}
          aria-label="Close announcement"
          className="text-[#d8c5a2] hover:text-white transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
