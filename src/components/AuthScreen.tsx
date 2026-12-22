import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BookOpen, Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import type { UiLocale } from '../types/models';
import { UI_COPY } from '../lib/i18n';
import {
  AUTH_COPY,
  isValidUsername,
  normalizeUsername,
} from '../lib/authHelpers';
import { Footer } from './Footer';

const MASCOT_VIDEO_SRC = '/assets/aistudio/Character_welcoming_with_namaste_ce703315.mp4';
const MASCOT_SRC = '/assets/aistudio/image_c21c8ef9.png';

interface AuthScreenProps {
  onGoogleSignIn: () => Promise<void>;
  onUsernameLogin: (username: string, password: string) => Promise<void>;
  onUsernameRegister: (params: {
    storeName: string;
    username: string;
    password: string;
  }) => Promise<void>;
  googleLoading: boolean;
  authLoading: boolean;
  error: string | null;
  onClearError: () => void;
  locale: UiLocale;
  onChangeLocale: (loc: UiLocale) => void;
  onOpenAbout?: () => void;
}

export function AuthScreen({
  onGoogleSignIn,
  onUsernameLogin,
  onUsernameRegister,
  googleLoading,
  authLoading,
  error,
  onClearError,
  locale,
  onChangeLocale,
  onOpenAbout,
}: AuthScreenProps) {
  const copy = UI_COPY[locale];
  const authCopy = AUTH_COPY[locale];

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [localError, setLocalError] = useState<string | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoEndedRef = useRef(false);
  const videoFailedRef = useRef(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || videoFailedRef.current || videoEndedRef.current) return;

    let listenersAttached = false;

    const removeUnlockListeners = () => {
      if (!listenersAttached) return;
      listenersAttached = false;
      window.removeEventListener('click', handleFirstInteraction, true);
      window.removeEventListener('keydown', handleFirstInteraction, true);
      window.removeEventListener('touchstart', handleFirstInteraction, true);
    };

    const handleFirstInteraction = () => {
      removeUnlockListeners();
      const el = videoRef.current;
      if (!el || videoEndedRef.current || videoFailedRef.current) return;
      el.muted = false;
      void el.play().catch(() => {
        // Ignore if browser still prevents playback
      });
    };

    const attachUnlockListeners = () => {
      if (listenersAttached || videoEndedRef.current || videoFailedRef.current) return;
      listenersAttached = true;
      window.addEventListener('click', handleFirstInteraction, { capture: true, once: true });
      window.addEventListener('keydown', handleFirstInteraction, { capture: true, once: true });
      window.addEventListener('touchstart', handleFirstInteraction, {
        capture: true,
        once: true,
        passive: true,
      });
    };

    video.muted = false;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        attachUnlockListeners();
      });
    }

    return () => {
      removeUnlockListeners();
    };
  }, []);

  // Login fields
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register fields
  const [storeName, setStoreName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);

  const busy = googleLoading || authLoading;
  const displayError = localError || error;

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setLocalError(null);
    onClearError();
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setLocalError(null);
    onClearError();

    const cleanUser = normalizeUsername(loginUsername);
    if (!isValidUsername(cleanUser)) {
      setLocalError(authCopy.errors.invalidUsername);
      return;
    }
    if (loginPassword.length < 6) {
      setLocalError(authCopy.errors.weakPassword);
      return;
    }

    await onUsernameLogin(cleanUser, loginPassword);
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setLocalError(null);
    onClearError();

    const cleanStore = storeName.trim();
    const cleanUser = normalizeUsername(regUsername);

    if (!cleanStore) {
      setLocalError(authCopy.errors.storeNameRequired);
      return;
    }
    if (!isValidUsername(cleanUser)) {
      setLocalError(authCopy.errors.invalidUsername);
      return;
    }
    if (regPassword.length < 6) {
      setLocalError(authCopy.errors.weakPassword);
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setLocalError(authCopy.errors.passwordMismatch);
      return;
    }

    await onUsernameRegister({
      storeName: cleanStore,
      username: cleanUser,
      password: regPassword,
    });
  };

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-8">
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
            onClick={() => {
              onChangeLocale(opt.id);
              setLocalError(null);
            }}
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
            {videoFailed ? (
              <img
                src={MASCOT_SRC}
                alt="Crystal Counter friendly shopkeeper mascot welcoming you"
                className="relative w-full h-auto rounded-3xl object-contain mix-blend-lighten drop-shadow-[0_20px_35px_rgba(0,0,0,0.65)]"
              />
            ) : (
              <div className="relative w-full rounded-3xl overflow-hidden mix-blend-lighten drop-shadow-[0_20px_35px_rgba(0,0,0,0.65)]">
                <video
                  ref={videoRef}
                  src={MASCOT_VIDEO_SRC}
                  autoPlay
                  playsInline
                  preload="auto"
                  onEnded={() => {
                    videoEndedRef.current = true;
                  }}
                  onError={() => {
                    videoFailedRef.current = true;
                    setVideoFailed(true);
                  }}
                  className="block w-full h-auto object-contain rounded-3xl"
                />
              </div>
            )}
          </div>
          <p className="font-hand text-2xl text-[#f6e7c5] mt-1 tracking-wide">
            Namaste! Welcome to your digital munim ji
          </p>
        </div>

        {/* Clipboard Login / Register Card */}
        <div className="w-full max-w-md relative pt-5">
          {/* Metallic gold clipboard clip */}
          <div className="clipboard-clip absolute top-0 left-1/2 -translate-x-1/2 w-28 h-10 rounded-t-lg rounded-b-md z-20 flex items-center justify-center">
            <div className="w-12 h-2 rounded-full bg-[#4a3110]/60 shadow-inner" />
          </div>

          <div className="clipboard-frame rounded-2xl p-3.5 sm:p-4">
            <div className="paper-slip rounded-xl px-6 sm:px-7 py-8 text-[#241710]">
              <div className="text-center mb-5">
                <div className="inline-flex items-center justify-center gap-2 mb-1.5">
                  <BookOpen className="w-6 h-6 text-[#6e1c24]" />
                  <h1 className="font-display text-3xl font-bold text-[#6e1c24] tracking-tight">
                    {copy.loginTitle}
                  </h1>
                </div>
                <p className="text-sm text-[#665142]">{copy.loginSubtitle}</p>
              </div>

              {/* Login / Register tabs */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f2e8d4] border paper-rule mb-5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => switchMode('login')}
                  className={`py-2 rounded-lg text-sm font-semibold transition-colors ${
                    mode === 'login'
                      ? 'bg-[#6e1c24] text-[#f6e7c5] shadow-sm'
                      : 'text-[#665142] hover:text-[#241710]'
                  }`}
                >
                  {authCopy.tabLogin}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => switchMode('register')}
                  className={`py-2 rounded-lg text-sm font-semibold transition-colors ${
                    mode === 'register'
                      ? 'bg-[#6e1c24] text-[#f6e7c5] shadow-sm'
                      : 'text-[#665142] hover:text-[#241710]'
                  }`}
                >
                  {authCopy.tabRegister}
                </button>
              </div>

              {displayError && (
                <div className="mb-4 p-3 rounded-lg bg-[#fee2e2] text-[#991b1b] text-xs text-left leading-relaxed">
                  {displayError}
                </div>
              )}

              {mode === 'login' ? (
                <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-3.5 text-left">
                  <label className="block">
                    <span className="text-xs font-semibold text-[#665142] block mb-1">
                      {authCopy.usernameLabel}
                    </span>
                    <input
                      type="text"
                      autoComplete="username"
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      placeholder={authCopy.usernamePlaceholder}
                      disabled={busy}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border paper-rule text-sm text-[#241710] placeholder:text-[#8c7b6d] focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50 disabled:opacity-60"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-semibold text-[#665142] block mb-1">
                      {authCopy.passwordLabel}
                    </span>
                    <div className="relative">
                      <input
                        type={showLoginPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder={authCopy.passwordPlaceholder}
                        disabled={busy}
                        className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-white border paper-rule text-sm text-[#241710] placeholder:text-[#8c7b6d] focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50 disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((v) => !v)}
                        aria-label={
                          showLoginPassword ? authCopy.hidePassword : authCopy.showPassword
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#665142] hover:text-[#241710]"
                      >
                        {showLoginPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </label>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full mt-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#6e1c24] text-[#f6e7c5] font-semibold text-sm hover:bg-[#4f1218] disabled:opacity-60 transition-colors shadow-md"
                  >
                    {authLoading && <Loader2 className="w-4 h-4 animate-spin text-[#e6ba62]" />}
                    {authLoading ? authCopy.loggingIn : authCopy.loginButton}
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={(e) => void handleRegisterSubmit(e)}
                  className="space-y-3 text-left"
                >
                  <label className="block">
                    <span className="text-xs font-semibold text-[#665142] block mb-1">
                      {authCopy.storeNameLabel}
                    </span>
                    <input
                      type="text"
                      maxLength={100}
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      placeholder={authCopy.storeNamePlaceholder}
                      disabled={busy}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border paper-rule text-sm text-[#241710] placeholder:text-[#8c7b6d] focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50 disabled:opacity-60"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-semibold text-[#665142] block mb-1">
                      {authCopy.usernameLabel}
                    </span>
                    <input
                      type="text"
                      autoComplete="username"
                      maxLength={20}
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder={authCopy.usernamePlaceholder}
                      disabled={busy}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border paper-rule text-sm text-[#241710] placeholder:text-[#8c7b6d] focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50 disabled:opacity-60"
                    />
                    <span className="text-[11px] text-[#665142] mt-1 block">
                      {authCopy.usernameHint}
                    </span>
                  </label>

                  <label className="block">
                    <span className="text-xs font-semibold text-[#665142] block mb-1">
                      {authCopy.passwordLabel}
                    </span>
                    <div className="relative">
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder={authCopy.passwordPlaceholder}
                        disabled={busy}
                        className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-white border paper-rule text-sm text-[#241710] placeholder:text-[#8c7b6d] focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50 disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((v) => !v)}
                        aria-label={showRegPassword ? authCopy.hidePassword : authCopy.showPassword}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#665142] hover:text-[#241710]"
                      >
                        {showRegPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </label>

                  <label className="block">
                    <span className="text-xs font-semibold text-[#665142] block mb-1">
                      {authCopy.confirmPasswordLabel}
                    </span>
                    <div className="relative">
                      <input
                        type={showRegConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder={authCopy.confirmPasswordPlaceholder}
                        disabled={busy}
                        className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-white border paper-rule text-sm text-[#241710] placeholder:text-[#8c7b6d] focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50 disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegConfirmPassword((v) => !v)}
                        aria-label={
                          showRegConfirmPassword ? authCopy.hidePassword : authCopy.showPassword
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#665142] hover:text-[#241710]"
                      >
                        {showRegConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </label>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full mt-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#6e1c24] text-[#f6e7c5] font-semibold text-sm hover:bg-[#4f1218] disabled:opacity-60 transition-colors shadow-md"
                  >
                    {authLoading && <Loader2 className="w-4 h-4 animate-spin text-[#e6ba62]" />}
                    {authLoading ? authCopy.creatingAccount : authCopy.createAccountButton}
                  </button>

                  <p className="text-[11px] text-[#665142] leading-relaxed pt-1">
                    {authCopy.registerNote}
                  </p>
                </form>
              )}

              {/* "or" divider */}
              <div className="my-5 flex items-center gap-3 text-xs text-[#665142]">
                <div className="h-px flex-1 bg-[#ddd0b7]" />
                <span className="font-medium uppercase tracking-wide">{authCopy.orDivider}</span>
                <div className="h-px flex-1 bg-[#ddd0b7]" />
              </div>

              {/* Existing Continue with Google button */}
              <button
                type="button"
                disabled={busy}
                onClick={() => void onGoogleSignIn()}
                className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-[#2b180d] text-[#f6e7c5] font-semibold text-sm hover:bg-[#442715] disabled:opacity-60 transition-colors shadow-md"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#e6ba62]" />
                ) : (
                  <LogIn className="w-4 h-4 text-[#e6ba62]" />
                )}
                {googleLoading ? authCopy.signingInGoogle : copy.continueGoogle}
              </button>
            </div>
          </div>
        </div>
      </div>

      {onOpenAbout && (
        <button
          type="button"
          onClick={onOpenAbout}
          className="mt-6 text-xs sm:text-sm font-medium text-[#e6ba62] hover:text-[#fff2cc] underline underline-offset-4 transition-colors"
        >
          {locale === 'hi' ? 'हमारे बारे में (About Us)' : locale === 'gu' ? 'અમારા વિશે (About Us)' : 'About Us'}
        </button>
      )}
      </div>

      <Footer locale={locale} />
    </div>
  );
}
