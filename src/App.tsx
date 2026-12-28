import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  LayoutDashboard,
  Users,
  KeyRound,
  Wallet,
  Bell,
  Plus,
  X,
  UserPlus,
  Receipt,
  WifiOff,
  Lock,
  Cloud,
  CloudOff,
  Loader2,
  Settings,
} from 'lucide-react';
import type {
  AppData,
  AppSettings,
  ComputedStatus,
  MasterAccount,
  MessageTemplate,
  PaidPaymentMethod,
  ServiceDefinition,
  SettingsSubTab,
  Subscriber,
  TabId,
  TemplateKey,
  Transaction,
  TransactionPaymentMethod,
  TransactionType,
} from './types';
import {
  addDaysISO,
  buildAlerts,
  buildMasterAccountExpenseLabel,
  calculateSubscriptionAmount,
  generateFinanceCSV,
  generateSubscribersCSV,
  getTodayISO,
  mergeServices,
  renewSubscriberCalculation,
  uid,
} from './utils/logic';
import { createDemoData, createEmptyData } from './utils/seedData';
import {
  downloadTextFile,
  hasStoredAppData,
  loadAppData,
  loadCustomServices,
  saveAppData,
  saveCustomServices,
} from './utils/storage';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { AccountZoneLogo } from './components/Logo';
import { AuthScreen } from './components/AuthScreen';
import { Toast, type ToastAction, type ToastMessage } from './components/Toast';
import { PinLock } from './components/PinLock';
import { ErrorBoundary } from './components/ErrorBoundary';
import { setConfirmModalErrorHandler } from './components/ConfirmModal';
import { DashboardView } from './components/DashboardView';
import { SubscribersView } from './components/SubscribersView';
import { SubscriberModal } from './components/SubscriberModal';
import { WhatsAppModal } from './components/WhatsAppModal';
import { AccountsView } from './components/AccountsView';
import { FinancesView } from './components/FinancesView';
import { AlertsSettingsView } from './components/AlertsSettingsView';
import type { TemplatePreselectTarget } from './components/TemplatesView';
import { AlertsView } from './components/AlertsView';
import { ServiceModal } from './components/ServiceModal';
import { normalizeAppData } from './utils/normalizeAppData';
import {
  buildCloudPayload,
  canAutoUpsertToCloud,
  decideInitialCloudAction,
  fetchCloudAppData,
  isDefaultDemoData,
  supabase,
  upsertCloudAppData,
  type CloudSyncStatus,
} from './lib/supabase';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'bord', label: 'Bord', icon: LayoutDashboard },
  { id: 'abonnes', label: 'Abonnés', icon: Users },
  { id: 'comptes', label: 'Comptes', icon: KeyRound },
  { id: 'finances', label: 'Finances', icon: Wallet },
  { id: 'parametres', label: 'Paramètres', icon: Settings },
];

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cloudCheckDone, setCloudCheckDone] = useState(false);
  const [isCloudHydrated, setIsCloudHydrated] = useState(false);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const hasLocalStorageOnBootRef = useRef<boolean>(hasStoredAppData());
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [customServices, setCustomServices] = useState<ServiceDefinition[]>(() => loadCustomServices());
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<TabId>('bord');
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>('parametres');
  const [subscriberStatusFilter, setSubscriberStatusFilter] = useState<ComputedStatus | 'Tous'>('Tous');

  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscriber | null>(null);
  const [waState, setWaState] = useState<{ sub: Subscriber; templateKey: TemplateKey } | null>(null);
  const [financeAddTrigger, setFinanceAddTrigger] = useState<{ type: TransactionType; ts: number } | null>(null);
  const [templatePreselect, setTemplatePreselect] = useState<TemplatePreselectTarget | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const isOnline = useOnlineStatus();

  const dataRef = useRef(data);
  const customServicesRef = useRef(customServices);
  const isCloudHydratedRef = useRef(false);
  const hydratedUserIdRef = useRef<string | null>(null);
  const remoteRowExistsRef = useRef<boolean | null>(null);
  const lastSyncedSnapshotRef = useRef<string | null>(null);
  const checkedUserIdRef = useRef<string | null>(null);
  const syncTimerRef = useRef<number | null>(null);

  const setCloudHydrated = useCallback((value: boolean) => {
    isCloudHydratedRef.current = value;
    setIsCloudHydrated(value);
  }, []);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    customServicesRef.current = customServices;
  }, [customServices]);

  // Persist automatically in localStorage AFTER initial cloud check so demo data never pollutes a fresh device before Supabase loads
  useEffect(() => {
    if (authLoading || (session && !cloudCheckDone)) return;
    saveAppData(data);
  }, [data, authLoading, session, cloudCheckDone]);

  useEffect(() => {
    if (authLoading || (session && !cloudCheckDone)) return;
    saveCustomServices(customServices);
  }, [customServices, authLoading, session, cloudCheckDone]);

  // Supabase Auth session bootstrap & listener (never clear session spuriously while refreshing)
  useEffect(() => {
    let active = true;
    let initialResolved = false;

    const resetSessionScopedRefs = () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      hydratedUserIdRef.current = null;
      checkedUserIdRef.current = null;
      remoteRowExistsRef.current = null;
      lastSyncedSnapshotRef.current = null;
      isCloudHydratedRef.current = false;
      setIsCloudHydrated(false);
      setCloudCheckDone(false);
      setSyncStatus('idle');
      setLastSyncedAt(null);
      setIsLocked(false);
    };

    supabase.auth
      .getSession()
      .then(({ data: { session: initialSession } }) => {
        if (!active) return;
        initialResolved = true;
        setSession(initialSession ?? null);
        setAuthLoading(false);
      })
      .catch(() => {
        if (!active) return;
        initialResolved = true;
        setSession((prev) => prev ?? null);
        setAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;

      if (event === 'SIGNED_OUT') {
        setSession(null);
        resetSessionScopedRefs();
        setAuthLoading(false);
        return;
      }

      if (nextSession) {
        setSession(nextSession);
        setAuthLoading(false);
      } else if (event === 'INITIAL_SESSION' && initialResolved) {
        setSession(null);
        setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // STRICT CLOUD HYDRATION: Always SELECT from Supabase first before enabling any upsert
  useEffect(() => {
    if (!session) return;
    const userId = session.user.id;
    if (checkedUserIdRef.current === userId) return;

    let cancelled = false;
    checkedUserIdRef.current = userId;
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    setCloudHydrated(false);
    hydratedUserIdRef.current = null;
    remoteRowExistsRef.current = null;
    lastSyncedSnapshotRef.current = null;
    setCloudCheckDone(false);
    setSyncStatus('loading');

    (async () => {
      try {
        const remote = await fetchCloudAppData(userId);
        if (cancelled) return;

        const action = decideInitialCloudAction({
          remoteStatus: remote.status,
          hasStoredLocalData: hasLocalStorageOnBootRef.current,
          localData: dataRef.current,
          customServicesCount: customServicesRef.current.length,
        });

        let effectiveSettings = dataRef.current.settings;

        if (action === 'apply_remote' && remote.data) {
          const nextCustomServices =
            remote.customServices !== null ? remote.customServices : customServicesRef.current;
          effectiveSettings = remote.data.settings;
          lastSyncedSnapshotRef.current = JSON.stringify(
            buildCloudPayload(remote.data, nextCustomServices)
          );
          saveAppData(remote.data);
          setData(remote.data);
          if (remote.customServices !== null) {
            saveCustomServices(remote.customServices);
            setCustomServices(remote.customServices);
          }
          remoteRowExistsRef.current = true;
          hydratedUserIdRef.current = userId;
          setLastSyncedAt(remote.updatedAt ?? new Date().toISOString());
          setSyncStatus('synced');
          setCloudHydrated(true);
        } else if (action === 'push_local') {
          // Only push local data if Supabase genuinely returned NO row AND local data is NOT default demo data
          const pushedAt = await upsertCloudAppData(
            userId,
            dataRef.current,
            customServicesRef.current
          );
          if (cancelled) return;
          lastSyncedSnapshotRef.current = JSON.stringify(
            buildCloudPayload(dataRef.current, customServicesRef.current)
          );
          remoteRowExistsRef.current = true;
          hydratedUserIdRef.current = userId;
          setLastSyncedAt(pushedAt);
          setSyncStatus('synced');
          setCloudHydrated(true);
        } else if (action === 'keep_local_no_push') {
          // First-ever login with only demo/empty local data: DO NOT overwrite or pollute cloud
          lastSyncedSnapshotRef.current = JSON.stringify(
            buildCloudPayload(dataRef.current, customServicesRef.current)
          );
          remoteRowExistsRef.current = false;
          hydratedUserIdRef.current = userId;
          setSyncStatus('idle');
          setCloudHydrated(true);
        } else {
          // Row exists in Supabase with unexpected/invalid format: STRICTLY BLOCK upserts
          remoteRowExistsRef.current = true;
          hydratedUserIdRef.current = null;
          setCloudHydrated(false);
          setSyncStatus('error');
        }

        const shouldLock = Boolean(
          effectiveSettings.pinEnabled && /^\d{4}$/.test(effectiveSettings.pinCode)
        );
        setIsLocked(shouldLock);
        setCloudCheckDone(true);
      } catch {
        if (cancelled) return;
        // Network or server failure during SELECT: keep isCloudHydrated = false so NO upsert can run
        hydratedUserIdRef.current = null;
        remoteRowExistsRef.current = null;
        setCloudHydrated(false);
        setSyncStatus(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'error');
        const currentSettings = dataRef.current.settings;
        setIsLocked(
          Boolean(currentSettings.pinEnabled && /^\d{4}$/.test(currentSettings.pinCode))
        );
        setCloudCheckDone(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [session, setCloudHydrated]);

  // Debounced auto-sync (800ms) to public.accountzone_data — STRICTLY BLOCKED until isCloudHydrated === true
  useEffect(() => {
    const canSync = canAutoUpsertToCloud({
      hasSession: Boolean(session),
      sessionUserId: session?.user.id ?? null,
      isCloudHydrated,
      hydratedUserId: hydratedUserIdRef.current,
    });
    if (!canSync || !isCloudHydratedRef.current || !session) return;

    const currentSnapshot = JSON.stringify(buildCloudPayload(data, customServices));
    if (lastSyncedSnapshotRef.current !== null && currentSnapshot === lastSyncedSnapshotRef.current) {
      return;
    }

    // Never auto-push untouched default demo data when no cloud row exists yet (e.g. alert read status)
    if (
      remoteRowExistsRef.current === false &&
      isDefaultDemoData(data) &&
      customServices.length === 0
    ) {
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSyncStatus('offline');
      return;
    }

    setSyncStatus('syncing');
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }

    const userId = session.user.id;
    syncTimerRef.current = window.setTimeout(async () => {
      syncTimerRef.current = null;
      if (!isCloudHydratedRef.current || hydratedUserIdRef.current !== userId) return;
      try {
        const updatedAt = await upsertCloudAppData(userId, data, customServices);
        lastSyncedSnapshotRef.current = currentSnapshot;
        remoteRowExistsRef.current = true;
        setLastSyncedAt(updatedAt);
        setSyncStatus('synced');
      } catch {
        setSyncStatus(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'error');
      }
    }, 800);

    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [data, customServices, session, isCloudHydrated]);

  const services = useMemo(
    () => mergeServices(customServices, data.settings.prices),
    [customServices, data.settings.prices]
  );

  const showToast = useCallback(
    (
      text: string,
      tone: ToastMessage['tone'] = 'success',
      options?: { action?: ToastAction; durationMs?: number }
    ) => {
      const id = uid('toast');
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id, text, tone, action: options?.action });
      const duration = options?.durationMs ?? (options?.action ? 8000 : 3000);
      toastTimerRef.current = window.setTimeout(() => {
        setToast((curr) => (curr?.id === id ? null : curr));
        toastTimerRef.current = null;
      }, duration);
    },
    []
  );

  useEffect(() => {
    setConfirmModalErrorHandler((msg) => showToast(msg, 'error'));
    return () => setConfirmModalErrorHandler(null);
  }, [showToast]);

  const handleCopy = useCallback(
    async (text: string, label = 'Copié !') => {
      const safeText = typeof text === 'string' ? text : String(text ?? '');
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(safeText);
          showToast(label, 'success');
          return;
        }
      } catch {
        // Fallback below if Clipboard API is blocked (e.g. iframe / preview)
      }
      try {
        const ta = document.createElement('textarea');
        ta.value = safeText;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) {
          showToast(label, 'success');
        } else {
          showToast('Copie bloquée par le navigateur.', 'error');
        }
      } catch {
        showToast('Impossible de copier automatiquement sur cet appareil.', 'error');
      }
    },
    [showToast]
  );

  const today = getTodayISO();
  const safeReadAlertIds = useMemo(
    () => (Array.isArray(data?.readAlertIds) ? data.readAlertIds : []),
    [data?.readAlertIds]
  );
  const dismissedAlertSet = useMemo(
    () => new Set(Array.isArray(data?.dismissedAlertIds) ? data.dismissedAlertIds : []),
    [data?.dismissedAlertIds]
  );
  const alerts = useMemo(
    () => buildAlerts(data, today).filter((a) => !dismissedAlertSet.has(a.id)),
    [data, today, dismissedAlertSet]
  );
  const unreadAlertsCount = useMemo(
    () => alerts.filter((a) => !safeReadAlertIds.includes(a.id)).length,
    [alerts, safeReadAlertIds]
  );

  // Automatically mark displayed alerts as read when opening the Alertes screen
  useEffect(() => {
    if (activeTab !== 'alertes' || !cloudCheckDone || isLocked) return;
    const unreadIds = alerts
      .filter((a) => !safeReadAlertIds.includes(a.id))
      .map((a) => a.id);
    if (unreadIds.length === 0) return;

    setData((prev) => ({
      ...prev,
      readAlertIds: Array.from(
        new Set([...(Array.isArray(prev.readAlertIds) ? prev.readAlertIds : []), ...unreadIds])
      ),
    }));
  }, [activeTab, alerts, cloudCheckDone, isLocked, safeReadAlertIds]);

  // Trigger optional browser notification on open if already granted
  useEffect(() => {
    if (
      data.settings?.browserNotificationsEnabled &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      alerts.length > 0
    ) {
      const urgent = alerts.filter(
        (a) => (a.kind === 'jour_j' || a.kind === 'expire') && !safeReadAlertIds.includes(a.id)
      );
      if (urgent.length > 0 && !sessionStorage.getItem('az_notif_shown')) {
        sessionStorage.setItem('az_notif_shown', '1');
        try {
          new Notification('AccountZone Manager', {
            body: `${urgent.length} abonnement${urgent.length > 1 ? 's' : ''} à relancer aujourd'hui.`,
            icon: '/pwa-192x192.png',
          });
        } catch {
          // Ignore environments disallowing Notification constructor
        }
      }
    }
  }, [alerts, safeReadAlertIds, data.settings?.browserNotificationsEnabled]);

  const handleNavigate = (tab: TabId, opts?: { statusFilter?: ComputedStatus | 'Tous' }) => {
    setActiveTab(tab);
    if (opts?.statusFilter) {
      setSubscriberStatusFilter(opts.statusFilter);
    }
    if (tab === 'parametres') {
      setSettingsSubTab('parametres');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenTemplatesForSubscriber = useCallback(
    (sub: Subscriber, templateKey: TemplateKey = 'bienvenue') => {
      setTemplatePreselect({ subscriberId: sub.id, templateKey, ts: Date.now() });
      setActiveTab('parametres');
      setSettingsSubTab('modeles');
    },
    []
  );

  // Subscribers handlers
  const handleSaveSubscriber = (
    sub: Subscriber,
    options: { creditSponsorId?: string; isNew: boolean }
  ) => {
    const durationMonths =
      typeof sub.durationMonths === 'number' && Number.isFinite(sub.durationMonths) && sub.durationMonths >= 1
        ? Math.round(sub.durationMonths)
        : 1;
    const normalizedSub: Subscriber = { ...sub, durationMonths };

    setData((prev) => {
      let nextSubs = options.isNew
        ? [normalizedSub, ...prev.subscribers]
        : prev.subscribers.map((s) => (s.id === normalizedSub.id ? normalizedSub : s));

      if (options.creditSponsorId) {
        nextSubs = nextSubs.map((s) => {
          if (s.id !== options.creditSponsorId) return s;
          const sponsorMonths =
            typeof s.durationMonths === 'number' && s.durationMonths >= 1 ? s.durationMonths : 1;
          return {
            ...s,
            hasReferralBonus: true,
            amount: calculateSubscriptionAmount(s.platform, true, prev.settings, sponsorMonths),
          };
        });
      }

      let nextTxs = prev.transactions;
      if (
        options.isNew &&
        normalizedSub.paymentStatus === 'Payé' &&
        normalizedSub.paymentMethod !== 'En attente'
      ) {
        const durationSuffix = durationMonths > 1 ? ` (${durationMonths} mois)` : '';
        const tx: Transaction = {
          id: uid('tx'),
          type: 'recette',
          label: `Abonnement ${normalizedSub.platform}${durationSuffix} — ${normalizedSub.fullName}`,
          amount: normalizedSub.amount,
          date: normalizedSub.startDate,
          paymentMethod: normalizedSub.paymentMethod,
          category: 'Abonnement',
          subscriberId: normalizedSub.id,
          masterAccountId: normalizedSub.masterAccountId,
          platform: normalizedSub.platform,
        };
        nextTxs = [tx, ...prev.transactions];
      }

      return { ...prev, subscribers: nextSubs, transactions: nextTxs };
    });

    const msg = options.creditSponsorId
      ? `Abonné enregistré & bonus -${data.settings.referralDiscount} F crédité au parrain !`
      : options.isNew
        ? 'Nouvel abonné ajouté !'
        : 'Fiche abonné mise à jour !';

    showToast(msg, 'success', {
      durationMs: 8000,
      action: {
        label: 'Envoyer ses infos (/bienvenue)',
        onClick: () => handleOpenTemplatesForSubscriber(normalizedSub, 'bienvenue'),
      },
    });
  };

  const handleDeleteSubscriber = (sub: Subscriber) => {
    setData((prev) => ({
      ...prev,
      subscribers: prev.subscribers.filter((s) => s.id !== sub.id),
    }));
    showToast(`${sub.fullName} supprimé.`, 'info');
  };

  const handleRenewSubscriber = (
    sub: Subscriber,
    paymentMethod: PaidPaymentMethod,
    durationMonths?: number
  ) => {
    const effectiveMonths =
      typeof durationMonths === 'number' && Number.isFinite(durationMonths) && durationMonths >= 1
        ? Math.round(durationMonths)
        : typeof sub.durationMonths === 'number' && sub.durationMonths >= 1
          ? Math.round(sub.durationMonths)
          : 1;
    setData((prev) => {
      const { updatedSubscriber, transaction } = renewSubscriberCalculation(
        sub,
        prev.settings,
        paymentMethod,
        getTodayISO(),
        effectiveMonths
      );
      return {
        ...prev,
        subscribers: prev.subscribers.map((s) => (s.id === sub.id ? updatedSubscriber : s)),
        transactions: [transaction, ...prev.transactions],
      };
    });
    showToast(`Abonnement renouvelé (+${effectiveMonths} mois) !`);
  };

  const handleMarkPaid = (sub: Subscriber, paymentMethod: PaidPaymentMethod) => {
    setData((prev) => {
      const todayISO = getTodayISO();
      const effectiveMonths =
        typeof sub.durationMonths === 'number' && Number.isFinite(sub.durationMonths) && sub.durationMonths >= 1
          ? Math.round(sub.durationMonths)
          : 1;
      const durationSuffix = effectiveMonths > 1 ? ` (${effectiveMonths} mois)` : '';
      const tx: Transaction = {
        id: uid('tx'),
        type: 'recette',
        label: `Paiement ${sub.platform}${durationSuffix} — ${sub.fullName}`,
        amount: sub.amount,
        date: todayISO,
        paymentMethod,
        category: 'Abonnement',
        subscriberId: sub.id,
        masterAccountId: sub.masterAccountId,
        platform: sub.platform,
      };
      const nextRegularAmount = sub.hasReferralBonus
        ? calculateSubscriptionAmount(
            sub.platform,
            false,
            prev.settings,
            effectiveMonths,
            sub.customAmount
          )
        : sub.amount;
      const updated: Subscriber = {
        ...sub,
        durationMonths: effectiveMonths,
        paymentStatus: 'Payé',
        paymentMethod,
        hasReferralBonus: false,
        amount: nextRegularAmount,
      };
      return {
        ...prev,
        subscribers: prev.subscribers.map((s) => (s.id === sub.id ? updated : s)),
        transactions: [tx, ...prev.transactions],
      };
    });
    showToast(`Paiement validé pour ${sub.fullName} !`);
  };

  const handleTogglePause = (sub: Subscriber) => {
    const isPaused = sub.paymentStatus === 'En pause';
    setData((prev) => ({
      ...prev,
      subscribers: prev.subscribers.map((s) =>
        s.id === sub.id
          ? {
              ...s,
              paymentStatus: isPaused ? 'Payé' : 'En pause',
              paymentMethod: isPaused && s.paymentMethod === 'En attente' ? 'Wave' : s.paymentMethod,
            }
          : s
      ),
    }));
    showToast(isPaused ? `${sub.fullName} réactivé.` : `${sub.fullName} mis en pause.`, 'info');
  };

  // Master Accounts handlers
  const handleSaveAccount = (
    account: MasterAccount,
    isNew: boolean,
    options?: { autoExpense: boolean; paymentMethod: TransactionPaymentMethod }
  ) => {
    const shouldCreateExpense =
      isNew && Boolean(options?.autoExpense) && account.monthlyCost > 0;

    setData((prev) => {
      const nextAccounts = isNew
        ? [account, ...prev.masterAccounts]
        : prev.masterAccounts.map((a) => (a.id === account.id ? account : a));

      let nextTxs = prev.transactions;
      if (shouldCreateExpense) {
        const tx: Transaction = {
          id: uid('tx'),
          type: 'depense',
          label: buildMasterAccountExpenseLabel(account.label, account.platform),
          amount: account.monthlyCost,
          date: getTodayISO(),
          paymentMethod: options?.paymentMethod ?? 'Wave',
          category: 'Achat/Renouvellement Comptes',
          masterAccountId: account.id,
          platform: account.platform,
        };
        nextTxs = [tx, ...prev.transactions];
      }

      return {
        ...prev,
        masterAccounts: nextAccounts,
        transactions: nextTxs,
      };
    });

    showToast(
      shouldCreateExpense
        ? 'Compte créé et dépense enregistrée dans Finances !'
        : isNew
          ? 'Compte maître ajouté !'
          : 'Compte maître mis à jour !'
    );
  };

  const handleDeleteAccount = (account: MasterAccount) => {
    setData((prev) => ({
      ...prev,
      masterAccounts: prev.masterAccounts.filter((a) => a.id !== account.id),
      subscribers: prev.subscribers.map((s) =>
        s.masterAccountId === account.id ? { ...s, masterAccountId: '' } : s
      ),
    }));
    showToast(`${account.label} supprimé.`, 'info');
  };

  const handleRenewSupplier = (account: MasterAccount, paymentMethod: TransactionPaymentMethod) => {
    const todayISO = getTodayISO();
    const tx: Transaction = {
      id: uid('tx'),
      type: 'depense',
      label: `Renouvellement ${buildMasterAccountExpenseLabel(account.label, account.platform)}`,
      amount: account.monthlyCost,
      date: todayISO,
      paymentMethod,
      category: 'Achat/Renouvellement Comptes',
      masterAccountId: account.id,
      platform: account.platform,
    };
    setData((prev) => ({
      ...prev,
      masterAccounts: prev.masterAccounts.map((a) =>
        a.id === account.id
          ? { ...a, renewalDate: addDaysISO(a.renewalDate < todayISO ? todayISO : a.renewalDate, 30) }
          : a
      ),
      transactions: [tx, ...prev.transactions],
    }));
    showToast(`Renouvellement fournisseur enregistré dans Dépenses !`);
  };

  // Finance handlers
  const handleSaveTransaction = (tx: Transaction, isNew: boolean) => {
    setData((prev) => ({
      ...prev,
      transactions: isNew
        ? [tx, ...prev.transactions]
        : prev.transactions.map((t) => (t.id === tx.id ? tx : t)),
    }));
    showToast(isNew ? 'Transaction enregistrée !' : 'Transaction modifiée !');
  };

  const handleDeleteTransaction = (tx: Transaction) => {
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== tx.id),
    }));
    showToast('Transaction supprimée.', 'info');
  };

  // Templates & Settings handlers
  const handleUpdateTemplates = (templates: MessageTemplate[], toastText?: string) => {
    setData((prev) => ({ ...prev, templates }));
    showToast(toastText ?? 'Modèle WhatsApp sauvegardé !');
  };

  const handleUpdateSettings = (settings: AppSettings) => {
    setData((prev) => ({ ...prev, settings }));
    showToast('Paramètres enregistrés !');
  };

  const handleExportJSON = () => {
    const filename = `accountzone-sauvegarde-${getTodayISO()}.json`;
    downloadTextFile(filename, JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
    showToast('Sauvegarde téléchargée (.json) !');
  };

  const handleImportData = (valid: AppData) => {
    setData(normalizeAppData(valid));
    showToast('Sauvegarde restaurée avec succès !');
  };

  const handleExportSubscribersCSV = () => {
    const csv = generateSubscribersCSV(
      data.subscribers,
      data.masterAccounts,
      getTodayISO(),
      data.settings.alertThresholdDays
    );
    downloadTextFile(
      `accountzone-abonnes-${getTodayISO()}.csv`,
      '\uFEFF' + csv,
      'text/csv;charset=utf-8'
    );
    showToast('Liste des abonnés exportée (CSV) !');
  };

  const handleExportFinanceCSV = () => {
    const csv = generateFinanceCSV(data.transactions);
    downloadTextFile(
      `accountzone-finances-${getTodayISO()}.csv`,
      '\uFEFF' + csv,
      'text/csv;charset=utf-8'
    );
    showToast('Bilan financier exporté (CSV) !');
  };

  const handleRequestBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Notifications système non supportées.', 'error');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setData((prev) => ({
        ...prev,
        settings: { ...prev.settings, browserNotificationsEnabled: true },
      }));
      showToast('Notifications activées sur cet appareil !');
    } else {
      showToast('Permission refusée. Le centre interne reste actif.', 'info');
    }
  };

  const handleMarkAlertRead = (alertId: string) => {
    setData((prev) => {
      if ((prev.readAlertIds ?? []).includes(alertId)) return prev;
      return {
        ...prev,
        readAlertIds: [...(prev.readAlertIds ?? []), alertId],
      };
    });
  };

  const handleMarkAllRead = () => {
    setData((prev) => ({
      ...prev,
      readAlertIds: Array.from(new Set([...(prev.readAlertIds ?? []), ...alerts.map((a) => a.id)])),
    }));
    showToast('Toutes les alertes marquées comme lues.', 'info');
  };

  const handleDismissAlert = (alertId: string) => {
    setData((prev) => ({
      ...prev,
      readAlertIds: Array.from(new Set([...(prev.readAlertIds ?? []), alertId])),
      dismissedAlertIds: Array.from(new Set([...(prev.dismissedAlertIds ?? []), alertId])),
    }));
    showToast('Notification supprimée.', 'info');
  };

  const handleDismissAllRead = (alertIds: string[]) => {
    if (alertIds.length === 0) return;
    setData((prev) => ({
      ...prev,
      dismissedAlertIds: Array.from(new Set([...(prev.dismissedAlertIds ?? []), ...alertIds])),
    }));
    showToast('Notifications lues supprimées.', 'info');
  };

  const handleAddService = (service: ServiceDefinition) => {
    setCustomServices((prev) => [...prev, service]);
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        prices: {
          ...prev.settings.prices,
          [service.name]: service.defaultPrice,
        },
      },
    }));
    showToast(`Service « ${service.name} » ajouté !`);
  };

  const handleDeleteService = (service: ServiceDefinition) => {
    if (service.isDefault) return;
    setCustomServices((prev) => prev.filter((s) => s.id !== service.id));
    showToast(`Service « ${service.name} » retiré.`, 'info');
  };

  const handlePullFromCloud = useCallback(async () => {
    if (!session) return;
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSyncStatus('offline');
      showToast('Impossible de récupérer les données hors ligne.', 'error');
      return;
    }

    setSyncStatus('loading');
    try {
      const remote = await fetchCloudAppData(session.user.id);
      if (remote.status === 'found' && remote.data) {
        const nextCustomServices =
          remote.customServices !== null ? remote.customServices : customServicesRef.current;
        lastSyncedSnapshotRef.current = JSON.stringify(
          buildCloudPayload(remote.data, nextCustomServices)
        );
        saveAppData(remote.data);
        setData(remote.data);
        if (remote.customServices !== null) {
          saveCustomServices(remote.customServices);
          setCustomServices(remote.customServices);
        }
        remoteRowExistsRef.current = true;
        hydratedUserIdRef.current = session.user.id;
        setCloudHydrated(true);
        setLastSyncedAt(remote.updatedAt ?? new Date().toISOString());
        setSyncStatus('synced');
        showToast('Données récupérées depuis le Cloud !');
      } else if (remote.status === 'missing') {
        lastSyncedSnapshotRef.current = JSON.stringify(
          buildCloudPayload(dataRef.current, customServicesRef.current)
        );
        remoteRowExistsRef.current = false;
        hydratedUserIdRef.current = session.user.id;
        setCloudHydrated(true);
        setSyncStatus('idle');
        showToast('Aucune sauvegarde trouvée dans le Cloud pour ce compte.', 'info');
      } else {
        remoteRowExistsRef.current = true;
        hydratedUserIdRef.current = null;
        setCloudHydrated(false);
        setSyncStatus('error');
        showToast('Données cloud existantes illisibles. Rien n’a été écrasé.', 'error');
      }
    } catch {
      setSyncStatus(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'error');
      showToast('Impossible de récupérer les données depuis le Cloud.', 'error');
    }
  }, [session, setCloudHydrated, showToast]);

  const handlePushToCloud = useCallback(async () => {
    if (!session) return;
    if (!isCloudHydratedRef.current || hydratedUserIdRef.current !== session.user.id) {
      showToast('Envoi bloqué : récupérez d’abord vos données depuis le Cloud.', 'error');
      return;
    }
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSyncStatus('offline');
      showToast('Impossible de sauvegarder hors ligne.', 'error');
      return;
    }

    setSyncStatus('syncing');
    try {
      const snapshot = JSON.stringify(
        buildCloudPayload(dataRef.current, customServicesRef.current)
      );
      const updatedAt = await upsertCloudAppData(
        session.user.id,
        dataRef.current,
        customServicesRef.current
      );
      lastSyncedSnapshotRef.current = snapshot;
      remoteRowExistsRef.current = true;
      setLastSyncedAt(updatedAt);
      setSyncStatus('synced');
      showToast('Données sauvegardées vers le Cloud !');
    } catch {
      setSyncStatus(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'error');
      showToast('Échec de la sauvegarde vers le Cloud.', 'error');
    }
  }, [session, showToast]);

  const handleSignOut = useCallback(async () => {
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    await supabase.auth.signOut();
    showToast('Session déconnectée.', 'info');
  }, [showToast]);

  // 1. Auth session bootstrap loading screen
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0B1320] text-white flex flex-col items-center justify-center px-6">
        <div className="rounded-full shadow-[0_0_28px_rgba(242,201,76,0.18)]">
          <AccountZoneLogo size={76} showText={false} />
        </div>
        <Loader2 className="mt-5 w-6 h-6 text-[#F2C94C] animate-spin" />
        <p className="mt-3 text-sm text-[#94A3B8]">Chargement de votre espace sécurisé...</p>
      </div>
    );
  }

  // 2. Strictly private Supabase Login screen (no signup)
  if (!session) {
    return <AuthScreen />;
  }

  // 3. Initial cloud SELECT before entering the workspace or PIN check
  if (!cloudCheckDone) {
    return (
      <div className="min-h-screen bg-[#0B1320] text-white flex flex-col items-center justify-center px-6">
        <div className="rounded-full shadow-[0_0_28px_rgba(242,201,76,0.18)]">
          <AccountZoneLogo size={76} showText={false} />
        </div>
        <Loader2 className="mt-5 w-6 h-6 text-[#F2C94C] animate-spin" />
        <p className="mt-3 text-sm text-[#94A3B8]">Chargement de vos données cloud...</p>
      </div>
    );
  }

  // 4. Optional 4-digit PIN lock AFTER Supabase session
  if (isLocked) {
    return <PinLock expectedPin={data.settings.pinCode} onUnlock={() => setIsLocked(false)} />;
  }

  const syncLabel =
    !isCloudHydrated && syncStatus !== 'loading'
      ? syncStatus === 'offline'
        ? 'Hors ligne (envoi bloqué)'
        : 'Cloud non chargé'
      : syncStatus === 'synced'
        ? 'Cloud synchronisé'
        : syncStatus === 'syncing'
          ? 'Sauvegarde...'
          : syncStatus === 'loading'
            ? 'Chargement...'
            : syncStatus === 'offline'
              ? 'Hors ligne'
              : syncStatus === 'idle'
                ? 'Prêt (local)'
                : 'Erreur cloud';

  const syncColorClass =
    !isCloudHydrated && syncStatus !== 'loading'
      ? 'text-[#EAB308]'
      : syncStatus === 'synced'
        ? 'text-[#22C55E]'
        : syncStatus === 'syncing' || syncStatus === 'loading'
          ? 'text-[#F2C94C]'
          : syncStatus === 'idle'
            ? 'text-[#94A3B8]'
            : 'text-[#EAB308]';

  return (
    <div className="min-h-screen bg-[#0B1320] text-white flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 lg:left-0 bg-[#131F33] border-r border-[#243656] z-30">
        <div className="h-16 px-5 flex items-center border-b border-[#243656]">
          <AccountZoneLogo size={34} subtitle="Manager" />
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Navigation principale">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`w-full h-11 px-3.5 rounded-xl flex items-center justify-between text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[#F2C94C] text-[#0B1320]'
                    : 'text-[#94A3B8] hover:text-white hover:bg-[#1A2942]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  {label}
                </span>
                {id === 'alertes' && unreadAlertsCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                      active ? 'bg-[#0B1320] text-[#F2C94C]' : 'bg-[#EF4444] text-white'
                    }`}
                  >
                    {unreadAlertsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#243656] space-y-2.5">
          <button
            type="button"
            onClick={() => setQuickSheetOpen(true)}
            className="w-full h-11 rounded-xl az-gold-gradient text-xs font-bold text-[#0B1320] flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            Action rapide
          </button>
          {data.settings.pinEnabled && (
            <button
              type="button"
              onClick={() => setIsLocked(true)}
              className="w-full h-9 rounded-xl bg-[#0B1320] border border-[#243656] text-xs font-semibold text-[#94A3B8] hover:text-white flex items-center justify-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              Verrouiller
            </button>
          )}
          <div className={`flex items-center justify-center gap-1.5 text-[11px] font-medium ${syncColorClass}`}>
            {syncStatus === 'syncing' || syncStatus === 'loading' ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : syncStatus === 'offline' || syncStatus === 'error' ? (
              <CloudOff className="w-3 h-3" />
            ) : (
              <Cloud className="w-3 h-3" />
            )}
            <span>{syncLabel}</span>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-60 flex flex-col min-h-screen">
        {/* Sticky Top Header (56px compact mobile height) */}
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-8 bg-[#0B1320]/88 backdrop-blur-md border-b border-[#243656] flex items-center justify-between gap-3 pt-safe">
          <div className="lg:hidden flex items-center gap-2 min-w-0">
            <AccountZoneLogo size={30} />
          </div>
          <div className="hidden lg:flex items-center gap-2 text-sm font-semibold text-[#94A3B8]">
            <span>Gestion streaming &amp; cloud sécurisé</span>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#131F33] border border-[#243656] ${syncColorClass}`}>
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  syncStatus === 'synced'
                    ? 'bg-[#22C55E]'
                    : syncStatus === 'syncing' || syncStatus === 'loading'
                      ? 'bg-[#F2C94C] animate-pulse'
                      : 'bg-[#EAB308]'
                }`}
              />
              {syncLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Compact mobile cloud sync indicator */}
            <span
              title={syncLabel}
              aria-label={syncLabel}
              className={`lg:hidden inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#131F33] border border-[#243656] text-[10px] font-semibold whitespace-nowrap ${syncColorClass}`}
            >
              {syncStatus === 'syncing' || syncStatus === 'loading' ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : syncStatus === 'offline' || syncStatus === 'error' ? (
                <CloudOff className="w-3 h-3" />
              ) : (
                <Cloud className="w-3 h-3" />
              )}
              <span className="hidden sm:inline">{syncLabel}</span>
            </span>
            <button
              type="button"
              onClick={() => handleNavigate('alertes')}
              aria-label={`Alertes (${unreadAlertsCount} non lues)`}
              className={`relative w-10 h-10 rounded-xl border flex items-center justify-center transition-colors ${
                activeTab === 'alertes'
                  ? 'bg-[#F2C94C]/15 border-[#F2C94C] text-[#F2C94C]'
                  : 'bg-[#131F33] border-[#243656] text-[#94A3B8] hover:text-white'
              }`}
            >
              <Bell className="w-5 h-5" />
              {unreadAlertsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-[10px] font-mono font-bold text-white flex items-center justify-center">
                  {unreadAlertsCount > 9 ? '9+' : unreadAlertsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setQuickSheetOpen(true)}
              aria-label="Ajout rapide"
              className="w-10 h-10 rounded-xl az-gold-gradient text-[#0B1320] flex items-center justify-center hover:opacity-95 active:scale-95 transition-all"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
            </button>
          </div>
        </header>

        {/* Scrollable Content wrapped in anti-blank-screen ErrorBoundary */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 lg:px-8 pt-5 pb-24 lg:pb-10">
          <ErrorBoundary
            resetKey={activeTab}
            onGoHome={() => {
              setActiveTab('bord');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
          {activeTab === 'bord' && (
            <DashboardView
              data={data}
              services={services}
              onNavigate={handleNavigate}
              onQuickAddSubscriber={() => {
                setEditingSub(null);
                setSubModalOpen(true);
              }}
            />
          )}

          {activeTab === 'abonnes' && (
            <SubscribersView
              subscribers={data.subscribers}
              masterAccounts={data.masterAccounts}
              settings={data.settings}
              services={services}
              statusFilter={subscriberStatusFilter}
              onStatusFilterChange={setSubscriberStatusFilter}
              onAdd={() => {
                setEditingSub(null);
                setSubModalOpen(true);
              }}
              onOpenNewService={() => setServiceModalOpen(true)}
              onEdit={(sub) => {
                setEditingSub(sub);
                setSubModalOpen(true);
              }}
              onDelete={handleDeleteSubscriber}
              onRenew={handleRenewSubscriber}
              onMarkPaid={handleMarkPaid}
              onTogglePause={handleTogglePause}
              onOpenWhatsApp={(sub, templateKey = 'bienvenue') =>
                setWaState({ sub, templateKey })
              }
              onOpenTemplatesForSubscriber={handleOpenTemplatesForSubscriber}
            />
          )}

          {activeTab === 'comptes' && (
            <AccountsView
              masterAccounts={data.masterAccounts}
              subscribers={data.subscribers}
              settings={data.settings}
              services={services}
              onSaveAccount={handleSaveAccount}
              onDeleteAccount={handleDeleteAccount}
              onRenewSupplier={handleRenewSupplier}
              onCopy={handleCopy}
            />
          )}

          {activeTab === 'finances' && (
            <FinancesView
              transactions={data.transactions}
              onSaveTransaction={handleSaveTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              externalAddTrigger={financeAddTrigger}
            />
          )}

          {activeTab === 'alertes' && (
            <AlertsView
              data={data}
              onMarkAlertRead={handleMarkAlertRead}
              onMarkAllRead={handleMarkAllRead}
              onDismissAlert={handleDismissAlert}
              onDismissAllRead={handleDismissAllRead}
              onRenewSubscriber={handleRenewSubscriber}
              onMarkPaid={handleMarkPaid}
              onTogglePause={handleTogglePause}
              onOpenWhatsApp={(sub, templateKey = 'rappel_jour_j') =>
                setWaState({ sub, templateKey })
              }
              onCopy={handleCopy}
              onRequestBrowserNotifications={handleRequestBrowserNotifications}
            />
          )}

          {activeTab === 'parametres' && (
            <AlertsSettingsView
              data={data}
              services={services}
              subTab={settingsSubTab}
              onSubTabChange={setSettingsSubTab}
              onOpenNewService={() => setServiceModalOpen(true)}
              onDeleteService={handleDeleteService}
              onUpdateTemplates={handleUpdateTemplates}
              onUpdateSettings={handleUpdateSettings}
              onExportJSON={handleExportJSON}
              onImportData={handleImportData}
              onExportSubscribersCSV={handleExportSubscribersCSV}
              onExportFinanceCSV={handleExportFinanceCSV}
              onResetEmpty={() => {
                setData(normalizeAppData(createEmptyData()));
                showToast('Toutes les données ont été réinitialisées.', 'info');
              }}
              onRestoreDemo={() => {
                setData(normalizeAppData(createDemoData()));
                showToast('Données de démonstration restaurées !');
              }}
              onLockNow={() => setIsLocked(true)}
              userEmail={session.user.email ?? null}
              userId={session.user.id}
              syncStatus={syncStatus}
              isCloudHydrated={isCloudHydrated}
              lastSyncedAt={lastSyncedAt}
              onPullFromCloud={handlePullFromCloud}
              onPushToCloud={handlePushToCloud}
              onSignOut={handleSignOut}
              onCopy={handleCopy}
              onShowToast={showToast}
              templatePreselect={templatePreselect}
              onTemplatePreselectHandled={() => setTemplatePreselect(null)}
            />
          )}
          </ErrorBoundary>
        </main>
      </div>

      {/* Fixed Bottom Navigation (Mobile/Tablet only, 64px height) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-[#131F33]/92 backdrop-blur-md border-t border-[#243656] grid grid-cols-5"
        aria-label="Navigation mobile"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNavigate(id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                active ? 'text-[#F2C94C]' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <span className="relative">
                <Icon className="w-5 h-5" />
                {id === 'alertes' && unreadAlertsCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-[9px] font-mono font-bold text-white flex items-center justify-center">
                    {unreadAlertsCount > 9 ? '9+' : unreadAlertsCount}
                  </span>
                )}
              </span>
              <span className="whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Quick Action Sheet (+) */}
      {quickSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4 animate-az-fade-in"
          role="dialog"
          aria-modal="true"
          onClick={() => setQuickSheetOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#131F33] border border-[#243656] p-5 space-y-3 animate-az-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-base font-bold text-white">Action rapide</h2>
              <button
                type="button"
                onClick={() => setQuickSheetOpen(false)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-lg bg-[#0B1320] flex items-center justify-center text-[#94A3B8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setQuickSheetOpen(false);
                setEditingSub(null);
                setSubModalOpen(true);
              }}
              className="w-full h-14 px-4 rounded-xl bg-[#0B1320] border border-[#243656] hover:border-[#F2C94C]/50 flex items-center gap-3 text-left transition-colors"
            >
              <div className="w-10 h-10 rounded-xl bg-[#F2C94C]/15 flex items-center justify-center shrink-0">
                <UserPlus className="w-5 h-5 text-[#F2C94C]" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Nouvel abonné</p>
                <p className="text-xs text-[#94A3B8]">Netflix, Prime Video ou Crunchyroll</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickSheetOpen(false);
                setActiveTab('finances');
                setFinanceAddTrigger({ type: 'depense', ts: Date.now() });
              }}
              className="w-full h-14 px-4 rounded-xl bg-[#0B1320] border border-[#243656] hover:border-[#EF4444]/50 flex items-center gap-3 text-left transition-colors"
            >
              <div className="w-10 h-10 rounded-xl bg-[#EF4444]/15 flex items-center justify-center shrink-0">
                <Receipt className="w-5 h-5 text-[#EF4444]" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Ajouter une dépense</p>
                <p className="text-xs text-[#94A3B8]">Comptes, internet, publicité, frais</p>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      <SubscriberModal
        isOpen={subModalOpen}
        editing={editingSub}
        subscribers={data.subscribers}
        masterAccounts={data.masterAccounts}
        settings={data.settings}
        services={services}
        onClose={() => {
          setSubModalOpen(false);
          setEditingSub(null);
        }}
        onSave={handleSaveSubscriber}
      />

      <ServiceModal
        isOpen={serviceModalOpen}
        existingServices={services}
        onClose={() => setServiceModalOpen(false)}
        onAdd={handleAddService}
      />

      <WhatsAppModal
        subscriber={waState?.sub ?? null}
        templates={data.templates}
        settings={data.settings}
        masterAccounts={data.masterAccounts}
        defaultTemplateKey={waState?.templateKey}
        onClose={() => setWaState(null)}
        onCopy={handleCopy}
        onShowToast={showToast}
      />

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-20 lg:bottom-5 left-4 z-50 flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#EAB308] text-[#0B1320] text-xs font-bold shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          Mode hors ligne — Données locales actives
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
