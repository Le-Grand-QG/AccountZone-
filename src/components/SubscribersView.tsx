import React, { useMemo, useState } from 'react';
import {
  Search,
  RefreshCw,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  MessageCircle,
  Pencil,
  Trash2,
  Gift,
  Plus,
  Users,
  X,
  FileText,
} from 'lucide-react';
import type {
  AppSettings,
  ComputedStatus,
  MasterAccount,
  PaidPaymentMethod,
  Platform,
  ServiceDefinition,
  Subscriber,
  TemplateKey,
} from '../types';
import {
  computeSubscriberStatus,
  DURATION_PRESETS,
  formatCFA,
  formatDateFR,
  formatDaysCountdown,
  formatDurationFR,
  getPlatformColor,
  getTodayISO,
  normalizeDurationMonths,
  PAID_PAYMENT_METHODS,
  PAYMENT_COLORS,
  previewSubscriberRenewal,
  STATUS_COLORS,
} from '../utils/logic';
import { ConfirmModal } from './ConfirmModal';

interface SubscribersViewProps {
  subscribers: Subscriber[];
  masterAccounts: MasterAccount[];
  settings: AppSettings;
  services: ServiceDefinition[];
  statusFilter: ComputedStatus | 'Tous';
  onStatusFilterChange: (next: ComputedStatus | 'Tous') => void;
  onAdd: () => void;
  onOpenNewService: () => void;
  onEdit: (sub: Subscriber) => void;
  onDelete: (sub: Subscriber) => void;
  onRenew: (sub: Subscriber, paymentMethod: PaidPaymentMethod, durationMonths?: number) => void;
  onMarkPaid: (sub: Subscriber, paymentMethod: PaidPaymentMethod) => void;
  onTogglePause: (sub: Subscriber) => void;
  onOpenWhatsApp: (sub: Subscriber, templateKey?: TemplateKey) => void;
  onOpenTemplatesForSubscriber?: (sub: Subscriber, templateKey?: TemplateKey) => void;
}

const STATUS_FILTERS: Array<ComputedStatus | 'Tous'> = [
  'Tous',
  'Actif',
  'Expire bientôt',
  "Expire aujourd'hui",
  'Expiré',
  'Attente paiement',
  'En pause',
];

export const SubscribersView: React.FC<SubscribersViewProps> = ({
  subscribers,
  masterAccounts,
  settings,
  services,
  statusFilter,
  onStatusFilterChange,
  onAdd,
  onOpenNewService,
  onEdit,
  onDelete,
  onRenew,
  onMarkPaid,
  onTogglePause,
  onOpenWhatsApp,
  onOpenTemplatesForSubscriber,
}) => {
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState<Platform | 'Toutes'>('Toutes');
  const [paymentModal, setPaymentModal] = useState<{
    mode: 'renew' | 'paid';
    sub: Subscriber;
  } | null>(null);
  const [selectedPayMethod, setSelectedPayMethod] = useState<PaidPaymentMethod>('Wave');
  const [renewMonths, setRenewMonths] = useState<number>(1);
  const [confirmDelete, setConfirmDelete] = useState<Subscriber | null>(null);
  const [confirmPause, setConfirmPause] = useState<Subscriber | null>(null);

  const today = getTodayISO();
  const safeSubscribers = useMemo(
    () => (Array.isArray(subscribers) ? subscribers.filter(Boolean) : []),
    [subscribers]
  );
  const safeAccounts = useMemo(
    () => (Array.isArray(masterAccounts) ? masterAccounts.filter(Boolean) : []),
    [masterAccounts]
  );
  const accountMap = useMemo(
    () => new Map(safeAccounts.map((a) => [a.id, a])),
    [safeAccounts]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return safeSubscribers
      .filter((s) => {
        const status = computeSubscriberStatus(s, today, settings?.alertThresholdDays ?? 3);
        if (statusFilter !== 'Tous' && status !== statusFilter) return false;
        if (platformFilter !== 'Toutes' && s.platform !== platformFilter) return false;
        if (!q) return true;
        const acc = accountMap.get(s.masterAccountId);
        return (
          (s.fullName ?? '').toLowerCase().includes(q) ||
          (s.whatsapp ?? '').toLowerCase().includes(q) ||
          (acc?.email ?? '').toLowerCase().includes(q) ||
          (s.profileName ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.endDate ?? '').localeCompare(b.endDate ?? ''));
  }, [safeSubscribers, search, statusFilter, platformFilter, accountMap, today, settings?.alertThresholdDays]);

  const openPaymentChoice = (sub: Subscriber, mode: 'renew' | 'paid') => {
    const defaultMethod: PaidPaymentMethod =
      sub.paymentMethod !== 'En attente' ? sub.paymentMethod : 'Wave';
    setSelectedPayMethod(defaultMethod);
    setRenewMonths(normalizeDurationMonths(sub.durationMonths ?? 1));
    setPaymentModal({ mode, sub });
  };

  const confirmPaymentAction = () => {
    if (!paymentModal) return;
    if (paymentModal.mode === 'renew') {
      onRenew(paymentModal.sub, selectedPayMethod, normalizeDurationMonths(renewMonths));
    } else {
      onMarkPaid(paymentModal.sub, selectedPayMethod);
    }
    setPaymentModal(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            Abonnés
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5 tabular-nums">
            {filtered.length} affiché{filtered.length > 1 ? 's' : ''} sur {subscribers.length}
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl az-gold-gradient text-xs font-bold text-[#0B1320] hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Ajouter
        </button>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher par nom, WhatsApp ou e-mail compte..."
          aria-label="Rechercher un abonné"
          className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#131F33] border border-[#243656] text-sm text-white placeholder-[#94A3B8]/70 focus:outline-none focus:border-[#F2C94C]"
        />
      </div>

      {/* Status filter bar */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1" role="tablist" aria-label="Filtrer par statut">
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f;
          return (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onStatusFilterChange(f)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                active
                  ? 'bg-[#F2C94C] text-[#0B1320] border-[#F2C94C]'
                  : 'bg-[#131F33] text-[#94A3B8] border-[#243656] hover:text-white'
              }`}
            >
              {f}
            </button>
          );
        })}
      </div>

      {/* Platform filter row */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setPlatformFilter('Toutes')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
            platformFilter === 'Toutes'
              ? 'bg-[#1A2942] text-white border-[#F2C94C]/50'
              : 'bg-transparent text-[#94A3B8] border-[#243656] hover:text-white'
          }`}
        >
          Toutes plateformes
        </button>
        {services.map((srv) => {
          const active = platformFilter === srv.name;
          const color = srv.color;
          return (
            <button
              key={srv.id}
              type="button"
              onClick={() => setPlatformFilter(srv.name)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors inline-flex items-center gap-1.5"
              style={{
                borderColor: active ? color : '#243656',
                backgroundColor: active ? `${color}22` : 'transparent',
                color: active ? '#FFFFFF' : '#94A3B8',
              }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: color }}
              />
              {srv.name}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onOpenNewService}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border border-dashed border-[#F2C94C]/50 text-[#F2C94C] hover:bg-[#F2C94C]/10 transition-colors inline-flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          Nouveau service
        </button>
      </div>

      {/* Subscribers list */}
      {filtered.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#131F33] border border-[#243656] text-center">
          <Users className="w-10 h-10 text-[#94A3B8]/60 mx-auto" />
          <h2 className="mt-3 text-base font-bold text-white">Aucun abonné trouvé</h2>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Modifiez vos filtres ou ajoutez votre premier client streaming.
          </p>
          <button
            type="button"
            onClick={() => {
              if (search || statusFilter !== 'Tous' || platformFilter !== 'Toutes') {
                setSearch('');
                onStatusFilterChange('Tous');
                setPlatformFilter('Toutes');
              } else {
                onAdd();
              }
            }}
            className="mt-4 px-5 py-2.5 rounded-xl az-gold-gradient text-xs font-bold text-[#0B1320]"
          >
            {search || statusFilter !== 'Tous' || platformFilter !== 'Toutes'
              ? 'Réinitialiser les filtres'
              : 'Ajouter un abonné'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filtered.map((sub) => {
            const status = computeSubscriberStatus(sub, today, settings.alertThresholdDays);
            const statusColor = STATUS_COLORS[status];
            const platformColor = getPlatformColor(sub.platform, services);
            const countdown = formatDaysCountdown(sub, today);
            const acc = accountMap.get(sub.masterAccountId);
            const suggestedTpl: TemplateKey =
              status === "Expire aujourd'hui" || status === 'Expiré'
                ? 'rappel_jour_j'
                : status === 'Expire bientôt'
                  ? 'rappel_j1'
                  : status === 'En pause'
                    ? 'pause'
                    : 'bienvenue';

            return (
              <article
                key={sub.id}
                className="p-4 rounded-2xl bg-[#131F33] border border-[#243656] flex flex-col gap-3 hover:border-[#334C78] transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-white truncate">{sub.fullName}</h2>
                      {sub.hasReferralBonus && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F2C94C]/18 border border-[#F2C94C]/40 text-[11px] font-bold text-[#F2C94C] whitespace-nowrap">
                          <Gift className="w-3 h-3" />
                          -{settings.referralDiscount} F
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#94A3B8] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className="font-semibold" style={{ color: platformColor }}>
                        {sub.platform}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{sub.device}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{sub.whatsapp}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className="inline-block px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap"
                      style={{
                        backgroundColor: `${statusColor}20`,
                        color: statusColor,
                      }}
                    >
                      {status}
                    </span>
                    <p className="mt-1 text-xs font-mono font-semibold text-white tabular-nums">
                      {countdown}
                    </p>
                  </div>
                </div>

                {/* Details row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#243656]/70 text-xs">
                  <div className="text-[#94A3B8] flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                    <span className="text-white font-medium">{sub.profileName}</span>
                    <span>
                      PIN : <span className="font-mono font-semibold text-white">{sub.profilePin}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{formatDateFR(sub.endDate)}</span>
                    {acc && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[160px]">{acc.email}</span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {(sub.durationMonths ?? 1) > 1 && (
                      <span className="px-2 py-0.5 rounded-md bg-[#F2C94C]/14 border border-[#F2C94C]/35 text-[10px] font-bold text-[#F2C94C] whitespace-nowrap">
                        {formatDurationFR(sub.durationMonths)}
                      </span>
                    )}
                    <span className="font-mono font-bold text-[#F2C94C] tabular-nums">
                      {formatCFA(sub.amount)}
                    </span>
                  </div>
                </div>

                {sub.notes && (
                  <p className="text-xs text-[#94A3B8] italic line-clamp-2">{sub.notes}</p>
                )}

                {/* Quick actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {sub.paymentStatus === 'En attente' ? (
                    <button
                      type="button"
                      onClick={() => openPaymentChoice(sub, 'paid')}
                      className="flex-1 min-w-[130px] h-10 px-3 rounded-xl bg-[#3B82F6]/20 border border-[#3B82F6]/40 text-xs font-bold text-[#93C5FD] hover:bg-[#3B82F6]/30 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Marquer Payé
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openPaymentChoice(sub, 'renew')}
                      className="flex-1 min-w-[130px] h-10 px-3 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/35 text-xs font-bold text-[#86EFAC] hover:bg-[#22C55E]/25 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Renouveler (+{normalizeDurationMonths(sub.durationMonths ?? 1)} mois)
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenWhatsApp(sub, suggestedTpl)}
                    className="h-10 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-xs font-semibold text-white hover:border-[#22C55E]/60 hover:text-[#86EFAC] transition-colors flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#22C55E]" />
                    WhatsApp
                  </button>

                  {onOpenTemplatesForSubscriber && (
                    <button
                      type="button"
                      onClick={() => onOpenTemplatesForSubscriber(sub, suggestedTpl)}
                      title="Ouvrir les modèles WhatsApp pré-remplis pour cet abonné"
                      className="h-10 px-3 rounded-xl bg-[#0B1320] border border-[#F2C94C]/35 text-xs font-semibold text-[#F2C94C] hover:bg-[#F2C94C]/10 transition-colors flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Choisir un modèle
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setConfirmPause(sub)}
                    aria-label={sub.paymentStatus === 'En pause' ? `Réactiver ${sub.fullName}` : `Mettre en pause ${sub.fullName}`}
                    title={sub.paymentStatus === 'En pause' ? 'Réactiver' : 'Mettre en pause'}
                    className="w-10 h-10 rounded-xl bg-[#0B1320] border border-[#243656] text-[#94A3B8] hover:text-white flex items-center justify-center transition-colors shrink-0"
                  >
                    {sub.paymentStatus === 'En pause' ? (
                      <PlayCircle className="w-4 h-4 text-[#22C55E]" />
                    ) : (
                      <PauseCircle className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onEdit(sub)}
                    aria-label={`Modifier ${sub.fullName}`}
                    title="Modifier"
                    className="w-10 h-10 rounded-xl bg-[#0B1320] border border-[#243656] text-[#94A3B8] hover:text-[#F2C94C] flex items-center justify-center transition-colors shrink-0"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmDelete(sub)}
                    aria-label={`Supprimer ${sub.fullName}`}
                    title="Supprimer"
                    className="w-10 h-10 rounded-xl bg-[#0B1320] border border-[#243656] text-[#94A3B8] hover:text-[#EF4444] flex items-center justify-center transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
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
          settings,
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
                  Le bonus parrainage -{settings.referralDiscount} F sera consommé automatiquement.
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
                <strong className="text-white">{confirmPause.fullName}</strong> redeviendra actif.
              </>
            ) : (
              <>
                L’accès <strong className="text-white">{confirmPause.platform}</strong> de{' '}
                <strong className="text-white">{confirmPause.fullName}</strong> sera temporairement suspendu.
              </>
            )
          ) : null
        }
        cancelLabel="Annuler"
        confirmLabel={confirmPause?.paymentStatus === 'En pause' ? 'Réactiver' : 'Mettre en pause'}
        onCancel={() => setConfirmPause(null)}
        onConfirm={() => {
          if (confirmPause) {
            onTogglePause(confirmPause);
            setConfirmPause(null);
          }
        }}
      />

      {/* Double-Confirm delete subscriber modal */}
      <ConfirmModal
        isOpen={Boolean(confirmDelete)}
        variant="danger"
        title="Confirmer la suppression"
        message={
          confirmDelete ? (
            <>
              Voulez-vous vraiment supprimer l’abonné{' '}
              <strong className="text-white">{confirmDelete.fullName}</strong> (
              {confirmDelete.platform} · {formatCFA(confirmDelete.amount)}) ? L’historique financier sera conservé.
            </>
          ) : null
        }
        doubleConfirmLabel="Je confirme cette suppression définitive"
        cancelLabel="Annuler"
        confirmLabel="Oui, supprimer"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) {
            onDelete(confirmDelete);
            setConfirmDelete(null);
          }
        }}
      />
    </div>
  );
};
