import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Cpu,
  ExternalLink,
  FileDown,
  FileText,
  Globe,
  LayoutDashboard,
  Mail,
  MapPin,
  Mic,
  Package,
  Phone,
  Receipt,
  Send,
  Sparkles,
  Store,
  Users,
  Volume2,
  Wallet,
} from 'lucide-react';
import type { UiLocale } from '../types/models';
import {
  ABOUT_CONFIG,
  ABOUT_TRANSLATIONS,
  type AboutAudienceItem,
  type AboutFeatureItem,
  type AboutStepItem,
} from '../config/aboutConfig';
import { Footer } from './Footer';

interface AboutPageProps {
  locale: UiLocale;
  onChangeLocale?: (loc: UiLocale) => void;
  isSignedIn: boolean;
  onStartBilling: () => void;
  onBackToLogin?: () => void;
}

function renderFeatureIcon(id: AboutFeatureItem['id']) {
  const cls = 'w-5 h-5 text-[#e6ba62]';
  switch (id) {
    case 'voice_billing':
      return <Mic className={cls} />;
    case 'gst_bill':
      return <Receipt className={cls} />;
    case 'udhar_book':
      return <BookOpen className={cls} />;
    case 'udhar_chitthi':
      return <FileText className={cls} />;
    case 'pdf_print':
      return <FileDown className={cls} />;
    case 'voice_announce':
      return <Volume2 className={cls} />;
    case 'dashboard':
      return <LayoutDashboard className={cls} />;
    case 'products':
      return <Package className={cls} />;
    case 'multilingual':
      return <Globe className={cls} />;
  }
}

function renderStepIcon(id: AboutStepItem['id']) {
  const cls = 'w-5 h-5 text-[#e6ba62]';
  switch (id) {
    case 'speak':
      return <Mic className={cls} />;
    case 'understand':
      return <Sparkles className={cls} />;
    case 'approve':
      return <ClipboardCheck className={cls} />;
    case 'payment':
      return <Wallet className={cls} />;
    case 'ledger':
      return <CheckCircle2 className={cls} />;
  }
}

function renderAudienceIcon(id: AboutAudienceItem['id']) {
  const cls = 'w-5 h-5 text-[#6e1c24]';
  switch (id) {
    case 'kirana':
      return <Store className={cls} />;
    case 'general':
      return <Package className={cls} />;
    case 'retail':
      return <Receipt className={cls} />;
    case 'non_typing':
      return <Mic className={cls} />;
  }
}

export function AboutPage({
  locale,
  onChangeLocale,
  isSignedIn,
  onStartBilling,
  onBackToLogin,
}: AboutPageProps) {
  const t = ABOUT_TRANSLATIONS[locale];
  const { contact, team, techBadges, mascotSrc } = ABOUT_CONFIG;
  const year = new Date().getFullYear();

  const [copiedField, setCopiedField] = useState<'email' | 'phone' | 'message' | null>(null);
  const [feedbackSender, setFeedbackSender] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackPrepared, setFeedbackPrepared] = useState<{
    mailtoUrl: string;
    plainText: string;
  } | null>(null);

  const telHref = `tel:${contact.phone.replace(/[^\d+]/g, '')}`;
  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contact.location)}`;

  const copyText = async (value: string, field: 'email' | 'phone' | 'message') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2000);
    } catch {
      // ignore clipboard errors in restricted browsers
    }
  };

  const handleFeedbackSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanMsg = feedbackMessage.trim();
    if (!cleanMsg) {
      setFeedbackError(t.feedbackEmptyError);
      setFeedbackPrepared(null);
      return;
    }

    setFeedbackError(null);
    const cleanSender = feedbackSender.trim();
    const bodyLines = [
      cleanSender ? `From: ${cleanSender}` : null,
      '',
      cleanMsg,
    ].filter((line): line is string => line !== null);
    const fullBody = bodyLines.join('\n').trim();
    const mailtoUrl = `mailto:${encodeURIComponent(contact.email)}?subject=${encodeURIComponent(
      contact.feedbackSubject,
    )}&body=${encodeURIComponent(fullBody)}`;

    setFeedbackPrepared({
      mailtoUrl,
      plainText: `To: ${contact.email}\nSubject: ${contact.feedbackSubject}\n\n${fullBody}`,
    });

    // Trigger mailto via anchor without using window.open
    const link = document.createElement('a');
    link.href = mailtoUrl;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const scrollToFeatures = () => {
    const el = document.getElementById('about-features');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className={isSignedIn ? 'w-full' : 'relative z-10 min-h-screen flex flex-col'}>
      {/* Standalone top bar when viewing before sign-in */}
      {!isSignedIn && (
        <header className="w-full px-4 md:px-7 py-3 bg-[#1d1008]/92 backdrop-blur-md border-b border-[#c9973e]/35">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#6e1c24] border border-[#c9973e]/60 flex items-center justify-center">
                <BookOpen className="w-4 h-4 text-[#e6ba62]" />
              </span>
              <span className="font-display text-lg font-bold text-[#e6ba62]">
                {t.heroTitle}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {onChangeLocale && (
                <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#2b180d] border border-[#c9973e]/30">
                  {(
                    [
                      { id: 'en', label: 'EN' },
                      { id: 'hi', label: 'हिन्दी' },
                      { id: 'gu', label: 'ગુજ' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeLocale(opt.id)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                        locale === opt.id
                          ? 'bg-[#e6ba62] text-[#241710]'
                          : 'text-[#d8c5a2] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {onBackToLogin && (
                <button
                  type="button"
                  onClick={onBackToLogin}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#f6e7c5] text-[#2b180d] text-xs font-semibold hover:bg-[#e6ba62] transition-colors whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {t.navBackToLogin}
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      <div
        className={`w-full max-w-6xl mx-auto space-y-8 page-enter ${
          isSignedIn ? 'py-1' : 'px-4 md:px-7 py-8 flex-1'
        }`}
      >
        {/* 1. Hero */}
        <section className="bahi-khata-cover rounded-3xl p-6 sm:p-10 text-[#f6e7c5] overflow-hidden relative">
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2b180d]/80 border border-[#c9973e]/50 text-xs text-[#e6ba62]">
                <BookOpen className="w-3.5 h-3.5" />
                <span className="font-semibold tracking-wide">{t.heroTitle}</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#e6ba62] leading-tight">
                {t.heroTitle}
              </h1>

              <p className="font-display text-xl sm:text-2xl text-[#f6e7c5] leading-snug">
                {t.heroTagline}
              </p>

              <p className="text-sm sm:text-base text-[#e5d5b6] max-w-2xl leading-relaxed">
                {t.heroDescription}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onStartBilling}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#e6ba62] text-[#241710] font-semibold text-sm hover:bg-[#f0ca78] transition-colors shadow-lg"
                >
                  <Mic className="w-4 h-4" />
                  {t.ctaStartBilling}
                </button>
                <button
                  type="button"
                  onClick={scrollToFeatures}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2b180d]/80 border border-[#c9973e]/60 text-[#f6e7c5] font-semibold text-sm hover:bg-[#442715] transition-colors"
                >
                  {t.ctaSeeFeatures}
                  <ArrowDown className="w-4 h-4 text-[#e6ba62]" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col items-center text-center">
              <div className="relative w-52 sm:w-60">
                <div
                  className="absolute inset-0 rounded-full blur-2xl opacity-45"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(230,186,98,0.55) 0%, rgba(110,28,36,0.22) 55%, transparent 75%)',
                  }}
                />
                <img
                  src={mascotSrc}
                  alt={t.heroGreeting}
                  className="relative w-full h-auto rounded-3xl object-contain mix-blend-lighten drop-shadow-[0_20px_35px_rgba(0,0,0,0.65)]"
                />
              </div>
              <p className="font-hand text-2xl text-[#f6e7c5] mt-2 tracking-wide">
                {t.heroGreeting}
              </p>
            </div>
          </div>
        </section>

        {/* 2. The Problem & 3. Our Solution */}
        <div className="grid md:grid-cols-2 gap-5">
          <section className="paper-slip rounded-2xl p-6 sm:p-7 text-[#241710] space-y-3">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#fee2e2] text-[#6e1c24]">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#6e1c24]">
              {t.problemTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#4d3b2e] leading-relaxed">
              {t.problemBody}
            </p>
          </section>

          <section className="paper-slip rounded-2xl p-6 sm:p-7 text-[#241710] space-y-3 border-2 border-[#c9973e]/60">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#dcfce7] text-[#166534]">
              <Sparkles className="w-5 h-5" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#166534]">
              {t.solutionTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#4d3b2e] leading-relaxed">
              {t.solutionBody}
            </p>
          </section>
        </div>

        {/* 4. Key Features */}
        <section id="about-features" className="paper-card rounded-3xl p-6 sm:p-8 text-[#241710] scroll-mt-6">
          <div className="text-center max-w-2xl mx-auto mb-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#6e1c24]">
              {t.featuresTitle}
            </h2>
            <p className="text-sm text-[#665142] mt-1.5">{t.featuresSubtitle}</p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {t.features.map((feat) => (
              <div
                key={feat.id}
                className="rounded-2xl bg-[#fbf6ec] border paper-rule p-5 hover:border-[#c9973e] transition-colors flex flex-col gap-2.5 shadow-sm"
              >
                <span className="w-10 h-10 rounded-xl bg-[#2b180d] border border-[#c9973e]/50 flex items-center justify-center shrink-0">
                  {renderFeatureIcon(feat.id)}
                </span>
                <h3 className="font-display text-lg font-bold text-[#2b180d]">
                  {feat.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#665142] leading-relaxed">
                  {feat.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 5. How It Works */}
        <section className="bahi-khata-cover rounded-3xl p-6 sm:p-8 text-[#f6e7c5]">
          <div className="text-center max-w-2xl mx-auto mb-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#e6ba62]">
              {t.howTitle}
            </h2>
            <p className="text-sm text-[#e5d5b6] mt-1.5">{t.howSubtitle}</p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 relative">
            {t.steps.map((step, idx) => (
              <div
                key={step.id}
                className="relative rounded-2xl bg-[#2b180d]/85 border border-[#c9973e]/45 p-4 flex flex-col items-start gap-2.5"
              >
                <div className="flex items-center justify-between w-full">
                  <span className="w-9 h-9 rounded-xl bg-[#6e1c24] border border-[#c9973e]/60 flex items-center justify-center">
                    {renderStepIcon(step.id)}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#e6ba62]">
                    0{idx + 1}
                  </span>
                </div>
                <h3 className="font-display text-base font-bold text-[#f6e7c5] leading-snug">
                  {step.title}
                </h3>
                <p className="text-xs text-[#e5d5b6] leading-relaxed">
                  {step.description}
                </p>
                {idx < t.steps.length - 1 && (
                  <ArrowRight className="hidden lg:block w-4 h-4 text-[#e6ba62] absolute -right-3 top-1/2 -translate-y-1/2 z-10" />
                )}
              </div>
            ))}
          </div>
        </section>

        {/* 6. Who It Is For */}
        <section className="paper-slip rounded-3xl p-6 sm:p-8 text-[#241710]">
          <div className="text-center max-w-2xl mx-auto mb-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#6e1c24]">
              {t.whoTitle}
            </h2>
            <p className="text-sm text-[#665142] mt-1.5">{t.whoSubtitle}</p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {t.audiences.map((aud) => (
              <div
                key={aud.id}
                className="rounded-2xl bg-white border paper-rule p-5 space-y-2 shadow-sm"
              >
                <span className="w-9 h-9 rounded-xl bg-[#f6e7c5] border border-[#c9973e]/50 flex items-center justify-center">
                  {renderAudienceIcon(aud.id)}
                </span>
                <h3 className="font-display text-lg font-bold text-[#2b180d]">
                  {aud.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#665142] leading-relaxed">
                  {aud.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 7. Technology */}
        <section className="paper-card rounded-2xl p-6 sm:p-7 text-[#241710]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#2b180d] flex items-center justify-center">
                <Cpu className="w-4 h-4 text-[#e6ba62]" />
              </span>
              <div>
                <h2 className="font-display text-2xl font-bold text-[#6e1c24]">
                  {t.techTitle}
                </h2>
                <p className="text-xs text-[#665142]">{t.techSubtitle}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {techBadges.map((badge) => (
              <span
                key={badge}
                className="px-3.5 py-2 rounded-xl bg-[#2b180d] text-[#f6e7c5] border border-[#c9973e]/50 text-xs sm:text-sm font-semibold shadow-sm"
              >
                {badge}
              </span>
            ))}
          </div>
        </section>

        {/* 8. Our Team */}
        <section className="paper-slip rounded-3xl p-6 sm:p-8 text-[#241710]">
          <div className="text-center max-w-2xl mx-auto mb-6">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#f6e7c5] border border-[#c9973e]/50 text-[#6e1c24] mb-2">
              <Users className="w-5 h-5" />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#6e1c24]">
              {t.teamTitle}
            </h2>
            <p className="text-xs sm:text-sm text-[#665142] mt-1">{t.teamSubtitle}</p>
          </div>

          <div className="grid sm:grid-cols-3 gap-5">
            {team.map((member) => (
              <div
                key={member.id}
                className="rounded-2xl bg-white border paper-rule p-5 text-center space-y-2.5 shadow-sm"
              >
                <div className="mx-auto w-16 h-16 rounded-full bg-[#2b180d] border-2 border-[#c9973e] text-[#e6ba62] font-display text-xl font-bold flex items-center justify-center shadow-md">
                  {member.initials}
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#2b180d]">
                    {member.name}
                  </h3>
                  <p className="text-xs font-semibold text-[#6e1c24] mt-0.5">
                    {member.role}
                  </p>
                </div>
                <p className="text-xs sm:text-sm text-[#665142] leading-relaxed">
                  {member.bio[locale]}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 9. Our Vision */}
        <section className="bahi-khata-cover rounded-3xl p-7 sm:p-10 text-center text-[#f6e7c5]">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#e6ba62] mb-2">
            {t.visionTitle}
          </p>
          <blockquote className="font-display text-2xl sm:text-3xl font-bold text-[#f6e7c5] max-w-3xl mx-auto leading-snug">
            &ldquo;{t.visionQuote}&rdquo;
          </blockquote>
        </section>

        {/* 10. Contact & Feedback */}
        <section className="paper-card rounded-3xl p-6 sm:p-8 text-[#241710] space-y-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#6e1c24]">
              {t.contactTitle}
            </h2>
            <p className="text-sm text-[#665142] mt-1">{t.contactSubtitle}</p>
          </div>

          {/* Clickable Contact Cards */}
          <div className="grid sm:grid-cols-3 gap-3 text-sm">
            {/* Email card */}
            <div className="flex items-start justify-between gap-2 p-3.5 rounded-xl bg-white border paper-rule hover:border-[#c9973e] transition-colors">
              <a
                href={`mailto:${encodeURIComponent(contact.email)}?subject=${encodeURIComponent(contact.feedbackSubject)}`}
                className="flex items-start gap-2.5 min-w-0 flex-1 group"
              >
                <Mail className="w-4 h-4 text-[#6e1c24] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#665142]">
                    {t.contactEmailLabel}
                  </p>
                  <p className="text-xs font-mono text-[#241710] group-hover:text-[#6e1c24] group-hover:underline break-all">
                    {contact.email}
                  </p>
                </div>
              </a>
              <button
                type="button"
                onClick={() => void copyText(contact.email, 'email')}
                aria-label={`${t.copyLabel} ${t.contactEmailLabel}`}
                title={copiedField === 'email' ? t.copiedLabel : t.copyLabel}
                className="p-1.5 rounded-lg bg-[#fbf6ec] border paper-rule text-[#665142] hover:text-[#2b180d] hover:border-[#c9973e] shrink-0 transition-colors"
              >
                {copiedField === 'email' ? (
                  <Check className="w-3.5 h-3.5 text-[#166534]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Phone card */}
            <div className="flex items-start justify-between gap-2 p-3.5 rounded-xl bg-white border paper-rule hover:border-[#c9973e] transition-colors">
              <a
                href={telHref}
                className="flex items-start gap-2.5 min-w-0 flex-1 group"
              >
                <Phone className="w-4 h-4 text-[#6e1c24] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#665142]">
                    {t.contactPhoneLabel}
                  </p>
                  <p className="text-xs font-mono text-[#241710] group-hover:text-[#6e1c24] group-hover:underline">
                    {contact.phone}
                  </p>
                </div>
              </a>
              <button
                type="button"
                onClick={() => void copyText(contact.phone, 'phone')}
                aria-label={`${t.copyLabel} ${t.contactPhoneLabel}`}
                title={copiedField === 'phone' ? t.copiedLabel : t.copyLabel}
                className="p-1.5 rounded-lg bg-[#fbf6ec] border paper-rule text-[#665142] hover:text-[#2b180d] hover:border-[#c9973e] shrink-0 transition-colors"
              >
                {copiedField === 'phone' ? (
                  <Check className="w-3.5 h-3.5 text-[#166534]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Location card */}
            <a
              href={mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start justify-between gap-2 p-3.5 rounded-xl bg-white border paper-rule hover:border-[#c9973e] transition-colors group"
              title={t.openMapLabel}
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <MapPin className="w-4 h-4 text-[#6e1c24] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#665142]">
                    {t.contactLocationLabel}
                  </p>
                  <p className="text-xs text-[#241710] group-hover:text-[#6e1c24] group-hover:underline">
                    {contact.location}
                  </p>
                </div>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-[#665142] group-hover:text-[#6e1c24] shrink-0 mt-1" />
            </a>
          </div>

          {/* Interactive Feedback Form (mailto + Copy Message fallback, no new backend) */}
          <form
            onSubmit={handleFeedbackSubmit}
            className="rounded-2xl bg-[#fbf6ec] border paper-rule p-5 space-y-3.5"
          >
            <div className="grid md:grid-cols-12 gap-3.5">
              <label className="block md:col-span-4">
                <span className="text-xs font-semibold text-[#665142] block mb-1">
                  {t.feedbackNameLabel}
                </span>
                <input
                  type="text"
                  maxLength={120}
                  value={feedbackSender}
                  onChange={(e) => setFeedbackSender(e.target.value)}
                  placeholder={t.feedbackNamePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border paper-rule text-sm text-[#241710] placeholder:text-[#8c7b6d] focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                />
              </label>

              <label className="block md:col-span-8">
                <span className="text-xs font-semibold text-[#665142] block mb-1">
                  {t.feedbackMessageLabel}
                </span>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={feedbackMessage}
                  onChange={(e) => {
                    setFeedbackMessage(e.target.value);
                    if (feedbackError) setFeedbackError(null);
                    if (feedbackPrepared) setFeedbackPrepared(null);
                  }}
                  placeholder={t.feedbackMessagePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border paper-rule text-sm text-[#241710] placeholder:text-[#8c7b6d] focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50 resize-y"
                />
              </label>
            </div>

            {feedbackError && (
              <p className="text-xs font-medium text-[#991b1b] bg-[#fee2e2] px-3 py-2 rounded-lg">
                {feedbackError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#6e1c24] text-[#f6e7c5] font-semibold text-sm hover:bg-[#4f1218] transition-colors shadow-md whitespace-nowrap"
              >
                <Send className="w-4 h-4 text-[#e6ba62]" />
                {t.sendFeedbackButton}
              </button>

              {feedbackPrepared && (
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={feedbackPrepared.mailtoUrl}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2b180d] text-[#e6ba62] text-xs font-semibold hover:bg-[#442715] transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    {t.openEmailAppButton}
                  </a>
                  <button
                    type="button"
                    onClick={() => void copyText(feedbackPrepared.plainText, 'message')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border paper-rule text-xs font-semibold text-[#241710] hover:border-[#c9973e] transition-colors"
                  >
                    {copiedField === 'message' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#166534]" />
                        {t.copiedLabel}
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#6e1c24]" />
                        {t.copyMessageButton}
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {feedbackPrepared && (
              <div className="p-3 rounded-xl bg-[#dcfce7] border border-[#86efac] text-[#166534] text-xs leading-relaxed">
                <p className="font-semibold">{t.feedbackReadyTitle}</p>
                <p className="mt-0.5">{t.feedbackReadyNote}</p>
              </div>
            )}
          </form>
        </section>

        {/* 11. Footer */}
        <footer className="text-center pb-6 pt-2 text-xs sm:text-sm text-[#e5d5b6]">
          <p>{t.footerLine}</p>
          <p className="text-[11px] text-[#c9973e] mt-1 font-mono">© {year} Crystal Counter</p>
        </footer>
      </div>

      {!isSignedIn && <Footer locale={locale} />}
    </div>
  );
}
