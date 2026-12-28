import React, { useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Copy,
  MessageSquare,
  PauseCircle,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AlertItem,
  AppData,
  PaidPaymentMethod,
  Subscriber,
  TemplateKey,
} from '../types';
import {
  buildAlerts,
  DURATION_PRESETS,
  formatCFA,
  formatDateFR,
  formatDurationFR,
  getAlertCategory,
  getTodayISO,
  interpolateTemplate,
  normalizeDurationMonths,
  PAID_PAYMENT_METHODS,
  PAYMENT_COLORS,
  previewSubscriberRenewal,
  type AlertCategory,
} from '../utils/logic';
import { ConfirmModal } from './ConfirmModal';

type AlertStatusFilter = 'non_lues' | 'lues' | 'toutes';
type AlertCategoryFilter = 'toutes' | AlertCategory;

interface AlertsViewProps {
  data: AppData;
  onMarkAlertRead: (alertId: string) => void;
  onMarkAllRead: () => void;
  onDismissAlert: (alertId: string) => void;
  onDismissAllRead: (alertIds: string[]) => void;
  onRenewSubscriber: (sub: Subscriber, method: PaidPaymentMethod, durationMonths?: number) => void;
  onMarkPaid: (sub: Subscriber, method: PaidPaymentMethod) => void;
  onTogglePause: (sub: Subscriber) => void;
  onOpenWhatsApp: (sub: Subscriber, templateKey?: TemplateKey) => void;
  onCopy: (text: string, label?: string) => void;
  onRequestBrowserNotifications: () => void;
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  data,
  onMarkAlertRead,
  onMarkAllRead,
  onDismissAlert,
  onDismissAllRead,
  onRenewSubscriber,
  onMarkPaid,
  onTogglePause,
  onOpenWhatsApp,
  onCopy,
  onRequestBrowserNotifications,
}) => {
  const today = getTodayISO();
  const [statusFilter, setStatusFilter] = useState<AlertStatusFilter>('toutes');
  const [categoryFilter, setCategoryFilter] = useState<AlertCategoryFilter>('toutes');
  const [confirmDismiss, setConfirmDismiss] = useState<AlertItem | null>(null);
  const [confirmClearRead, setConfirmClearRead] = useState(false);
  const [paymentModal, setPaymentModal] = useState<{ mode: 'renew' | 'paid'; sub: Subscriber } | null>(null);
  const [selectedPayMethod, setSelectedPayMethod] = useState<PaidPaymentMethod>('Wave');
  const [renewMonths, setRenewMonths] = useState<number>(1);
  const [confirmPause, setConfirmPause] = useState<Subscriber | null>(null);

  const openPaymentChoice = (sub: Subscriber, mode: 'renew' | 'paid') => {
    setSelectedPayMethod(sub.paymentMethod !== 'En attente' ? sub.paymentMethod : 'Wave');
    setRenewMonths(normalizeDurationMonths(sub.durationMonths ?? 1));
    setPaymentModal({ mode, sub });
  };

  const confirmPaymentAction = () => {
    if (!paymentModal) return;
    if (paymentModal.mode === 'renew') {
      onRenewSubscriber(paymentModal.sub, selectedPayMethod, normalizeDurationMonths(renewMonths));
    } else {
      onMarkPaid(paymentModal.sub, selectedPayMethod);
    }
    setPaymentModal(null);
  };

  const readSet = useMemo(
    () => new Set(Array.isArray(data?.readAlertIds) ? data.readAlertIds : []),
    [data?.readAlertIds]
  );
  const dismissedSet = useMemo(
    () => new Set(Array.isArray(data?.dismissedAlertIds) ? data.dismissedAlertIds : []),
    [data?.dismissedAlertIds]
  );

  const activeAlerts = useMemo(
    () => buildAlerts(data, today).filter((a) => !dismissedSet.has(a.id)),
    [data, today, dismissedSet]
  );

  const unreadAlerts = useMemo(
    () => activeAlerts.filter((a) => !readSet.has(a.id)),
    [activeAlerts, readSet]
  );
  const readAlerts = useMemo(
    () => activeAlerts.filter((a) => readSet.has(a.id)),
    [activeAlerts, readSet]
  );

  const filteredAlerts = useMemo(() => {
    return activeAlerts.filter((alert) => {
      const isRead = readSet.has(alert.id);
      if (statusFilter === 'non_lues' && isRead) return false;
      if (statusFilter === 'lues' && !isRead) return false;
      if (categoryFilter !== 'toutes' && getAlertCategory(alert) !== categoryFilter) {
        return false;
      }
      return true;
    });
  }, [activeAlerts, readSet, statusFilter, categoryFilter]);

  const subMap = useMemo(
    () =>
      new Map(
        (Array.isArray(data?.subscribers) ? data.subscribers : [])
          .filter(Boolean)
          .map((s) => [s.id, s])
      ),
    [data?.subscribers]
  );

  const accountMap = useMemo(
    () =>
      new Map(
        (Array.isArray(data?.masterAccounts) ? data.masterAccounts : [])
          .filter(Boolean)
          .map((a) => [a.id, a])
      ),
    [data?.masterAccounts]
  );

  const browserNotifSupported = typeof window !== 'undefined' && 'Notification' in window;
  const browserNotifPermission = browserNotifSupported ? Notification.permission : 'denied';

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            Alertes &amp; Notifications
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5 tabular-nums">
            {activeAlerts.length} notification{activeAlerts.length > 1 ? 's' : ''} active{activeAlerts.length > 1 ? 's' : ''} ·{' '}
            {unreadAlerts.length} non lue{unreadAlerts.length > 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unreadAlerts.length > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="h-9 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-xs font-semibold text-[#F2C94C] hover:border-[#F2C94C]/60 whitespace-nowrap"
            >
              Tout marquer lu
            </button>
          )}
          {readAlerts.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearRead(true)}
              className="h-9 px-3 rounded-xl bg-[#EF4444]/12 border border-[#EF4444]/35 text-xs font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/20 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Supprimer les lues
            </button>
          )}
        </div>
      </div>

      {/* Browser notification prompt (only when supported and not yet granted) */}
      {browserNotifSupported && browserNotifPermission !== 'granted' && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#131F33] border border-[#243656]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F2C94C]/15 flex items-center justify-center shrink-0">
              <BellRing className="w-4 h-4 text-[#F2C94C]" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-white">Notifications téléphone / PWA</p>
              <p className="text-[11px] text-[#94A3B8]">
                Activez pour recevoir les rappels système sur cet appareil
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRequestBrowserNotifications}
            className="h-9 px-3.5 rounded-xl bg-[#F2C94C] text-[#0B1320] text-xs font-bold whitespace-nowrap"
          >
            Activer
          </button>
        </div>
      )}

      {/* Primary status filter pills */}
      <div
        className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5"
        role="tablist"
        aria-label="Filtrer par statut de lecture"
      >
        {(
          [
            ['non_lues', 'Non lues', unreadAlerts.length],
            ['lues', 'Déjà lues', readAlerts.length],
            ['toutes', 'Toutes', activeAlerts.length],
          ] as const
        ).map(([key, label, count]) => {
          const active = statusFilter === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-[#F2C94C] text-[#0B1320] border-[#F2C94C]'
                  : 'bg-[#131F33] text-[#94A3B8] border-[#243656] hover:text-white'
              }`}
            >
              <span>{label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold tabular-nums ${
                  active
                    ? 'bg-[#0B1320]/20 text-[#0B1320]'
                    : key === 'non_lues' && count > 0
                      ? 'bg-[#EF4444] text-white'
                      : 'bg-[#0B1320] text-[#94A3B8]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Secondary category filter pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {(
          [
            ['toutes', 'Toutes catégories'],
            ['en_attente', 'En attente'],
            ['echeances', 'Échéances'],
            ['comptes', 'Comptes'],
          ] as const
        ).map(([key, label]) => {
          const active = categoryFilter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setCategoryFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                active
                  ? 'bg-[#1A2942] text-white border-[#F2C94C]/50'
                  : 'bg-transparent text-[#94A3B8] border-[#243656] hover:text-white'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Alerts List */}
      {filteredAlerts.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#131F33] border border-[#243656] text-center">
          <CheckCircle2 className="w-10 h-10 text-[#22C55E] mx-auto" />
          <h2 className="mt-3 text-base font-bold text-white">
            {activeAlerts.length === 0
              ? 'Tout est à jour'
              : statusFilter === 'non_lues'
                ? 'Aucune notification non lue'
                : 'Aucune notification dans ce filtre'}
          </h2>
          <p className="mt-1 text-sm text-[#94A3B8]">
            {activeAlerts.length === 0
              ? 'Aucun abonnement ni compte fournisseur ne nécessite d’action aujourd’hui.'
              : 'Consultez l’onglet « Toutes » ou « Déjà lues » pour retrouver l’historique conservé.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAlerts.map((alert) => {
            const isRead = readSet.has(alert.id);
            const sub = alert.subscriberId ? subMap.get(alert.subscriberId) : undefined;
            const tplKey: TemplateKey =
              alert.kind === 'jour_j' || alert.kind === 'expire'
                ? 'rappel_jour_j'
                : alert.kind === 'bientot'
                  ? 'rappel_j1'
                  : 'accueil';

            return (
              <article
                key={alert.id}
                onClick={() => {
                  if (!isRead) onMarkAlertRead(alert.id);
                }}
                className={`p-4 rounded-2xl border space-y-3 transition-colors ${
                  isRead
                    ? 'bg-[#131F33]/80 border-[#243656]/80'
                    : 'bg-[#131F33] border-[#F2C94C]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="inline-block px-2 py-0.5 rounded-md text-[11px] font-bold"
                        style={{
                          backgroundColor: `${alert.color}22`,
                          color: alert.color,
                        }}
                      >
                        {alert.badgeLabel}
                      </span>
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                          isRead
                            ? 'bg-[#0B1320] text-[#94A3B8]'
                            : 'bg-[#F2C94C]/15 text-[#F2C94C]'
                        }`}
                      >
                        {isRead ? 'Lue' : 'Nouvelle'}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm sm:text-base font-bold text-white truncate">
                      {alert.title}
                    </h3>
                    <p className="text-xs text-[#94A3B8] mt-0.5">{alert.subtitle}</p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDismiss(alert);
                    }}
                    aria-label={`Supprimer la notification ${alert.title}`}
                    title="Supprimer cette notification"
                    className="w-9 h-9 rounded-xl bg-[#0B1320] border border-[#243656] flex items-center justify-center text-[#94A3B8] hover:text-[#EF4444] hover:border-[#EF4444]/40 shrink-0 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {sub && (
                  <div
                    className="flex flex-wrap items-center gap-2 pt-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {alert.kind === 'attente' ? (
                      <button
                        type="button"
                        onClick={() => openPaymentChoice(sub, 'paid')}
                        className="h-9 px-3 rounded-xl bg-[#3B82F6]/20 border border-[#3B82F6]/40 text-xs font-bold text-[#93C5FD] flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Marquer payé
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openPaymentChoice(sub, 'renew')}
                        className="h-9 px-3 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/35 text-xs font-bold text-[#86EFAC] flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Renouveler (+{normalizeDurationMonths(sub.durationMonths ?? 1)} mois)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenWhatsApp(sub, tplKey)}
                      className="h-9 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-xs font-semibold text-white hover:border-[#22C55E]/50 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-[#22C55E]" />
                      WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const tpl = data.templates.find((t) => t.key === tplKey) ?? data.templates[0];
                        if (tpl) {
                          const linkedAcc = accountMap.get(sub.masterAccountId) ?? null;
                          onCopy(
                            interpolateTemplate(tpl.content, sub, data.settings, linkedAcc),
                            'Message copié !'
                          );
                        }
                      }}
                      className="h-9 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-xs font-semibold text-[#94A3B8] hover:text-white flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copier
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPause(sub)}
                      className="h-9 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-xs font-semibold text-[#94A3B8] hover:text-white flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <PauseCircle className="w-3.5 h-3.5" />
                      {sub.paymentStatus === 'En pause' ? 'Réactiver' : 'Pause'}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Payment / Renewal Confirmation Modal */}
      {paymentModal && (() => {
        const isRenew = paymentModal.mode === 'renew';
        const effectiveRenewMonths = normalizeDurationMonths(renewMonths);
        const renewalPreview = previewSubscriberRenewal(
          paymentModal.sub,
          data.settings,
          today,
          effectiveRenewMonths
        );
        const amountToRecord = isRenew ? renewalPreview.chargedAmount : paymentModal.sub.amount;

        return (
          <div
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-az-fade-in"
            role="dialog"
            aria-modal="true"
            onClick={() => setPaymentModal(null)}
          >
            <div
              className="w-full max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#131F33] border border-[#F2C94C]/35 p-5 space-y-4 animate-az-slide-up shadow-2xl max-h-[92vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-white">
                  {isRenew ? 'Confirmer le renouvellement ?' : 'Confirmer le paiement ?'}
                </h3>
                <button
                  type="button"
                  onClick={() => setPaymentModal(null)}
                  aria-label="Fermer"
                  className="w-9 h-9 rounded-lg bg-[#0B1320] flex items-center justify-center text-[#94A3B8] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isRenew && (
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[#94A3B8]">
                    Durée du renouvellement (en mois)
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {DURATION_PRESETS.map((m) => {
                      const active = effectiveRenewMonths === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setRenewMonths(m)}
                          className={`h-8 px-2.5 rounded-lg text-[11px] font-bold border transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#F2C94C] text-[#0B1320] border-[#F2C94C]'
                              : 'bg-[#0B1320] text-[#94A3B8] border-[#243656] hover:text-white'
                          }`}
                        >
                          {m} mois
                        </button>
                      );
                    })}
                    <input
                      type="number"
                      min={1}
                      max={60}
                      step={1}
                      aria-label="Nombre de mois de renouvellement"
                      value={renewMonths}
                      onChange={(e) =>
                        setRenewMonths(Math.max(1, Math.min(60, Number(e.target.value) || 1)))
                      }
                      className="w-14 h-8 px-2 rounded-lg bg-[#0B1320] border border-[#243656] text-[11px] font-mono text-center text-white focus:outline-none focus:border-[#F2C94C]"
                    />
                  </div>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Abonné</span>
                  <span className="font-bold text-white truncate">{paymentModal.sub.fullName}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Plateforme</span>
                  <span className="font-semibold text-white">{paymentModal.sub.platform}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Durée</span>
                  <span className="font-semibold text-white">
                    {formatDurationFR(
                      isRenew ? effectiveRenewMonths : (paymentModal.sub.durationMonths ?? 1)
                    )}
                  </span>
                </div>
                {isRenew && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#94A3B8]">Nouvelle date de fin</span>
                    <span className="font-mono font-bold text-[#86EFAC]">
                      {formatDateFR(renewalPreview.nextEndDate)} (+{effectiveRenewMonths} mois)
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#243656]/70">
                  <span className="text-[#94A3B8]">Ajouté en Recette</span>
                  <span className="font-mono font-bold text-[#F2C94C]">
                    +{formatCFA(amountToRecord)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Moyen sélectionné</span>
                  <span className="font-semibold text-white">{selectedPayMethod}</span>
                </div>
              </div>

              {paymentModal.sub.hasReferralBonus && (
                <p className="text-xs text-[#F2C94C] bg-[#F2C94C]/10 border border-[#F2C94C]/30 rounded-xl px-3 py-2">
                  Le bonus parrainage -{data.settings.referralDiscount} F sera consommé automatiquement.
                </p>
              )}

              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#94A3B8]">Moyen de paiement reçu</span>
                <div className="grid grid-cols-1 gap-2">
                  {PAID_PAYMENT_METHODS.map((m) => {
                    const active = selectedPayMethod === m;
                    const c = PAYMENT_COLORS[m];
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSelectedPayMethod(m)}
                        className="h-11 px-4 rounded-xl border text-sm font-semibold flex items-center justify-between transition-colors"
                        style={{
                          borderColor: active ? c : '#243656',
                          backgroundColor: active ? `${c}20` : '#0B1320',
                          color: active ? '#FFFFFF' : '#94A3B8',
                        }}
                      >
                        <span>{m}</span>
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: c }} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setPaymentModal(null)}
                  className="flex-1 h-11 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-[#94A3B8] hover:text-white"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={confirmPaymentAction}
                  className="flex-[1.5] h-11 px-3 rounded-xl az-gold-gradient text-xs sm:text-sm font-bold text-[#0B1320] whitespace-nowrap"
                >
                  {isRenew ? 'Confirmer le renouvellement' : 'Confirmer le paiement'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Confirm Pause / Resume Modal */}
      <ConfirmModal
        isOpen={Boolean(confirmPause)}
        variant="warning"
        title={
          confirmPause?.paymentStatus === 'En pause'
            ? 'Réactiver cet abonné ?'
            : 'Mettre cet abonné en pause ?'
        }
        message={
          confirmPause ? (
            confirmPause.paymentStatus === 'En pause' ? (
              <>
                L’accès <strong className="text-white">{confirmPause.platform}</strong> de{' '}
                <strong className="text-white">{confirmPause.fullName}</strong> sera remis en statut actif.
              </>
            ) : (
              <>
                L’abonnement <strong className="text-white">{confirmPause.platform}</strong> de{' '}
                <strong className="text-white">{confirmPause.fullName}</strong> sera suspendu jusqu’à sa réactivation.
              </>
            )
          ) : null
        }
        cancelLabel="Annuler"
        confirmLabel={confirmPause?.paymentStatus === 'En pause' ? 'Oui, réactiver' : 'Oui, mettre en pause'}
        onCancel={() => setConfirmPause(null)}
        onConfirm={() => {
          if (confirmPause) {
            onTogglePause(confirmPause);
            setConfirmPause(null);
          }
        }}
      />

      {/* Confirm dismiss single notification */}
      <ConfirmModal
        isOpen={Boolean(confirmDismiss)}
        variant="danger"
        title="Confirmer la suppression"
        message={
          confirmDismiss ? (
            <>
              Voulez-vous vraiment supprimer la notification{' '}
              <strong className="text-white">{confirmDismiss.title}</strong> ({confirmDismiss.badgeLabel}) ?
            </>
          ) : null
        }
        cancelLabel="Annuler"
        confirmLabel="Oui, supprimer"
        onCancel={() => setConfirmDismiss(null)}
        onConfirm={() => {
          if (confirmDismiss) {
            onDismissAlert(confirmDismiss.id);
            setConfirmDismiss(null);
          }
        }}
      />

      {/* Confirm clear all read notifications */}
      <ConfirmModal
        isOpen={confirmClearRead}
        variant="danger"
        title="Confirmer la suppression"
        message={
          <>
            Voulez-vous vraiment supprimer les{' '}
            <strong className="text-white">
              {readAlerts.length} notification{readAlerts.length > 1 ? 's' : ''} déjà lue{readAlerts.length > 1 ? 's' : ''}
            </strong>{' '}
            ? Elles ne réapparaîtront qu’en cas de nouvel événement.
          </>
        }
        doubleConfirmLabel="Je confirme cette suppression définitive"
        cancelLabel="Annuler"
        confirmLabel="Oui, supprimer"
        onCancel={() => setConfirmClearRead(false)}
        onConfirm={() => {
          onDismissAllRead(readAlerts.map((a) => a.id));
          setConfirmClearRead(false);
        }}
      />
    </div>
  );
};
