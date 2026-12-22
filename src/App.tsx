import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { BookOpen, LogOut, Play, Settings, Volume2, VolumeX } from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  addCustomer,
  addProduct,
  createStoreProfile,
  fetchStoreProfile,
  listBills,
  listCustomers,
  listPayments,
  listProducts,
  recordPaymentAtomic,
  removeCustomer,
  removeProduct,
  saveBillAtomic,
  seedSampleKiranaData,
  updateProduct,
  updateStoreProfile,
} from './lib/firestoreService';
import type {
  Bill,
  BillItem,
  Customer,
  LanguageCode,
  Payment,
  PaymentMethod,
  Product,
  SettlementMethod,
  StoreProfile,
  UiLocale,
  UnitType,
} from './types/models';
import { getTodayDateKey, roundMoney } from './lib/validation';
import { formatIndianDateTime } from './lib/gst';
import { UI_COPY } from './lib/i18n';
import {
  getDisplayIdentity,
  mapAuthErrorMessage,
  normalizeUsername,
  usernameToInternalEmail,
} from './lib/authHelpers';
import {
  announce,
  prewarmAnnouncements,
  readStoredSoundEnabled,
  setAnnouncerConfig,
  writeStoredSoundEnabled,
} from './lib/announcer';
import { AnnouncerToast } from './components/AnnouncerToast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ShopBackground } from './components/ShopBackground';
import { StoreSetupView } from './components/AuthGate';
import { AuthScreen } from './components/AuthScreen';
import { StoreSettingsModal } from './components/StoreSettingsModal';
import { BillingDesk } from './components/BillingDesk';
import { UdharLedgerView } from './components/UdharLedgerView';
import { TodaysSummaryView } from './components/TodaysSummaryView';
import { DashboardView } from './components/DashboardView';
import { ProductsView } from './components/ProductsView';
import { AboutPage } from './components/AboutPage';
import { Footer } from './components/Footer';

type AppTab = 'counter' | 'udhar' | 'today' | 'dashboard' | 'products' | 'about';

function CrystalCounterApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [credentialsLoading, setCredentialsLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const registeringRef = useRef(false);

  const [store, setStore] = useState<StoreProfile | null>(null);
  const [loadingStore, setLoadingStore] = useState(false);
  const [savingStore, setSavingStore] = useState(false);
  const [storeError, setStoreError] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [seeding, setSeeding] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('counter');
  const [showPublicAbout, setShowPublicAbout] = useState(false);
  const [ledgerFocusCustomerId, setLedgerFocusCustomerId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prefillProduct, setPrefillProduct] = useState<{
    name: string;
    aliases?: string;
    unit?: UnitType | null;
  } | null>(null);
  const [pendingRetryTranscript, setPendingRetryTranscript] = useState<string | null>(null);
  const [retryProductAdded, setRetryProductAdded] = useState(false);
  const addingFromMissingRef = useRef(false);

  // Header controls: live clock, UI locale, sound toggle (persisted in localStorage)
  const [now, setNow] = useState(() => new Date());
  const [locale, setLocale] = useState<UiLocale>('en');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => readStoredSoundEnabled());

  useEffect(() => {
    setAnnouncerConfig({ locale, soundEnabled });
  }, [locale, soundEnabled]);

  useEffect(() => {
    if (!user || !store || !soundEnabled) return;
    void prewarmAnnouncements(locale);
  }, [user, store, locale, soundEnabled]);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      writeStoredSoundEnabled(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadWorkspaceData = useCallback(async (uid: string) => {
    setLoadingStore(true);
    setStoreError(null);
    try {
      const profile = await fetchStoreProfile(uid);
      setStore(profile);
      if (profile) {
        const [prodRows, custRows, billRows, payRows] = await Promise.all([
          listProducts(uid),
          listCustomers(uid),
          listBills(uid, 120),
          listPayments(uid, 120),
        ]);
        setProducts(prodRows);
        setCustomers(custRows);
        setBills(billRows);
        setPayments(payRows);
      } else {
        setProducts([]);
        setCustomers([]);
        setBills([]);
        setPayments([]);
      }
    } catch (err) {
      setStoreError(err instanceof Error ? err.message : 'Failed to load store data.');
    } finally {
      setLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (user) {
      if (registeringRef.current) return;
      void loadWorkspaceData(user.uid);
    } else {
      setStore(null);
      setProducts([]);
      setCustomers([]);
      setBills([]);
      setPayments([]);
    }
  }, [authReady, user, loadWorkspaceData]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was cancelled or failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUsernameLogin = async (username: string, password: string) => {
    setCredentialsLoading(true);
    setAuthError(null);
    try {
      const internalEmail = usernameToInternalEmail(username);
      await signInWithEmailAndPassword(auth, internalEmail, password);
    } catch (err) {
      setAuthError(mapAuthErrorMessage(err, locale));
    } finally {
      setCredentialsLoading(false);
    }
  };

  const handleUsernameRegister = async (params: {
    storeName: string;
    username: string;
    password: string;
  }) => {
    setCredentialsLoading(true);
    setAuthError(null);
    registeringRef.current = true;
    try {
      const cleanUsername = normalizeUsername(params.username);
      const internalEmail = usernameToInternalEmail(cleanUsername);
      const cred = await createUserWithEmailAndPassword(auth, internalEmail, params.password);
      await createStoreProfile(cred.user.uid, {
        storeName: params.storeName,
        ownerName: cleanUsername,
        username: cleanUsername,
        phone: '',
        address: '',
        upiId: '',
        gstin: '',
        gstInclusive: true,
        defaultLanguage: locale === 'en' ? 'mixed' : locale,
      });
      await seedSampleKiranaData(cred.user.uid);
      await loadWorkspaceData(cred.user.uid);
    } catch (err) {
      setAuthError(mapAuthErrorMessage(err, locale));
    } finally {
      registeringRef.current = false;
      setCredentialsLoading(false);
    }
  };

  const handleSignOut = () => {
    void signOut(auth);
  };

  const handleCreateStore = async (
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
  ) => {
    if (!user) return;
    setSavingStore(true);
    setStoreError(null);
    try {
      await createStoreProfile(user.uid, data);
      if (seedSamples) {
        await seedSampleKiranaData(user.uid);
      }
      await loadWorkspaceData(user.uid);
    } catch (err) {
      setStoreError(err instanceof Error ? err.message : 'Failed to create store.');
    } finally {
      setSavingStore(false);
    }
  };

  const handleUpdateStoreSettings = async (updates: {
    storeName: string;
    ownerName: string;
    phone: string;
    address: string;
    upiId: string;
    gstin: string;
    gstInclusive: boolean;
    defaultLanguage: LanguageCode;
  }) => {
    if (!user || !store) return;
    await updateStoreProfile(user.uid, updates);
    setStore({ ...store, ...updates });
  };

  const handleLoadSamples = async () => {
    if (!user || !store) return;
    setSeeding(true);
    try {
      await seedSampleKiranaData(user.uid);
      const [prodRows, custRows] = await Promise.all([
        listProducts(user.uid),
        listCustomers(user.uid),
      ]);
      setProducts(prodRows);
      setCustomers(custRows);
      setStore({ ...store, seeded: true });
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveBill = async (params: {
    customerName: string;
    customerPhone?: string;
    customerGstin?: string;
    existingCustomer: Customer | null;
    items: BillItem[];
    paymentMethod: PaymentMethod;
    gstInclusive: boolean;
    isInterState: boolean;
    transcript: string;
    language: LanguageCode;
    promiseDate?: string;
  }): Promise<Bill> => {
    if (!user || !store) throw new Error('Not signed in.');
    const { bill, updatedCustomer, nextSequence, nextChitthiSequence } = await saveBillAtomic({
      uid: user.uid,
      currentSequence: store.billSequence,
      ...params,
      productsCatalog: products,
    });

    setStore((prev) =>
      prev
        ? {
            ...prev,
            billSequence: nextSequence,
            ...(nextChitthiSequence !== undefined ? { chitthiSequence: nextChitthiSequence } : {}),
          }
        : prev,
    );
    setBills((prev) => [bill, ...prev]);
    setCustomers((prev) => {
      const exists = prev.some((c) => c.id === updatedCustomer.id);
      if (exists) return prev.map((c) => (c.id === updatedCustomer.id ? updatedCustomer : c));
      return [...prev, updatedCustomer].sort((a, b) => a.name.localeCompare(b.name));
    });
    setProducts((prev) =>
      prev.map((p) => {
        const sold = params.items
          .filter((it) => it.productId === p.id)
          .reduce((sum, it) => sum + it.qty, 0);
        if (sold <= 0) return p;
        return { ...p, stock: Math.max(0, roundMoney(p.stock - sold)) };
      }),
    );
    return bill;
  };

  const handleRecordPayment = async (params: {
    customer: Customer;
    amount: number;
    paymentMethod: SettlementMethod;
    note: string;
  }) => {
    if (!user) return;
    const { payment, updatedCustomer } = await recordPaymentAtomic({
      uid: user.uid,
      ...params,
    });
    setPayments((prev) => [payment, ...prev]);
    setCustomers((prev) => prev.map((c) => (c.id === updatedCustomer.id ? updatedCustomer : c)));
  };

  const handleAddProduct = async (input: {
    name: string;
    aliases: string;
    unit: UnitType;
    price: number;
    stock: number;
    category: string;
    gstRate: number;
    hsnCode: string;
  }) => {
    if (!user) return;
    const created = await addProduct(user.uid, input);
    setProducts((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    if (addingFromMissingRef.current) {
      addingFromMissingRef.current = false;
      setRetryProductAdded(true);
      setActiveTab('counter');
    }
  };

  const handleUpdateProduct = async (
    productId: string,
    input: {
      name: string;
      aliases: string;
      unit: UnitType;
      price: number;
      stock: number;
      category: string;
      gstRate: number;
      hsnCode: string;
    },
  ) => {
    if (!user) return;
    await updateProduct(user.uid, productId, input);
    const refreshed = await listProducts(user.uid);
    setProducts(refreshed);
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!user) return;
    await removeProduct(user.uid, productId);
    setProducts((prev) => prev.filter((p) => p.id !== productId));
  };

  const handleAddCustomer = async (input: { name: string; phone: string; gstin?: string }) => {
    if (!user) throw new Error('Not signed in.');
    const created = await addCustomer(user.uid, input);
    setCustomers((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    return created;
  };

  const handleDeleteCustomer = async (customerId: string) => {
    if (!user) return;
    await removeCustomer(user.uid, customerId);
    setCustomers((prev) => prev.filter((c) => c.id !== customerId));
  };

  const openLedgerForCustomer = (customerId: string) => {
    setLedgerFocusCustomerId(customerId);
    setActiveTab('udhar');
  };

  const todayKey = getTodayDateKey();
  const todaysSales = useMemo(
    () =>
      roundMoney(bills.filter((b) => b.dateKey === todayKey).reduce((sum, b) => sum + b.total, 0)),
    [bills, todayKey],
  );
  const totalUdhar = useMemo(
    () => roundMoney(customers.reduce((sum, c) => sum + c.udharBalance, 0)),
    [customers],
  );

  const copy = UI_COPY[locale];

  return (
    <div className="relative min-h-screen">
      <ShopBackground />

      {!authReady || loadingStore ? (
        <div className="relative z-10 min-h-screen flex items-center justify-center p-6 no-print">
          <div className="paper-card rounded-2xl px-8 py-6 text-sm font-semibold text-[#2b180d]">
            Opening Crystal Counter...
          </div>
        </div>
      ) : !user ? (
        showPublicAbout ? (
          <AboutPage
            locale={locale}
            onChangeLocale={setLocale}
            isSignedIn={false}
            onStartBilling={() => setShowPublicAbout(false)}
            onBackToLogin={() => setShowPublicAbout(false)}
          />
        ) : (
          <AuthScreen
            onGoogleSignIn={handleSignIn}
            onUsernameLogin={handleUsernameLogin}
            onUsernameRegister={handleUsernameRegister}
            googleLoading={authLoading}
            authLoading={credentialsLoading}
            error={authError}
            onClearError={() => setAuthError(null)}
            locale={locale}
            onChangeLocale={setLocale}
            onOpenAbout={() => setShowPublicAbout(true)}
          />
        )
      ) : !store ? (
        <div className="relative z-10 min-h-screen flex flex-col">
          <div className="flex-1">
            <StoreSetupView
              defaultOwnerName={user.displayName || getDisplayIdentity(user.email, '')}
              userEmail={getDisplayIdentity(user.email, user.displayName)}
              onCreateStore={handleCreateStore}
              onSignOut={handleSignOut}
              saving={savingStore}
              error={storeError}
            />
          </div>
          <Footer locale={locale} />
        </div>
      ) : (
        <div className="relative z-10 min-h-screen flex flex-col">
          {/* Global Premium Header */}
          <header className="w-full px-4 md:px-7 py-3 bg-[#1d1008]/92 backdrop-blur-md border-b border-[#c9973e]/35 no-print">
            <div className="max-w-[1600px] mx-auto flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5 xl:gap-3">
              {/* Left: Logo + Store Name */}
              <div className="flex items-center gap-2 shrink-0 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#6e1c24] border border-[#c9973e]/60 flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4 text-[#e6ba62]" />
                </span>
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('counter')}
                    className="font-display text-lg font-bold tracking-tight text-[#e6ba62] block leading-tight whitespace-nowrap"
                  >
                    Crystal Counter
                  </button>
                  <p className="text-[11px] text-[#e5d5b6] truncate max-w-[160px]">
                    {store.storeName}
                  </p>
                </div>
              </div>

              {/* Center: Navigation Tabs (no horizontal scrollbar) */}
              <nav className="flex flex-wrap items-center justify-center gap-1 order-3 xl:order-2 w-full xl:w-auto xl:flex-nowrap min-w-0">
                {(
                  [
                    { id: 'counter', label: copy.tabs.counter },
                    { id: 'udhar', label: copy.tabs.udhar },
                    { id: 'today', label: copy.tabs.today },
                    { id: 'dashboard', label: copy.tabs.dashboard },
                    { id: 'products', label: copy.tabs.products },
                    { id: 'about', label: copy.tabs.about },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-2.5 xl:px-3 py-1.5 rounded-xl text-xs lg:text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all ${
                      activeTab === tab.id
                        ? 'bg-[#6e1c24] text-[#f6e7c5] border border-[#c9973e]/60 shadow-sm'
                        : 'text-[#dfd0b7] hover:text-white hover:bg-white/10 border border-transparent'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </nav>

              {/* Right: Live Date/Time, Locale, Sound, Test Sound, Store Settings, Logout */}
              <div className="flex items-center gap-1.5 shrink-0 order-2 xl:order-3">
                <div className="hidden 2xl:block px-2.5 py-1.5 rounded-lg bg-[#2b180d] border border-[#c9973e]/30 font-mono text-[11px] text-[#f6e7c5] tabular whitespace-nowrap">
                  {formatIndianDateTime(now)}
                </div>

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
                      onClick={() => setLocale(opt.id)}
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

                <button
                  type="button"
                  onClick={handleToggleSound}
                  className="p-2 rounded-lg bg-[#2b180d] border border-[#c9973e]/30 text-[#e6ba62] hover:bg-[#442715] transition-colors"
                  title={soundEnabled ? 'Mute sound' : 'Enable sound'}
                  aria-label="Toggle sound"
                >
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-[#a8937c]" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={!soundEnabled}
                  onClick={() => announce('test_sample')}
                  className="inline-flex items-center gap-1 p-2 2xl:px-2.5 rounded-lg bg-[#2b180d] border border-[#c9973e]/30 text-[11px] font-semibold text-[#e6ba62] hover:bg-[#442715] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  title={soundEnabled ? 'Test soundbox voice' : 'Turn sound on to test'}
                  aria-label="Test sound"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span className="hidden 2xl:inline">Test sound</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="p-2 rounded-lg bg-[#2b180d] border border-[#c9973e]/30 text-[#e6ba62] hover:bg-[#442715] transition-colors"
                  title={copy.settings}
                  aria-label="Store Settings"
                >
                  <Settings className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#f6e7c5] text-[#2b180d] text-xs font-semibold hover:bg-[#e6ba62] transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{copy.signOut}</span>
                </button>
              </div>
            </div>
          </header>

          {/* Main Workspace */}
          <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 md:px-7 py-6 no-print">
            {activeTab === 'counter' && (
              <BillingDesk
                uid={user.uid}
                store={store}
                products={products}
                customers={customers}
                bills={bills}
                todaysSales={todaysSales}
                totalUdhar={totalUdhar}
                locale={locale}
                soundEnabled={soundEnabled}
                now={now}
                onSaveBill={handleSaveBill}
                onRecordPayment={handleRecordPayment}
                onOpenLedgerForCustomer={openLedgerForCustomer}
                onLoadSamples={handleLoadSamples}
                seeding={seeding}
                onOpenAddProductForMissing={(payload) => {
                  addingFromMissingRef.current = true;
                  setRetryProductAdded(false);
                  setPendingRetryTranscript(payload.transcript);
                  setPrefillProduct({
                    name: payload.name,
                    aliases: payload.aliases,
                    unit: payload.unit,
                  });
                  setActiveTab('products');
                }}
                retryTranscript={pendingRetryTranscript}
                retryProductAdded={retryProductAdded}
                onDismissRetry={() => {
                  setPendingRetryTranscript(null);
                  setRetryProductAdded(false);
                }}
              />
            )}

            {activeTab === 'udhar' && (
              <UdharLedgerView
                uid={user.uid}
                store={store}
                customers={customers}
                bills={bills}
                locale={locale}
                initialCustomerId={ledgerFocusCustomerId}
                onAddCustomer={handleAddCustomer}
                onDeleteCustomer={handleDeleteCustomer}
                onRecordPayment={handleRecordPayment}
              />
            )}

            {activeTab === 'today' && <TodaysSummaryView store={store} bills={bills} />}

            {activeTab === 'dashboard' && (
              <DashboardView
                store={store}
                bills={bills}
                payments={payments}
                customers={customers}
                onOpenLedgerForCustomer={openLedgerForCustomer}
              />
            )}

            {activeTab === 'products' && (
              <ProductsView
                products={products}
                onAdd={handleAddProduct}
                onUpdate={handleUpdateProduct}
                onDelete={handleDeleteProduct}
                onLoadSamples={handleLoadSamples}
                seeding={seeding}
                prefillProduct={prefillProduct}
                onClearPrefill={() => setPrefillProduct(null)}
              />
            )}

            {activeTab === 'about' && (
              <AboutPage
                locale={locale}
                isSignedIn={true}
                onStartBilling={() => setActiveTab('counter')}
              />
            )}
          </main>

          <Footer locale={locale} />

          {settingsOpen && (
            <StoreSettingsModal
              store={store}
              soundEnabled={soundEnabled}
              onToggleSound={handleToggleSound}
              onClose={() => setSettingsOpen(false)}
              onSave={handleUpdateStoreSettings}
            />
          )}
        </div>
      )}

      <AnnouncerToast />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CrystalCounterApp />
    </ErrorBoundary>
  );
}
