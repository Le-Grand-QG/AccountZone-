import { useCallback, useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import type {
  AlertsSubTab,
  AppData,
  AppSettings,
  ComputedStatus,
  MasterAccount,
  MessageTemplate,
  PaidPaymentMethod,
  Subscriber,
  TabId,
  TemplateKey,
  Transaction,
  TransactionType,
} from './types';
import {
  addDaysISO,
  buildAlerts,
  calculateSubscriptionAmount,
  generateFinanceCSV,
  generateSubscribersCSV,
  getTodayISO,
  renewSubscriberCalculation,
  uid,
  validateImportedData,
} from './utils/logic';
import { createDemoData, createEmptyData } from './utils/seedData';
import { downloadTextFile, loadAppData, saveAppData } from './utils/storage';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { AccountZoneLogo } from './components/Logo';
import { Toast, type ToastMessage } from './components/Toast';
import { PinLock } from './components/PinLock';
import { DashboardView } from './components/DashboardView';
import { SubscribersView } from './components/SubscribersView';
import { SubscriberModal } from './components/SubscriberModal';
import { WhatsAppModal } from './components/WhatsAppModal';
import { AccountsView } from './components/AccountsView';
import { FinancesView } from './components/FinancesView';
import { AlertsSettingsView } from './components/AlertsSettingsView';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'bord', label: 'Bord', icon: LayoutDashboard },
  { id: 'abonnes', label: 'Abonnés', icon: Users },
  { id: 'comptes', label: 'Comptes', icon: KeyRound },
  { id: 'finances', label: 'Finances', icon: Wallet },
  { id: 'alertes', label: 'Alertes', icon: Bell },
];

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const initial = loadAppData();
    return Boolean(initial.settings.pinEnabled && /^\d{4}$/.test(initial.settings.pinCode));
  });
  const [activeTab, setActiveTab] = useState<TabId>('bord');
  const [alertsSubTab, setAlertsSubTab] = useState<AlertsSubTab>('notifications');
  const [subscriberStatusFilter, setSubscriberStatusFilter] = useState<ComputedStatus | 'Tous'>('Tous');

  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscriber | null>(null);
  const [waState, setWaState] = useState<{ sub: Subscriber; templateKey: TemplateKey } | null>(null);
  const [financeAddTrigger, setFinanceAddTrigger] = useState<{ type: TransactionType; ts: number } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const isOnline = useOnlineStatus();

  // Persist automatically on every state change
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = uid('toast');
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3000);
  }, []);

  const handleCopy = useCallback(
    async (text: string, label = 'Copié !') => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(label, 'success');
      } catch {
        // Fallback copy method
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast(label, 'success');
      }
    },
    [showToast]
  );

  const today = getTodayISO();
  const alerts = useMemo(() => buildAlerts(data, today), [data, today]);
  const unreadAlertsCount = useMemo(
    () => alerts.filter((a) => !data.readAlertIds.includes(a.id)).length,
    [alerts, data.readAlertIds]
  );

  // Trigger optional browser notification on open if already granted
  useEffect(() => {
    if (
      data.settings.browserNotificationsEnabled &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      alerts.length > 0
    ) {
      const urgent = alerts.filter((a) => a.kind === 'jour_j' || a.kind === 'expire');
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
  }, [alerts, data.settings.browserNotificationsEnabled]);

  const handleNavigate = (tab: TabId, opts?: { statusFilter?: ComputedStatus | 'Tous' }) => {
    setActiveTab(tab);
    if (opts?.statusFilter) {
      setSubscriberStatusFilter(opts.statusFilter);
    }
    if (tab === 'alertes') {
      setAlertsSubTab('notifications');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Subscribers handlers
  const handleSaveSubscriber = (
    sub: Subscriber,
    options: { creditSponsorId?: string; isNew: boolean }
  ) => {
    setData((prev) => {
      let nextSubs = options.isNew
        ? [sub, ...prev.subscribers]
        : prev.subscribers.map((s) => (s.id === sub.id ? sub : s));

      if (options.creditSponsorId) {
        nextSubs = nextSubs.map((s) => {
          if (s.id !== options.creditSponsorId) return s;
          return {
            ...s,
            hasReferralBonus: true,
            amount: calculateSubscriptionAmount(s.platform, true, prev.settings),
          };
        });
      }

      let nextTxs = prev.transactions;
      if (options.isNew && sub.paymentStatus === 'Payé' && sub.paymentMethod !== 'En attente') {
        const tx: Transaction = {
          id: uid('tx'),
          type: 'recette',
          label: `Abonnement ${sub.platform} — ${sub.fullName}`,
          amount: sub.amount,
          date: sub.startDate,
          paymentMethod: sub.paymentMethod,
          category: 'Abonnement',
          subscriberId: sub.id,
          masterAccountId: sub.masterAccountId,
          platform: sub.platform,
        };
        nextTxs = [tx, ...prev.transactions];
      }

      return { ...prev, subscribers: nextSubs, transactions: nextTxs };
    });

    if (options.creditSponsorId) {
      showToast(`Abonné enregistré & bonus -${data.settings.referralDiscount} F crédité au parrain !`);
    } else {
      showToast(options.isNew ? 'Nouvel abonné ajouté !' : 'Fiche abonné mise à jour !');
    }
  };

  const handleDeleteSubscriber = (sub: Subscriber) => {
    setData((prev) => ({
      ...prev,
      subscribers: prev.subscribers.filter((s) => s.id !== sub.id),
    }));
    showToast(`${sub.fullName} supprimé.`, 'info');
  };

  const handleRenewSubscriber = (sub: Subscriber, paymentMethod: PaidPaymentMethod) => {
    setData((prev) => {
      const { updatedSubscriber, transaction } = renewSubscriberCalculation(
        sub,
        prev.settings,
        paymentMethod,
        getTodayISO()
      );
      return {
        ...prev,
        subscribers: prev.subscribers.map((s) => (s.id === sub.id ? updatedSubscriber : s)),
        transactions: [transaction, ...prev.transactions],
      };
    });
    showToast(`Abonnement renouvelé +${data.settings.defaultDurationDays}j !`);
  };

  const handleMarkPaid = (sub: Subscriber, paymentMethod: PaidPaymentMethod) => {
    setData((prev) => {
      const todayISO = getTodayISO();
      const tx: Transaction = {
        id: uid('tx'),
        type: 'recette',
        label: `Paiement ${sub.platform} — ${sub.fullName}`,
        amount: sub.amount,
        date: todayISO,
        paymentMethod,
        category: 'Abonnement',
        subscriberId: sub.id,
        masterAccountId: sub.masterAccountId,
        platform: sub.platform,
      };
      const updated: Subscriber = {
        ...sub,
        paymentStatus: 'Payé',
        paymentMethod,
        hasReferralBonus: false,
        amount: calculateSubscriptionAmount(sub.platform, false, prev.settings),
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
  const handleSaveAccount = (account: MasterAccount, isNew: boolean) => {
    setData((prev) => ({
      ...prev,
      masterAccounts: isNew
        ? [account, ...prev.masterAccounts]
        : prev.masterAccounts.map((a) => (a.id === account.id ? account : a)),
    }));
    showToast(isNew ? 'Compte maître ajouté !' : 'Compte maître mis à jour !');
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

  const handleRenewSupplier = (account: MasterAccount, paymentMethod: PaidPaymentMethod) => {
    const todayISO = getTodayISO();
    const tx: Transaction = {
      id: uid('tx'),
      type: 'depense',
      label: `Renouvellement fournisseur — ${account.label}`,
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
  const handleUpdateTemplates = (templates: MessageTemplate[]) => {
    setData((prev) => ({ ...prev, templates }));
    showToast('Modèle WhatsApp sauvegardé !');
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

  const handleImportJSON = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const valid = validateImportedData(parsed);
        if (!valid) {
          showToast('Fichier de sauvegarde invalide.', 'error');
          return;
        }
        setData(valid);
        showToast('Sauvegarde restaurée avec succès !');
      } catch {
        showToast('Impossible de lire ce fichier JSON.', 'error');
      }
    };
    reader.readAsText(file);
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

  const handleMarkAllRead = () => {
    setData((prev) => ({
      ...prev,
      readAlertIds: alerts.map((a) => a.id),
    }));
    showToast('Toutes les alertes marquées comme lues.', 'info');
  };

  if (isLocked) {
    return <PinLock expectedPin={data.settings.pinCode} onUnlock={() => setIsLocked(false)} />;
  }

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
          <p className="text-[11px] text-[#94A3B8] text-center">
            Stockage 100 % local sur l’appareil
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-60 flex flex-col min-h-screen">
        {/* Sticky Top Header (56px compact mobile height) */}
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-8 bg-[#0B1320]/88 backdrop-blur-md border-b border-[#243656] flex items-center justify-between gap-4 pt-safe">
          <div className="lg:hidden">
            <AccountZoneLogo size={30} />
          </div>
          <div className="hidden lg:block text-sm font-semibold text-[#94A3B8]">
            Gestion streaming 100 % locale
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('alertes');
                setAlertsSubTab('notifications');
              }}
              aria-label={`Alertes (${unreadAlertsCount} non lues)`}
              className="relative w-10 h-10 rounded-xl bg-[#131F33] border border-[#243656] flex items-center justify-center text-[#94A3B8] hover:text-white transition-colors"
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

        {/* Scrollable Content */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 lg:px-8 pt-5 pb-24 lg:pb-10">
          {activeTab === 'bord' && (
            <DashboardView
              data={data}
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
              statusFilter={subscriberStatusFilter}
              onStatusFilterChange={setSubscriberStatusFilter}
              onAdd={() => {
                setEditingSub(null);
                setSubModalOpen(true);
              }}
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
            />
          )}

          {activeTab === 'comptes' && (
            <AccountsView
              masterAccounts={data.masterAccounts}
              subscribers={data.subscribers}
              settings={data.settings}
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
            <AlertsSettingsView
              data={data}
              subTab={alertsSubTab}
              onSubTabChange={setAlertsSubTab}
              onRenewSubscriber={handleRenewSubscriber}
              onMarkPaid={handleMarkPaid}
              onTogglePause={handleTogglePause}
              onOpenWhatsApp={(sub, templateKey = 'rappel_jour_j') =>
                setWaState({ sub, templateKey })
              }
              onCopy={handleCopy}
              onUpdateTemplates={handleUpdateTemplates}
              onUpdateSettings={handleUpdateSettings}
              onExportJSON={handleExportJSON}
              onImportJSON={handleImportJSON}
              onExportSubscribersCSV={handleExportSubscribersCSV}
              onExportFinanceCSV={handleExportFinanceCSV}
              onResetEmpty={() => {
                setData(createEmptyData());
                showToast('Données d’exemple effacées. Vous démarrez à zéro !', 'info');
              }}
              onRestoreDemo={() => {
                setData(createDemoData());
                showToast('Données de démonstration restaurées !');
              }}
              onLockNow={() => setIsLocked(true)}
              onRequestBrowserNotifications={handleRequestBrowserNotifications}
              onMarkAllRead={handleMarkAllRead}
            />
          )}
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
        onClose={() => {
          setSubModalOpen(false);
          setEditingSub(null);
        }}
        onSave={handleSaveSubscriber}
      />

      <WhatsAppModal
        subscriber={waState?.sub ?? null}
        templates={data.templates}
        settings={data.settings}
        defaultTemplateKey={waState?.templateKey}
        onClose={() => setWaState(null)}
        onCopy={handleCopy}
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
