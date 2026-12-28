import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Copy,
  Plus,
  Pencil,
  Trash2,
  Users,
  RefreshCw,
  X,
  Server,
  Calendar,
} from 'lucide-react';
import type {
  AppSettings,
  MasterAccount,
  Platform,
  ServiceDefinition,
  Subscriber,
  TransactionPaymentMethod,
} from '../types';
import {
  computeSubscriberStatus,
  diffDaysISO,
  EXPENSE_PAYMENT_METHODS,
  formatCFA,
  formatDateFR,
  getMasterAccountUsage,
  getPlatformColor,
  getTodayISO,
  previewAccountRenewal,
  STATUS_COLORS,
  TRANSACTION_PAYMENT_COLORS,
  uid,
} from '../utils/logic';
import { ConfirmModal } from './ConfirmModal';

interface AccountsViewProps {
  masterAccounts: MasterAccount[];
  subscribers: Subscriber[];
  settings: AppSettings;
  services: ServiceDefinition[];
  onSaveAccount: (
    account: MasterAccount,
    isNew: boolean,
    options?: { autoExpense: boolean; paymentMethod: TransactionPaymentMethod }
  ) => void;
  onDeleteAccount: (account: MasterAccount) => void;
  onRenewSupplier: (account: MasterAccount, paymentMethod: TransactionPaymentMethod) => void;
  onCopy: (text: string, label?: string) => void;
}

export const AccountsView: React.FC<AccountsViewProps> = ({
  masterAccounts,
  subscribers,
  settings,
  services,
  onSaveAccount,
  onDeleteAccount,
  onRenewSupplier,
  onCopy,
}) => {
  const today = getTodayISO();
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [inspectAccount, setInspectAccount] = useState<MasterAccount | null>(null);
  const [editingAccount, setEditingAccount] = useState<MasterAccount | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [renewModalAccount, setRenewModalAccount] = useState<MasterAccount | null>(null);
  const [renewPayMethod, setRenewPayMethod] = useState<TransactionPaymentMethod>('Wave');
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState<MasterAccount | null>(null);

  // Form state
  const [platform, setPlatform] = useState<Platform>('Netflix');
  const [label, setLabel] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [maxProfiles, setMaxProfiles] = useState(5);
  const [monthlyCost, setMonthlyCost] = useState(4500);
  const [renewalDate, setRenewalDate] = useState(today);
  const [notes, setNotes] = useState('');
  const [accountPayMethod, setAccountPayMethod] = useState<TransactionPaymentMethod>('Wave');
  const [autoAddExpense, setAutoAddExpense] = useState(true);
  const [formError, setFormError] = useState('');

  const openAdd = () => {
    setEditingAccount(null);
    setPlatform('Netflix');
    setLabel('');
    setEmail('');
    setPassword('');
    setMaxProfiles(5);
    setMonthlyCost(4500);
    setRenewalDate(today);
    setNotes('');
    setAccountPayMethod('Wave');
    setAutoAddExpense(true);
    setFormError('');
    setIsFormOpen(true);
  };

  const openEdit = (acc: MasterAccount) => {
    setEditingAccount(acc);
    setPlatform(acc.platform);
    setLabel(acc.label);
    setEmail(acc.email);
    setPassword(acc.password);
    setMaxProfiles(acc.maxProfiles);
    setMonthlyCost(acc.monthlyCost);
    setRenewalDate(acc.renewalDate);
    setNotes(acc.notes);
    setAutoAddExpense(false);
    setFormError('');
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setFormError('L’adresse e-mail et le mot de passe sont obligatoires.');
      return;
    }
    const isNew = !editingAccount;
    const saved: MasterAccount = {
      id: editingAccount ? editingAccount.id : uid('acc'),
      platform,
      label: label.trim() || `${platform} Principal`,
      email: email.trim(),
      password: password.trim(),
      maxProfiles: Math.max(1, Number(maxProfiles) || 1),
      monthlyCost: Math.max(0, Number(monthlyCost) || 0),
      renewalDate,
      notes: notes.trim(),
    };
    onSaveAccount(
      saved,
      isNew,
      isNew ? { autoExpense: autoAddExpense, paymentMethod: accountPayMethod } : undefined
    );
    setIsFormOpen(false);
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? !settings.hidePasswordsByDefault),
    }));
  };

  const isRevealed = (id: string) => revealedIds[id] ?? !settings.hidePasswordsByDefault;

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            Comptes maîtres
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
            {masterAccounts.length} compte{masterAccounts.length > 1 ? 's' : ''} fournisseur{masterAccounts.length > 1 ? 's' : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl az-gold-gradient text-xs font-bold text-[#0B1320] hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nouveau compte
        </button>
      </div>

      {masterAccounts.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#131F33] border border-[#243656] text-center">
          <Server className="w-10 h-10 text-[#94A3B8]/60 mx-auto" />
          <h2 className="mt-3 text-base font-bold text-white">Aucun compte maître</h2>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Ajoutez vos comptes Netflix, Prime Video ou Crunchyroll pour suivre les places disponibles.
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="mt-4 px-5 py-2.5 rounded-xl az-gold-gradient text-xs font-bold text-[#0B1320]"
          >
            Ajouter un compte maître
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {masterAccounts.map((acc) => {
            const usage = getMasterAccountUsage(acc, subscribers);
            const platformColor = getPlatformColor(acc.platform, services);
            const revealed = isRevealed(acc.id);
            const daysLeft = diffDaysISO(acc.renewalDate, today);
            const renewUrgent = daysLeft <= settings.alertThresholdDays;

            return (
              <article
                key={acc.id}
                className="p-4 sm:p-5 rounded-2xl bg-[#131F33] border border-[#243656] space-y-4 hover:border-[#334C78] transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span
                      className="inline-block text-xs font-bold px-2.5 py-0.5 rounded-md"
                      style={{ backgroundColor: `${platformColor}22`, color: platformColor }}
                    >
                      {acc.platform}
                    </span>
                    <h2 className="mt-2 text-base font-bold text-white truncate">{acc.label}</h2>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 ${
                      usage.isFull
                        ? 'bg-[#EF4444]/20 text-[#FCA5A5]'
                        : 'bg-[#22C55E]/20 text-[#86EFAC]'
                    }`}
                  >
                    {usage.isFull
                      ? 'Complet'
                      : `${usage.remaining} libre${usage.remaining > 1 ? 's' : ''}`}
                  </span>
                </div>

                {/* Credentials */}
                <div className="space-y-2 p-3 rounded-xl bg-[#0B1320] border border-[#243656]/70">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#94A3B8] truncate font-mono">{acc.email}</span>
                    <button
                      type="button"
                      onClick={() => onCopy(acc.email, 'E-mail copié !')}
                      aria-label={`Copier l'e-mail de ${acc.label}`}
                      className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F2C94C] shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-[#243656]/60">
                    <span className="font-mono text-white tracking-wider truncate">
                      {revealed ? acc.password : '••••••••••••'}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleReveal(acc.id)}
                        aria-label={revealed ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                        className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white"
                      >
                        {revealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onCopy(acc.password, 'Mot de passe copié !')}
                        aria-label={`Copier le mot de passe de ${acc.label}`}
                        className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F2C94C]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Capacity Bar */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-[#94A3B8] font-medium">Occupation des profils</span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      {usage.occupied} / {acc.maxProfiles}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#0B1320] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.round(usage.ratio * 100)}%`,
                        backgroundColor: usage.isFull ? '#EF4444' : platformColor,
                      }}
                    />
                  </div>
                </div>

                {/* Cost & Renewal */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                  <div className="flex items-center gap-1.5 text-[#94A3B8]">
                    <Calendar className={`w-3.5 h-3.5 ${renewUrgent ? 'text-[#F2C94C]' : ''}`} />
                    <span>
                      Renouvellement :{' '}
                      <strong className={`font-mono ${renewUrgent ? 'text-[#F2C94C]' : 'text-white'}`}>
                        {formatDateFR(acc.renewalDate)}
                      </strong>
                    </span>
                  </div>
                  <span className="font-mono font-bold text-white tabular-nums">
                    Coût : {formatCFA(acc.monthlyCost)}/mois
                  </span>
                </div>

                {/* Actions */}
                <div className="space-y-2 pt-2 border-t border-[#243656]/70">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectAccount(acc)}
                      className="h-10 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-xs font-semibold text-white hover:border-[#F2C94C]/50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Users className="w-3.5 h-3.5 text-[#F2C94C]" />
                      Profils ({usage.linked.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRenewPayMethod('Wave');
                        setRenewModalAccount(acc);
                      }}
                      className="h-10 px-3 rounded-xl bg-[#F2C94C]/15 border border-[#F2C94C]/35 text-xs font-bold text-[#F2C94C] hover:bg-[#F2C94C]/25 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Renouveler
                    </button>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(acc)}
                      aria-label={`Modifier ${acc.label}`}
                      className="h-9 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-xs font-medium text-[#94A3B8] hover:text-[#F2C94C] flex items-center gap-1.5"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Modifier
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAccount(acc)}
                      aria-label={`Supprimer ${acc.label}`}
                      className="h-9 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-xs font-medium text-[#94A3B8] hover:text-[#EF4444] flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Supprimer
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Inspect linked subscribers modal */}
      {inspectAccount && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4 animate-az-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#131F33] border border-[#243656] overflow-hidden animate-az-slide-up">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#243656]">
              <div>
                <h3 className="text-base font-bold text-white">{inspectAccount.label}</h3>
                <p className="text-xs font-mono text-[#94A3B8]">{inspectAccount.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setInspectAccount(null)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-lg bg-[#0B1320] flex items-center justify-center text-[#94A3B8] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-2.5">
              {getMasterAccountUsage(inspectAccount, subscribers).linked.length === 0 ? (
                <p className="text-sm text-[#94A3B8] text-center py-6">
                  Aucun abonné n’est encore rattaché à ce compte maître.
                </p>
              ) : (
                getMasterAccountUsage(inspectAccount, subscribers).linked.map((sub) => {
                  const status = computeSubscriberStatus(sub, today, settings.alertThresholdDays);
                  const c = STATUS_COLORS[status];
                  return (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0B1320] border border-[#243656]/70"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">{sub.fullName}</p>
                        <p className="text-xs text-[#94A3B8] mt-0.5">
                          <span className="text-white font-semibold">{sub.profileName}</span> · PIN{' '}
                          <span className="font-mono text-[#F2C94C]">{sub.profilePin}</span> · Fin{' '}
                          <span className="font-mono">{formatDateFR(sub.endDate)}</span>
                        </p>
                      </div>
                      <span
                        className="px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap shrink-0"
                        style={{ backgroundColor: `${c}20`, color: c }}
                      >
                        {status}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Supplier renewal confirmation modal */}
      {renewModalAccount && (() => {
        const renewPreview = previewAccountRenewal(renewModalAccount, today);
        return (
          <div
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-az-fade-in"
            role="dialog"
            aria-modal="true"
            onClick={() => setRenewModalAccount(null)}
          >
            <div
              className="w-full max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#131F33] border border-[#F2C94C]/35 p-5 space-y-4 animate-az-slide-up shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-white">Confirmer le renouvellement ?</h3>
                <button
                  type="button"
                  onClick={() => setRenewModalAccount(null)}
                  aria-label="Fermer"
                  className="w-9 h-9 rounded-lg bg-[#0B1320] flex items-center justify-center text-[#94A3B8] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Compte maître</span>
                  <span className="font-bold text-white truncate">{renewModalAccount.label}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Nouvelle échéance</span>
                  <span className="font-mono font-bold text-[#86EFAC]">
                    {formatDateFR(renewPreview.nextRenewalDate)} (+30j)
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#243656]/70">
                  <span className="text-[#94A3B8]">Ajouté en Dépense</span>
                  <span className="font-mono font-bold text-[#FCA5A5]">
                    -{formatCFA(renewPreview.amount)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Moyen sélectionné</span>
                  <span className="font-semibold text-white">{renewPayMethod}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {EXPENSE_PAYMENT_METHODS.map((m) => {
                  const active = renewPayMethod === m;
                  const c = TRANSACTION_PAYMENT_COLORS[m];
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setRenewPayMethod(m)}
                      className="h-11 px-4 rounded-xl border text-sm font-semibold flex items-center justify-between"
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
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setRenewModalAccount(null)}
                  className="flex-1 h-11 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-[#94A3B8] hover:text-white"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRenewSupplier(renewModalAccount, renewPayMethod);
                    setRenewModalAccount(null);
                  }}
                  className="flex-[1.5] h-11 px-3 rounded-xl az-gold-gradient text-xs sm:text-sm font-bold text-[#0B1320] whitespace-nowrap"
                >
                  Confirmer le renouvellement
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Add/Edit Account Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4 animate-az-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#131F33] border border-[#243656] overflow-hidden animate-az-slide-up">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#243656]">
              <h3 className="text-base font-bold text-white">
                {editingAccount ? 'Modifier le compte maître' : 'Nouveau compte maître'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-lg bg-[#0B1320] flex items-center justify-center text-[#94A3B8] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-3.5">
              {formError && (
                <p className="text-xs text-[#FCA5A5] bg-[#EF4444]/15 border border-[#EF4444]/40 p-3 rounded-xl">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="acc-plat" className="block text-xs font-medium text-[#94A3B8] mb-1">
                    Plateforme
                  </label>
                  <select
                    id="acc-plat"
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value as Platform)}
                    className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white"
                  >
                    {services.map((srv) => (
                      <option key={srv.id} value={srv.name}>
                        {srv.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="acc-label" className="block text-xs font-medium text-[#94A3B8] mb-1">
                    Nom court
                  </label>
                  <input
                    id="acc-label"
                    type="text"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Ex : Netflix 4K #2"
                    className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="acc-email" className="block text-xs font-medium text-[#94A3B8] mb-1">
                  Adresse e-mail *
                </label>
                <input
                  id="acc-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="compte@exemple.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white"
                />
              </div>
              <div>
                <label htmlFor="acc-pass" className="block text-xs font-medium text-[#94A3B8] mb-1">
                  Mot de passe *
                </label>
                <input
                  id="acc-pass"
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mot de passe du fournisseur"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="acc-max" className="block text-xs font-medium text-[#94A3B8] mb-1">
                    Capacité profils
                  </label>
                  <input
                    id="acc-max"
                    type="number"
                    min={1}
                    max={20}
                    value={maxProfiles}
                    onChange={(e) => setMaxProfiles(Number(e.target.value))}
                    className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white"
                  />
                </div>
                <div>
                  <label htmlFor="acc-cost" className="block text-xs font-medium text-[#94A3B8] mb-1">
                    Coût mensuel (F CFA)
                  </label>
                  <input
                    id="acc-cost"
                    type="number"
                    min={0}
                    step={50}
                    value={monthlyCost}
                    onChange={(e) => setMonthlyCost(Number(e.target.value))}
                    className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="acc-renew" className="block text-xs font-medium text-[#94A3B8] mb-1">
                  Date de renouvellement fournisseur
                </label>
                <input
                  id="acc-renew"
                  type="date"
                  value={renewalDate}
                  onChange={(e) => setRenewalDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white"
                />
              </div>

              {!editingAccount && (
                <div className="space-y-3 p-3.5 rounded-xl bg-[#0B1320] border border-[#243656]">
                  <div>
                    <label htmlFor="acc-pay" className="block text-xs font-medium text-[#94A3B8] mb-1">
                      Moyen de paiement
                    </label>
                    <select
                      id="acc-pay"
                      value={accountPayMethod}
                      onChange={(e) => setAccountPayMethod(e.target.value as TransactionPaymentMethod)}
                      className="w-full h-10 px-3 rounded-xl bg-[#131F33] border border-[#243656] text-sm text-white"
                    >
                      {EXPENSE_PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoAddExpense}
                      onChange={(e) => setAutoAddExpense(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#F2C94C] shrink-0"
                    />
                    <span className="text-xs text-[#E2E8F0] leading-snug">
                      Enregistrer automatiquement dans <strong className="text-[#F2C94C]">Dépenses</strong> (Finances)
                    </span>
                  </label>
                </div>
              )}

              <div>
                <label htmlFor="acc-notes" className="block text-xs font-medium text-[#94A3B8] mb-1">
                  Notes
                </label>
                <textarea
                  id="acc-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white resize-none"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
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

      {/* Double-Confirm delete master account modal */}
      <ConfirmModal
        isOpen={Boolean(confirmDeleteAccount)}
        variant="danger"
        title="Confirmer la suppression"
        message={
          confirmDeleteAccount ? (
            <>
              Voulez-vous vraiment supprimer le compte{' '}
              <strong className="text-white">{confirmDeleteAccount.label}</strong> (
              <span className="font-mono text-xs">{confirmDeleteAccount.email}</span>) ?
            </>
          ) : null
        }
        doubleConfirmLabel="Je confirme cette suppression définitive"
        cancelLabel="Annuler"
        confirmLabel="Oui, supprimer"
        onCancel={() => setConfirmDeleteAccount(null)}
        onConfirm={() => {
          if (confirmDeleteAccount) {
            onDeleteAccount(confirmDeleteAccount);
            setConfirmDeleteAccount(null);
          }
        }}
      />
    </div>
  );
};
