import type { UiLocale } from '../types/models';
import { getFooterCopy } from '../config/footerConfig';

interface FooterProps {
  locale: UiLocale;
}

export function Footer({ locale }: FooterProps) {
  const { prefix, developerName, suffix } = getFooterCopy(locale);

  return (
    <footer className="relative z-10 w-full mt-auto px-4 sm:px-6 pt-3 pb-4 bg-[#1d1008]/65 backdrop-blur-[2px] no-print">
      <div className="max-w-[1440px] mx-auto border-t border-[#c9973e]/35 pt-3 text-center">
        <p className="text-[11px] sm:text-xs text-[#e5d5b6] leading-relaxed break-words">
          <span>{prefix}</span>
          <span className="font-display font-semibold text-[#e6ba62] tracking-wide">
            {developerName}
          </span>
          <span>{suffix}</span>
        </p>
      </div>
    </footer>
  );
}
