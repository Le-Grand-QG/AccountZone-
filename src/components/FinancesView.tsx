import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  TrendingUp,
  TrendingDown,
  Pencil,
  Trash2,
  X,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import type {
  ExpenseCategory,
  Transaction,
  TransactionPaymentMethod,
  TransactionType,
} from '../types';
import {
  buildMonthlySeries,
  computePeriodSummary,
  EXPENSE_PAYMENT_METHODS,
  formatCFA,
  formatCFAShort,
  formatDateFR,
  formatMonthLabelFR,
  getMonthKey,
  getTodayISO,
  PAID_PAYMENT_METHODS,
  shiftMonthKey,
  TRANSACTION_PAYMENT_COLORS,
  uid,
} from '../utils/logic';
import { ConfirmModal } from './ConfirmModal';

interface FinancesViewProps {
  transactions: Transaction[];
  onSaveTransaction: (tx: Transaction, isNew: boolean) => void;
  onDeleteTransaction: (tx: Transaction) => void;
  externalAddTrigger?: { type: TransactionType; ts: number } | null;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Achat/Renouvellement Comptes',
  'Internet/Data',
  'Publicité Facebook/WhatsApp',
  'Frais mobile money',
  'Autres',
];

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-[#0B1320] border border-[#243656] px-3 py-2 shadow-xl text-xs">
      {label && <p className="font-semibold text-white mb-1">{label}</p>}
      {payload.map((entry: any) => (
        <div key={entry.name} className="flex items-center justify-between gap-3 py-0.5">
          <span className="text-[#94A3B8]">{entry.name}</span>
          <span className="font-mono font-bold text-white tabular-nums">
            {formatCFA(entry.value)}
          </span>
        </div>
      ))}
    </div>
  );
};

export const FinancesView: React.FC<FinancesViewProps> = ({
  transactions,
  onSaveTransaction,
  onDeleteTransaction,
  externalAddTrigger,
}) => {
  const today = getTodayISO();
  const currentMonth = getMonthKey(today);

  const [periodMode, setPeriodMode] = useState<'month' | 'ALL'>('month');
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [ledgerFilter, setLedgerFilter] = useState<'tout' | TransactionType>('tout');

  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [txType, setTxType] = useState<TransactionType>('depense');
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState<ExpenseCategory | 'Abonnement'>('Achat/Renouvellement Comptes');
  const [paymentMethod, setPaymentMethod] = useState<TransactionPaymentMethod>('Wave');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [confirmDeleteTx, setConfirmDeleteTx] = useState<Transaction | null>(null);

  React.useEffect(() => {
    if (externalAddTrigger) {
      openAddTx(externalAddTrigger.type);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalAddTrigger?.ts]);

  const safeTransactions = useMemo(
    () => (Array.isArray(transactions) ? transactions.filter(Boolean) : []),
    [transactions]
  );
  const activePeriod = periodMode === 'ALL' ? 'ALL' : selectedMonth;
  const summary = useMemo(
    () => computePeriodSummary(safeTransactions, activePeriod),
    [safeTransactions, activePeriod]
  );
  const monthlySeries = useMemo(
    () => buildMonthlySeries(safeTransactions, currentMonth, 4),
    [safeTransactions, currentMonth]
  );

  const visibleLedger = (Array.isArray(summary.filtered) ? summary.filtered : []).filter((t) =>
    t && (ledgerFilter === 'tout' ? true : t.type === ledgerFilter)
  );

  const openAddTx = (type: TransactionType) => {
    setEditingTx(null);
    setTxType(type);
    setLabel('');
    setAmount('');
    setDate(today);
    setCategory(type === 'depense' ? 'Achat/Renouvellement Comptes' : 'Abonnement');
    setPaymentMethod('Orange Money');
    setNotes('');
    setFormError('');
    setIsTxModalOpen(true);
  };

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setTxType(tx.type);
    setLabel(tx.label);
    setAmount(String(tx.amount));
    setDate(tx.date);
    setCategory(tx.category);
    setPaymentMethod(tx.paymentMethod);
    setNotes(tx.notes ?? '');
    setFormError('');
    setIsTxModalOpen(true);
  };

  const handleSubmitTx = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!label.trim()) {
      setFormError('Veuillez saisir un libellé.');
      return;
    }
    if (!Number.isFinite(num) || num <= 0) {
      setFormError('Veuillez saisir un montant valide supérieur à 0.');
      return;
    }
    const saved: Transaction = {
      id: editingTx ? editingTx.id : uid('tx'),
      type: txType,
      label: label.trim(),
      amount: Math.round(num),
      date,
      category: txType === 'recette' ? 'Abonnement' : category,
      paymentMethod,
      subscriberId: editingTx?.subscriberId,
      masterAccountId: editingTx?.masterAccountId,
      platform: editingTx?.platform,
      notes: notes.trim() || undefined,
    };
    onSaveTransaction(saved, !editingTx);
    setIsTxModalOpen(false);
  };

  const isProfit = summary.net >= 0;
  const activePaymentDonut = summary.byPaymentMethod.filter((m) => m.value > 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            Finances
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
            {periodMode === 'ALL' ? 'Cumul de tous les mois' : formatMonthLabelFR(selectedMonth)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openAddTx('recette')}
            className="h-10 px-3 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/35 text-xs font-bold text-[#86EFAC] hover:bg-[#22C55E]/25 whitespace-nowrap"
          >
            + Recette
          </button>
          <button
            type="button"
            onClick={() => openAddTx('depense')}
            className="h-10 px-3.5 rounded-xl az-gold-gradient text-xs font-bold text-[#0B1320] hover:opacity-95 whitespace-nowrap flex items-center gap-1"
          >
            <Plus className="w-4 h-4" />
            Dépense
          </button>
        </div>
      </div>

      {/* Period Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-2 rounded-2xl bg-[#131F33] border border-[#243656]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setPeriodMode('month');
              setSelectedMonth(currentMonth);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              periodMode === 'month' && selectedMonth === currentMonth
                ? 'bg-[#F2C94C] text-[#0B1320]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Ce mois
          </button>
          <button
            type="button"
            onClick={() => {
              setPeriodMode('month');
              setSelectedMonth(shiftMonthKey(currentMonth, -1));
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              periodMode === 'month' && selectedMonth === shiftMonthKey(currentMonth, -1)
                ? 'bg-[#F2C94C] text-[#0B1320]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Mois préc.
          </button>
          <button
            type="button"
            onClick={() => setPeriodMode('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              periodMode === 'ALL' ? 'bg-[#F2C94C] text-[#0B1320]' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Tout
          </button>
        </div>

        {periodMode === 'month' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
              aria-label="Mois précédent"
              className="w-8 h-8 rounded-lg bg-[#0B1320] border border-[#243656] flex items-center justify-center text-[#94A3B8] hover:text-white"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold text-white min-w-[100px] text-center">
              {formatMonthLabelFR(selectedMonth)}
            </span>
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
              aria-label="Mois suivant"
              className="w-8 h-8 rounded-lg bg-[#0B1320] border border-[#243656] flex items-center justify-center text-[#94A3B8] hover:text-white"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Profit / Loss Hero Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-2xl bg-[#131F33] border border-[#243656]">
          <p className="text-xs font-medium text-[#94A3B8]">Total argent gagné</p>
          <p className="mt-2 text-2xl font-extrabold font-mono text-[#22C55E] tabular-nums">
            +{formatCFA(summary.revenue)}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[#131F33] border border-[#243656]">
          <p className="text-xs font-medium text-[#94A3B8]">Total argent dépensé</p>
          <p className="mt-2 text-2xl font-extrabold font-mono text-[#EF4444] tabular-nums">
            -{formatCFA(summary.expenses)}
          </p>
        </div>
        <div
          className={`p-4 rounded-2xl border ${
            isProfit
              ? 'bg-[#0F221A] border-[#22C55E]/40'
              : 'bg-[#261217] border-[#EF4444]/45'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className={isProfit ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'}>
              {isProfit ? 'BÉNÉFICE NET' : 'PERTE NETTE'}
            </span>
            {isProfit ? (
              <TrendingUp className="w-4 h-4 text-[#22C55E]" />
            ) : (
              <TrendingDown className="w-4 h-4 text-[#EF4444]" />
            )}
          </div>
          <p
            className={`mt-2 text-2xl font-extrabold font-mono tabular-nums ${
              isProfit ? 'text-[#22C55E]' : 'text-[#EF4444]'
            }`}
          >
            {isProfit ? '+' : ''}
            {formatCFA(summary.net)}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Taux de rentabilité :{' '}
            <strong className={`font-mono ${isProfit ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'}`}>
              {summary.marginPercent}%
            </strong>
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Donut par moyen de paiement */}
        <section className="lg:col-span-5 p-4 sm:p-5 rounded-2xl bg-[#131F33] border border-[#243656] flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Encaissements par moyen</h2>
            <p className="text-xs text-[#94A3B8] mb-4">Orange Money · MTN Money · Wave</p>
          </div>
          {activePaymentDonut.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-[#94A3B8]">
              Aucune recette sur cette période
            </div>
          ) : (
            <div className="h-56 w-full my-auto">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={activePaymentDonut}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={3}
                    stroke="#131F33"
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {activePaymentDonut.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-2 space-y-2 text-xs">
            {summary.byPaymentMethod.map((item) => (
              <div key={item.name} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[#94A3B8]">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name}
                </span>
                <span className="font-mono font-bold text-white tabular-nums">
                  {formatCFA(item.value)}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Dépenses par catégorie & Évolution */}
        <div className="lg:col-span-7 space-y-4">
          <section className="p-4 sm:p-5 rounded-2xl bg-[#131F33] border border-[#243656]">
            <h2 className="text-base font-bold text-white">Dépenses par catégorie</h2>
            <p className="text-xs text-[#94A3B8] mb-3">Ventilation des coûts sur la période</p>
            {summary.byExpenseCategory.length === 0 ? (
              <p className="text-sm text-[#94A3B8] py-4">Aucune dépense enregistrée sur cette période.</p>
            ) : (
              <div className="space-y-3">
                {summary.byExpenseCategory.map((cat) => {
                  const pct = summary.expenses > 0 ? Math.round((cat.value / summary.expenses) * 100) : 0;
                  return (
                    <div key={cat.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="text-white truncate">{cat.name}</span>
                        <span className="font-mono text-[#94A3B8] tabular-nums shrink-0">
                          <strong className="text-white">{formatCFAShort(cat.value)}</strong> · {pct}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#0B1320] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#F2C94C]"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="p-4 sm:p-5 rounded-2xl bg-[#131F33] border border-[#243656]">
            <h2 className="text-base font-bold text-white mb-3">Évolution mensuelle</h2>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} margin={{ top: 4, right: 4, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#243656" vertical={false} />
                  <XAxis dataKey="mois" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                  <Bar dataKey="Recettes" fill="#22C55E" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                  <Bar dataKey="Dépenses" fill="#EF4444" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                  <Bar dataKey="Bénéfice" fill="#F2C94C" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      </div>

      {/* Transaction Ledger */}
      <section className="rounded-2xl bg-[#131F33] border border-[#243656] overflow-hidden">
        <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#243656]">
          <h2 className="text-base font-bold text-white">Journal des transactions</h2>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B1320] border border-[#243656]">
            {([
              ['tout', 'Tout'],
              ['recette', 'Recettes'],
              ['depense', 'Dépenses'],
            ] as const).map(([key, text]) => (
              <button
                key={key}
                type="button"
                onClick={() => setLedgerFilter(key)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  ledgerFilter === key
                    ? 'bg-[#F2C94C] text-[#0B1320]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {text}
              </button>
            ))}
          </div>
        </div>

        {visibleLedger.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#94A3B8]">
            Aucune transaction pour ce filtre.
          </div>
        ) : (
          <div className="divide-y divide-[#243656]/70">
            {visibleLedger.map((tx) => {
              const isRecette = tx.type === 'recette';
              const payColor = TRANSACTION_PAYMENT_COLORS[tx.paymentMethod] ?? '#94A3B8';
              return (
                <div
                  key={tx.id}
                  className="p-4 flex items-center justify-between gap-3 hover:bg-[#1A2942]/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isRecette ? 'bg-[#22C55E]/15 text-[#22C55E]' : 'bg-[#EF4444]/15 text-[#EF4444]'
                      }`}
                    >
                      {isRecette ? (
                        <ArrowDownRight className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{tx.label}</p>
                      <p className="text-xs text-[#94A3B8] mt-0.5 flex flex-wrap items-center gap-x-1.5">
                        <span className="font-mono">{formatDateFR(tx.date)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{tx.category}</span>
                        <span aria-hidden="true">·</span>
                        <span style={{ color: payColor }}>{tx.paymentMethod}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-mono font-bold tabular-nums whitespace-nowrap ${
                        isRecette ? 'text-[#22C55E]' : 'text-[#EF4444]'
                      }`}
                    >
                      {isRecette ? '+' : '-'}
                      {formatCFAShort(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditTx(tx)}
                      aria-label={`Modifier ${tx.label}`}
                      className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F2C94C]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteTx(tx)}
                      aria-label={`Supprimer ${tx.label}`}
                      className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#EF4444]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add / Edit Transaction Modal */}
      {isTxModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4 animate-az-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#131F33] border border-[#243656] overflow-hidden animate-az-slide-up">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#243656]">
              <h3 className="text-base font-bold text-white">
                {editingTx
                  ? 'Modifier la transaction'
                  : txType === 'depense'
                    ? 'Ajouter une dépense'
                    : 'Ajouter une recette'}
              </h3>
              <button
                type="button"
                onClick={() => setIsTxModalOpen(false)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-lg bg-[#0B1320] flex items-center justify-center text-[#94A3B8] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitTx} className="p-5 space-y-3.5">
              {formError && (
                <p className="text-xs text-[#FCA5A5] bg-[#EF4444]/15 border border-[#EF4444]/40 p-3 rounded-xl">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0B1320] border border-[#243656]">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('depense');
                    setCategory('Achat/Renouvellement Comptes');
                  }}
                  className={`h-9 rounded-lg text-xs font-bold ${
                    txType === 'depense' ? 'bg-[#EF4444] text-white' : 'text-[#94A3B8]'
                  }`}
                >
                  Dépense
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('recette');
                    setCategory('Abonnement');
                    if (paymentMethod === 'Espèces') setPaymentMethod('Wave');
                  }}
                  className={`h-9 rounded-lg text-xs font-bold ${
                    txType === 'recette' ? 'bg-[#22C55E] text-[#0B1320]' : 'text-[#94A3B8]'
                  }`}
                >
                  Recette
                </button>
              </div>
              <div>
                <label htmlFor="tx-label" className="block text-xs font-medium text-[#94A3B8] mb-1">
                  Libellé *
                </label>
                <input
                  id="tx-label"
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={txType === 'depense' ? 'Ex : Boost pub Facebook' : 'Ex : Pack 2 accès Netflix'}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tx-amount" className="block text-xs font-medium text-[#94A3B8] mb-1">
                    Montant (F CFA) *
                  </label>
                  <input
                    id="tx-amount"
                    type="number"
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="2500"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white"
                  />
                </div>
                <div>
                  <label htmlFor="tx-date" className="block text-xs font-medium text-[#94A3B8] mb-1">
                    Date
                  </label>
                  <input
                    id="tx-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white"
                  />
                </div>
              </div>
              {txType === 'depense' && (
                <div>
                  <label htmlFor="tx-cat" className="block text-xs font-medium text-[#94A3B8] mb-1">
                    Catégorie
                  </label>
                  <select
                    id="tx-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label htmlFor="tx-pay" className="block text-xs font-medium text-[#94A3B8] mb-1">
                  Moyen de paiement
                </label>
                <select
                  id="tx-pay"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as TransactionPaymentMethod)}
                  className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white"
                >
                  {(txType === 'depense' ? EXPENSE_PAYMENT_METHODS : PAID_PAYMENT_METHODS).map(
                    (m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label htmlFor="tx-notes" className="block text-xs font-medium text-[#94A3B8] mb-1">
                  Notes
                </label>
                <input
                  id="tx-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTxModalOpen(false)}
                  className="flex-1 h-11 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-[#94A3B8]"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="flex-[1.4] h-11 rounded-xl az-gold-gradient text-sm font-bold text-[#0B1320]"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Double-Confirm delete transaction modal */}
      <ConfirmModal
        isOpen={Boolean(confirmDeleteTx)}
        variant="danger"
        title="Confirmer la suppression"
        message={
          confirmDeleteTx ? (
            <>
              Voulez-vous vraiment supprimer la transaction{' '}
              <strong className="text-white">{confirmDeleteTx.label}</strong> (
              <span
                className={`font-mono font-bold ${
                  confirmDeleteTx.type === 'recette' ? 'text-[#22C55E]' : 'text-[#EF4444]'
                }`}
              >
                {confirmDeleteTx.type === 'recette' ? '+' : '-'}
                {formatCFAShort(confirmDeleteTx.amount)}
              </span>
              ) ?
            </>
          ) : null
        }
        doubleConfirmLabel="Je confirme cette suppression définitive"
        cancelLabel="Annuler"
        confirmLabel="Oui, supprimer"
        onCancel={() => setConfirmDeleteTx(null)}
        onConfirm={() => {
          if (confirmDeleteTx) {
            onDeleteTransaction(confirmDeleteTx);
            setConfirmDeleteTx(null);
          }
        }}
      />
    </div>
  );
};
