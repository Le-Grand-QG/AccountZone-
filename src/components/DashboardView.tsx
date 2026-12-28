import React, { useMemo, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  ReferenceLine,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Users,
  Clock,
  TrendingUp,
  TrendingDown,
  Wallet,
  CreditCard,
  Hourglass,
} from 'lucide-react';
import type { AppData, ComputedStatus, ServiceDefinition, TabId } from '../types';
import {
  buildAlerts,
  buildEvolution30DaysSeries,
  buildMonthlySeries,
  buildPlatformStats,
  computePeriodSummary,
  computeSubscriberStatus,
  formatCFA,
  formatCFAShort,
  formatMonthLabelFR,
  getMonthKey,
  getTodayISO,
  STATUS_COLORS,
} from '../utils/logic';

interface DashboardViewProps {
  data: AppData;
  services: ServiceDefinition[];
  onNavigate: (tab: TabId, opts?: { statusFilter?: ComputedStatus | 'Tous' }) => void;
  onQuickAddSubscriber: () => void;
}

const DarkTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-[#0B1320] border border-[#243656] px-3 py-2.5 shadow-xl text-xs">
      {label && <p className="font-semibold text-white mb-1">{label}</p>}
      {payload.map((entry: any) => (
        <div key={entry.name} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-[#94A3B8]">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: entry.color || entry.payload?.color }}
            />
            {entry.name}
          </span>
          <span className="font-mono font-semibold text-white tabular-nums">
            {typeof entry.value === 'number' && entry.name !== 'Abonnés'
              ? formatCFA(entry.value)
              : entry.value}
          </span>
        </div>
      ))}
    </div>
  );
};

const EvolutionTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  const isNeg = row.Bénéfice < 0;
  return (
    <div className="rounded-xl bg-[#0B1320] border border-[#243656] px-3 py-2.5 shadow-xl text-xs">
      <p className="font-semibold text-white mb-1.5">{row.fullLabel}</p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#94A3B8]">
            <span className="w-2 h-2 rounded-full bg-[#22C55E] shrink-0" />
            Recettes
          </span>
          <span className="font-mono font-semibold text-white tabular-nums">
            {formatCFA(row.Recettes)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#94A3B8]">
            <span className="w-2 h-2 rounded-full bg-[#EF4444] shrink-0" />
            Dépenses
          </span>
          <span className="font-mono font-semibold text-white tabular-nums">
            {formatCFA(row.Dépenses)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-[#243656]/70">
          <span className="flex items-center gap-1.5 text-[#94A3B8]">
            <span className="w-2 h-2 rounded-full bg-[#F2C94C] shrink-0" />
            Bénéfice net
          </span>
          <span
            className={`font-mono font-bold tabular-nums ${
              isNeg ? 'text-[#FCA5A5]' : 'text-[#F2C94C]'
            }`}
          >
            {row.Bénéfice > 0 ? '+' : ''}
            {formatCFA(row.Bénéfice)}
          </span>
        </div>
      </div>
    </div>
  );
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  services,
  onNavigate,
  onQuickAddSubscriber,
}) => {
  const [activeSlide, setActiveSlide] = useState<0 | 1>(0);
  const [evolutionPeriod, setEvolutionPeriod] = useState<'30j' | '6m'>('30j');
  const carouselRef = useRef<HTMLDivElement>(null);

  const today = getTodayISO();
  const currentMonth = getMonthKey(today);
  const threshold = data.settings.alertThresholdDays;

  const statuses = data.subscribers.map((s) => computeSubscriberStatus(s, today, threshold));
  const totalSubs = data.subscribers.length;
  const activeCount = statuses.filter((st) => st === 'Actif' || st === 'Expire bientôt' || st === "Expire aujourd'hui").length;
  const toFollowUpCount = statuses.filter((st) => st === "Expire aujourd'hui" || st === 'Expire bientôt').length;
  const pendingAmount = data.subscribers
    .filter((s) => s.paymentStatus === 'En attente')
    .reduce((sum, s) => sum + s.amount, 0);

  const monthSummary = computePeriodSummary(data.transactions, currentMonth);
  const alerts = buildAlerts(data, today);
  const urgentCount = alerts.filter((a) => a.kind === 'jour_j' || a.kind === 'bientot' || a.kind === 'expire').length;

  const monthlySeries = useMemo(
    () => buildMonthlySeries(data.transactions, currentMonth, 4),
    [data.transactions, currentMonth]
  );
  const evolutionSeries = useMemo(() => {
    if (evolutionPeriod === '30j') {
      return buildEvolution30DaysSeries(data.transactions, today);
    }
    return buildMonthlySeries(data.transactions, currentMonth, 6).map((item) => ({
      dateKey: item.monthKey,
      label: item.mois,
      fullLabel: formatMonthLabelFR(item.monthKey),
      Recettes: item.Recettes,
      Dépenses: item.Dépenses,
      Bénéfice: item.Bénéfice,
    }));
  }, [data.transactions, evolutionPeriod, today, currentMonth]);

  const hasNegativeEvolution = useMemo(
    () => evolutionSeries.some((p) => p.Bénéfice < 0),
    [evolutionSeries]
  );

  const platformStats = buildPlatformStats(data.subscribers, data.transactions, currentMonth, services);

  const goToSlide = (index: 0 | 1) => {
    setActiveSlide(index);
    const el = carouselRef.current;
    if (el) {
      el.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' });
    }
  };

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el || el.clientWidth <= 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth) === 1 ? 1 : 0;
    if (idx !== activeSlide) {
      setActiveSlide(idx);
    }
  };

  const statusOrder: ComputedStatus[] = [
    'Actif',
    'Expire bientôt',
    "Expire aujourd'hui",
    'Expiré',
    'Attente paiement',
    'En pause',
  ];
  const statusPieData = statusOrder
    .map((status) => ({
      name: status,
      value: statuses.filter((s) => s === status).length,
      color: STATUS_COLORS[status],
    }))
    .filter((item) => item.value > 0);

  const isProfit = monthSummary.net >= 0;

  return (
    <div className="space-y-5">
      {/* Page Intro */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            Tableau de bord
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
            {formatMonthLabelFR(currentMonth)} · Synthèse en temps réel
          </p>
        </div>
        <button
          type="button"
          onClick={onQuickAddSubscriber}
          className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-xl az-gold-gradient text-xs font-bold text-[#0B1320] hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
        >
          + Nouvel abonné
        </button>
      </div>

      {/* Clickable Alert Banner */}
      {urgentCount > 0 && (
        <button
          type="button"
          onClick={() => onNavigate('alertes')}
          className="w-full text-left flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#F97316]/12 border border-[#F97316]/35 hover:bg-[#F97316]/18 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#F97316]/20 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-[#F97316]" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">
                {urgentCount} abonnement{urgentCount > 1 ? 's' : ''} à relancer
              </p>
              <p className="text-xs text-[#FDBA74] truncate">
                Échéances du jour, J-{threshold} et retards
              </p>
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-[#F97316] shrink-0" />
        </button>
      )}

      {/* KPI Grid (2x3 mobile, 3x2 desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('abonnes', { statusFilter: 'Actif' })}
          className="text-left p-4 rounded-2xl bg-[#131F33] border border-[#243656] hover:border-[#F2C94C]/40 transition-colors"
        >
          <div className="flex items-center justify-between text-[#94A3B8] text-xs font-medium">
            <span>Abonnés actifs</span>
            <Users className="w-4 h-4 text-[#22C55E]" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-extrabold font-mono text-white tabular-nums">
            {activeCount}
            <span className="text-sm font-normal text-[#94A3B8]"> / {totalSubs}</span>
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">Accès en cours</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('abonnes', { statusFilter: 'Expire bientôt' })}
          className="text-left p-4 rounded-2xl bg-[#131F33] border border-[#243656] hover:border-[#EAB308]/50 transition-colors"
        >
          <div className="flex items-center justify-between text-[#94A3B8] text-xs font-medium">
            <span>À relancer</span>
            <Clock className="w-4 h-4 text-[#EAB308]" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-extrabold font-mono text-[#F2C94C] tabular-nums">
            {toFollowUpCount}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">Jour J & J-1 à J-{threshold}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('finances')}
          className="text-left p-4 rounded-2xl bg-[#131F33] border border-[#243656] hover:border-[#22C55E]/40 transition-colors"
        >
          <div className="flex items-center justify-between text-[#94A3B8] text-xs font-medium">
            <span>Revenus du mois</span>
            <Wallet className="w-4 h-4 text-[#F2C94C]" />
          </div>
          <p className="mt-2.5 text-lg sm:text-2xl font-extrabold font-mono text-white tabular-nums">
            {formatCFAShort(monthSummary.revenue)}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">Encaissés en F CFA</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('finances')}
          className="text-left p-4 rounded-2xl bg-[#131F33] border border-[#243656] hover:border-[#EF4444]/40 transition-colors"
        >
          <div className="flex items-center justify-between text-[#94A3B8] text-xs font-medium">
            <span>Dépenses du mois</span>
            <CreditCard className="w-4 h-4 text-[#94A3B8]" />
          </div>
          <p className="mt-2.5 text-lg sm:text-2xl font-extrabold font-mono text-white tabular-nums">
            {formatCFAShort(monthSummary.expenses)}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">Comptes, data, pub</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('finances')}
          className={`text-left p-4 rounded-2xl bg-[#131F33] border transition-colors ${
            isProfit ? 'border-[#22C55E]/35 hover:border-[#22C55E]/60' : 'border-[#EF4444]/45 hover:border-[#EF4444]/70'
          }`}
        >
          <div className="flex items-center justify-between text-[#94A3B8] text-xs font-medium">
            <span>Bénéfice net</span>
            {isProfit ? (
              <TrendingUp className="w-4 h-4 text-[#22C55E]" />
            ) : (
              <TrendingDown className="w-4 h-4 text-[#EF4444]" />
            )}
          </div>
          <p
            className={`mt-2.5 text-lg sm:text-2xl font-extrabold font-mono tabular-nums ${
              isProfit ? 'text-[#22C55E]' : 'text-[#EF4444]'
            }`}
          >
            {isProfit ? '+' : ''}
            {formatCFAShort(monthSummary.net)}
          </p>
          <p className={`mt-1 text-xs font-medium ${isProfit ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
            {isProfit ? `Marge : ${monthSummary.marginPercent}%` : `Alerte perte (${monthSummary.marginPercent}%)`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('abonnes', { statusFilter: 'Attente paiement' })}
          className="text-left p-4 rounded-2xl bg-[#131F33] border border-[#243656] hover:border-[#3B82F6]/40 transition-colors"
        >
          <div className="flex items-center justify-between text-[#94A3B8] text-xs font-medium">
            <span>En attente</span>
            <Hourglass className="w-4 h-4 text-[#3B82F6]" />
          </div>
          <p className="mt-2.5 text-lg sm:text-2xl font-extrabold font-mono text-[#60A5FA] tabular-nums">
            {formatCFAShort(pendingAmount)}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">À encaisser après test</p>
        </button>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 2-View Swipeable Chart Carousel: Barres (Vue 1) & Courbe d'évolution (Vue 2) */}
        <section className="lg:col-span-7 p-4 sm:p-5 rounded-2xl bg-[#131F33] border border-[#243656] flex flex-col justify-between overflow-hidden">
          {/* Top carousel bar with discreet switcher */}
          <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white">
                {activeSlide === 0 ? 'Recettes vs Dépenses' : 'Courbe d’évolution'}
              </h2>
              <p className="text-xs text-[#94A3B8]">
                {activeSlide === 0
                  ? 'Évolution sur les 4 derniers mois (F CFA)'
                  : evolutionPeriod === '30j'
                    ? 'Bénéfice net cumulé sur 30 jours (F CFA)'
                    : 'Évolution mensuelle sur 6 mois (F CFA)'}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeSlide === 1 && (
                <div className="flex items-center p-0.5 rounded-lg bg-[#0B1320] border border-[#243656]">
                  {(
                    [
                      ['30j', '30 jours'],
                      ['6m', '6 mois'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setEvolutionPeriod(key)}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors whitespace-nowrap ${
                        evolutionPeriod === key
                          ? 'bg-[#1A2942] text-[#F2C94C]'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              <div
                className="flex items-center p-0.5 rounded-lg bg-[#0B1320] border border-[#243656]"
                role="tablist"
                aria-label="Choisir la vue du graphique"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSlide === 0}
                  onClick={() => goToSlide(0)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap ${
                    activeSlide === 0
                      ? 'bg-[#F2C94C] text-[#0B1320]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Barres
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSlide === 1}
                  onClick={() => goToSlide(1)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap ${
                    activeSlide === 1
                      ? 'bg-[#F2C94C] text-[#0B1320]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Courbe
                </button>
              </div>
            </div>
          </div>

          {/* Horizontal Scroll-Snap Slides (does not block vertical page scroll) */}
          <div
            ref={carouselRef}
            onScroll={handleCarouselScroll}
            className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth"
            style={{ touchAction: 'pan-x pan-y' }}
          >
            {/* VUE 1 — Diagramme en barres existant (inchangé) */}
            <div className="w-full shrink-0 snap-start snap-always">
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlySeries} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#243656" vertical={false} />
                    <XAxis dataKey="mois" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis
                      stroke="#94A3B8"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                    />
                    <Tooltip content={<DarkTooltip />} cursor={{ fill: 'rgba(242,201,76,0.06)' }} />
                    <Bar dataKey="Recettes" fill="#22C55E" radius={[6, 6, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                    <Bar dataKey="Dépenses" fill="#EF4444" radius={[6, 6, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                    <Bar dataKey="Bénéfice" fill="#F2C94C" radius={[6, 6, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* VUE 2 — Courbe d'évolution de l'activité */}
            <div className="w-full shrink-0 snap-start snap-always">
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={evolutionSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="azGoldArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#F2C94C" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#F2C94C" stopOpacity={0.01} />
                      </linearGradient>
                      <linearGradient id="azGreenArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22C55E" stopOpacity={0.14} />
                        <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#243656" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#94A3B8"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      minTickGap={evolutionPeriod === '30j' ? 22 : 8}
                    />
                    <YAxis
                      stroke="#94A3B8"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      content={<EvolutionTooltip />}
                      cursor={{ stroke: 'rgba(242,201,76,0.35)', strokeWidth: 1, strokeDasharray: '4 4' }}
                    />
                    {hasNegativeEvolution && (
                      <ReferenceLine y={0} stroke="#94A3B8" strokeOpacity={0.5} strokeDasharray="4 4" />
                    )}
                    <Area
                      type="monotone"
                      dataKey="Recettes"
                      stroke="#22C55E"
                      strokeWidth={1.6}
                      fill="url(#azGreenArea)"
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="Bénéfice"
                      stroke="#F2C94C"
                      strokeWidth={2.5}
                      fill="url(#azGoldArea)"
                      activeDot={{ r: 5, fill: '#F2C94C', stroke: '#0B1320', strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Legend + clickable pagination dots */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#94A3B8]">
              {activeSlide === 0 ? (
                <>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#22C55E]" /> Recettes
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#EF4444]" /> Dépenses
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#F2C94C]" /> Bénéfice net
                  </span>
                </>
              ) : (
                <>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F2C94C]" /> Bénéfice net
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" /> Recettes
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0" aria-label="Pagination du carrousel">
              <button
                type="button"
                onClick={() => goToSlide(0)}
                aria-label="Afficher le graphique en barres"
                className={`h-1.5 rounded-full transition-all ${
                  activeSlide === 0 ? 'w-5 bg-[#F2C94C]' : 'w-1.5 bg-[#64748B]/70 hover:bg-[#94A3B8]'
                }`}
              />
              <button
                type="button"
                onClick={() => goToSlide(1)}
                aria-label="Afficher la courbe d’évolution"
                className={`h-1.5 rounded-full transition-all ${
                  activeSlide === 1 ? 'w-5 bg-[#F2C94C]' : 'w-1.5 bg-[#64748B]/70 hover:bg-[#94A3B8]'
                }`}
              />
            </div>
          </div>
        </section>

        {/* Donut: Répartition par statut */}
        <section className="lg:col-span-5 p-4 sm:p-5 rounded-2xl bg-[#131F33] border border-[#243656] flex flex-col">
          <div className="mb-2">
            <h2 className="text-base font-bold text-white">Abonnés par statut</h2>
            <p className="text-xs text-[#94A3B8]">{totalSubs} fiche{totalSubs > 1 ? 's' : ''} enregistrée{totalSubs > 1 ? 's' : ''}</p>
          </div>

          {statusPieData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 text-sm text-[#94A3B8]">
              Aucun abonné enregistré
            </div>
          ) : (
            <>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                      stroke="#131F33"
                      strokeWidth={2}
                      isAnimationActive={false}
                    >
                      {statusPieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<DarkTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                {statusPieData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[#94A3B8] truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate">{item.name}</span>
                    </span>
                    <span className="font-mono font-bold text-white tabular-nums">{item.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Platform Breakdown */}
      <section className="p-4 sm:p-5 rounded-2xl bg-[#131F33] border border-[#243656]">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-white">Performance par plateforme</h2>
            <p className="text-xs text-[#94A3B8]">Abonnés actifs & revenus encaissés ce mois</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {platformStats.map((item) => {
            const maxRev = Math.max(1, ...platformStats.map((p) => p.revenue));
            const widthPct = Math.round((item.revenue / maxRev) * 100);
            return (
              <div key={item.platform} className="p-4 rounded-xl bg-[#0B1320] border border-[#243656]/70">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">{item.platform}</span>
                  <span
                    className="text-xs font-mono font-bold px-2 py-0.5 rounded-md tabular-nums"
                    style={{
                      backgroundColor: `${item.color}22`,
                      color: item.color,
                    }}
                  >
                    {item.count} abonné{item.count > 1 ? 's' : ''}
                  </span>
                </div>
                <p className="mt-3 text-xl font-extrabold font-mono text-white tabular-nums">
                  {formatCFA(item.revenue)}
                </p>
                <div className="mt-3 h-2 w-full rounded-full bg-[#131F33] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${Math.max(item.revenue > 0 ? 8 : 0, widthPct)}%`, backgroundColor: item.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
