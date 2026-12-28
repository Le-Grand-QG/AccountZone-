import React, { useEffect, useState } from 'react';
import { X, Gift, AlertTriangle } from 'lucide-react';
import type {
  AppSettings,
  DeviceType,
  MasterAccount,
  PaymentMethod,
  Platform,
  ServiceDefinition,
  Subscriber,
  SubscriberPaymentStatus,
} from '../types';
import {
  addMonthsISO,
  calculateSubscriptionAmount,
  DURATION_PRESETS,
  formatCFA,
  formatCFAShort,
  getMasterAccountUsage,
  getTodayISO,
  normalizeDurationMonths,
  uid,
} from '../utils/logic';

interface SubscriberModalProps {
  isOpen: boolean;
  editing: Subscriber | null;
  subscribers: Subscriber[];
  masterAccounts: MasterAccount[];
  settings: AppSettings;
  services: ServiceDefinition[];
  onClose: () => void;
  onSave: (sub: Subscriber, options: { creditSponsorId?: string; isNew: boolean }) => void;
}

const DEVICES: DeviceType[] = ['Téléphone', 'Smart TV', 'PC / Mac', 'Tablette'];
const PAYMENT_METHODS: PaymentMethod[] = ['Orange Money', 'MTN Money', 'Wave', 'En attente'];
const PAYMENT_STATUSES: SubscriberPaymentStatus[] = ['Payé', 'En attente', 'En pause'];

export const SubscriberModal: React.FC<SubscriberModalProps> = ({
  isOpen,
  editing,
  subscribers,
  masterAccounts,
  settings,
  services,
  onClose,
  onSave,
}) => {
  const today = getTodayISO();
  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [platform, setPlatform] = useState<Platform>('Netflix');
  const [durationMonths, setDurationMonths] = useState<number>(1);
  const [customAmountInput, setCustomAmountInput] = useState<string>('');
  const [device, setDevice] = useState<DeviceType>('Smart TV');
  const [masterAccountId, setMasterAccountId] = useState('');
  const [profileName, setProfileName] = useState('Profil 1');
  const [profilePin, setProfilePin] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(addMonthsISO(today, 1));
  const [hasReferralBonus, setHasReferralBonus] = useState(false);
  const [referredById, setReferredById] = useState('');
  const [creditSponsor, setCreditSponsor] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Wave');
  const [paymentStatus, setPaymentStatus] = useState<SubscriberPaymentStatus>('Payé');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editing) {
      const initialMonths = normalizeDurationMonths(editing.durationMonths ?? 1);
      const expectedAuto = calculateSubscriptionAmount(
        editing.platform,
        editing.hasReferralBonus,
        settings,
        initialMonths
      );
      setFullName(editing.fullName);
      setWhatsapp(editing.whatsapp);
      setPlatform(editing.platform);
      setDurationMonths(initialMonths);
      if (typeof editing.customAmount === 'number' && Number.isFinite(editing.customAmount)) {
        setCustomAmountInput(String(Math.round(editing.customAmount)));
      } else if (typeof editing.amount === 'number' && Math.round(editing.amount) !== expectedAuto) {
        setCustomAmountInput(String(Math.round(editing.amount)));
      } else {
        setCustomAmountInput('');
      }
      setDevice(editing.device);
      setMasterAccountId(editing.masterAccountId);
      setProfileName(editing.profileName);
      setProfilePin(editing.profilePin);
      setStartDate(editing.startDate);
      setEndDate(editing.endDate);
      setHasReferralBonus(editing.hasReferralBonus);
      setReferredById(editing.referredById ?? '');
      setCreditSponsor(!editing.referralRewarded);
      setPaymentMethod(editing.paymentMethod);
      setPaymentStatus(editing.paymentStatus);
      setNotes(editing.notes);
    } else {
      const firstAccount = masterAccounts.find((a) => a.platform === 'Netflix') ?? masterAccounts[0];
      setFullName('');
      setWhatsapp('');
      setPlatform('Netflix');
      setDurationMonths(1);
      setCustomAmountInput('');
      setDevice('Smart TV');
      setMasterAccountId(firstAccount?.id ?? '');
      setProfileName('Profil 1');
      setProfilePin(String(Math.floor(1000 + Math.random() * 9000)));
      setStartDate(today);
      setEndDate(addMonthsISO(today, 1));
      setHasReferralBonus(false);
      setReferredById('');
      setCreditSponsor(true);
      setPaymentMethod('Wave');
      setPaymentStatus('Payé');
      setNotes('');
    }
  }, [isOpen, editing, masterAccounts, today, settings]);

  if (!isOpen) return null;

  const effectiveMonths = normalizeDurationMonths(durationMonths);
  const unitPrice = settings.prices[platform] ?? 1500;
  const trimmedCustom = customAmountInput.trim();
  const parsedCustom = trimmedCustom === '' ? null : Number(trimmedCustom);
  const validCustomAmount =
    parsedCustom !== null && Number.isFinite(parsedCustom) && parsedCustom >= 0
      ? Math.round(parsedCustom)
      : null;

  const autoAmount = calculateSubscriptionAmount(
    platform,
    hasReferralBonus,
    settings,
    effectiveMonths
  );
  const computedAmount = calculateSubscriptionAmount(
    platform,
    hasReferralBonus,
    settings,
    effectiveMonths,
    validCustomAmount
  );
  const compatibleAccounts = masterAccounts.filter((a) => a.platform === platform);
  const accountOptions = compatibleAccounts.length > 0 ? compatibleAccounts : masterAccounts;
  const sponsorCandidates = subscribers.filter((s) => s.id !== editing?.id);
  const selectedSponsor = sponsorCandidates.find((s) => s.id === referredById);

  const handlePlatformChange = (nextPlatform: Platform) => {
    setPlatform(nextPlatform);
    const matching = masterAccounts.find((a) => a.platform === nextPlatform);
    if (matching) setMasterAccountId(matching.id);
  };

  const handleDurationChange = (nextMonths: number) => {
    const safeMonths = normalizeDurationMonths(nextMonths);
    setDurationMonths(safeMonths);
    if (/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      setEndDate(addMonthsISO(startDate, safeMonths));
    }
  };

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart);
    if (/^\d{4}-\d{2}-\d{2}$/.test(nextStart)) {
      setEndDate(addMonthsISO(nextStart, effectiveMonths));
    }
  };

  const handlePaymentStatusChange = (next: SubscriberPaymentStatus) => {
    setPaymentStatus(next);
    if (next === 'En attente') {
      setPaymentMethod('En attente');
    } else if (paymentMethod === 'En attente') {
      setPaymentMethod('Wave');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Veuillez saisir le nom et prénom de l’abonné.');
      return;
    }
    if (!whatsapp.trim()) {
      setError('Veuillez saisir le numéro WhatsApp de l’abonné.');
      return;
    }
    if (!startDate || !endDate) {
      setError('Veuillez vérifier les dates de début et de fin.');
      return;
    }

    const willCreditSponsor = Boolean(
      referredById &&
        creditSponsor &&
        (!editing || !editing.referralRewarded)
    );

    const saved: Subscriber = {
      id: editing ? editing.id : uid('sub'),
      fullName: fullName.trim(),
      whatsapp: whatsapp.trim(),
      platform,
      device,
      masterAccountId,
      profileName: profileName.trim() || 'Profil 1',
      profilePin: profilePin.trim() || '0000',
      startDate,
      endDate,
      durationMonths: effectiveMonths,
      hasReferralBonus,
      referredById: referredById || undefined,
      referralRewarded: editing?.referralRewarded || willCreditSponsor || false,
      amount: computedAmount,
      customAmount: validCustomAmount !== null ? validCustomAmount : undefined,
      paymentMethod,
      paymentStatus,
      notes: notes.trim(),
      createdAt: editing ? editing.createdAt : new Date().toISOString(),
    };

    onSave(saved, {
      creditSponsorId: willCreditSponsor ? referredById : undefined,
      isNew: !editing,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4 animate-az-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sub-modal-title"
    >
      <div className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#131F33] border border-[#243656] shadow-2xl overflow-hidden animate-az-slide-up">
        <div className="w-10 h-1.5 bg-[#243656] rounded-full mx-auto mt-2.5 sm:hidden" />
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#243656]">
          <div>
            <h2 id="sub-modal-title" className="text-lg font-bold text-white">
              {editing ? 'Modifier l’abonné' : 'Nouvel abonné'}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5 leading-snug">
              {validCustomAmount !== null ? 'Montant personnalisé : ' : 'Montant calculé : '}
              <span className="font-mono font-semibold text-[#F2C94C] tabular-nums">
                {formatCFA(computedAmount)}
              </span>{' '}
              <span className="text-[11px] text-[#94A3B8]">
                ({effectiveMonths} mois × {formatCFAShort(unitPrice)}
                {hasReferralBonus && validCustomAmount === null
                  ? ` - ${formatCFAShort(settings.referralDiscount)}`
                  : ''}
                {validCustomAmount !== null && validCustomAmount !== autoAmount
                  ? ` · auto ${formatCFAShort(autoAmount)}`
                  : ''}
                )
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le formulaire"
            className="w-10 h-10 rounded-xl bg-[#0B1320] border border-[#243656] flex items-center justify-center text-[#94A3B8] hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4 flex-1">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-sm text-[#FCA5A5]">
              <AlertTriangle className="w-4 h-4 shrink-0 text-[#EF4444]" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="sub-name" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Nom & Prénom *
              </label>
              <input
                id="sub-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ex : Kouassi Yao"
                className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#F2C94C]"
              />
            </div>

            <div>
              <label htmlFor="sub-wa" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Numéro WhatsApp *
              </label>
              <input
                id="sub-wa"
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="Ex : 2250748112233"
                className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#F2C94C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="sub-platform" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Plateforme
              </label>
              <select
                id="sub-platform"
                value={platform}
                onChange={(e) => handlePlatformChange(e.target.value as Platform)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white focus:outline-none focus:border-[#F2C94C]"
              >
                {services.map((srv) => (
                  <option key={srv.id} value={srv.name}>
                    {srv.name} ({formatCFA(settings.prices[srv.name] ?? srv.defaultPrice)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sub-device" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Type d’appareil
              </label>
              <select
                id="sub-device"
                value={device}
                onChange={(e) => setDevice(e.target.value as DeviceType)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white focus:outline-none focus:border-[#F2C94C]"
              >
                {DEVICES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Multi-month duration selector */}
          <div className="p-3.5 rounded-xl bg-[#0B1320] border border-[#243656] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="sub-duration-custom" className="text-xs font-semibold text-[#E2E8F0]">
                Durée de l’abonnement (en mois)
              </label>
              <span className="text-[11px] font-mono font-semibold text-[#F2C94C] tabular-nums">
                {effectiveMonths} mois × {formatCFAShort(unitPrice)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {DURATION_PRESETS.map((m) => {
                const active = effectiveMonths === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleDurationChange(m)}
                    className={`h-9 px-3 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#F2C94C] text-[#0B1320] border-[#F2C94C]'
                        : 'bg-[#131F33] text-[#94A3B8] border-[#243656] hover:text-white'
                    }`}
                  >
                    {m} mois
                  </button>
                );
              })}

              <div className="flex items-center gap-1.5 ml-auto">
                <input
                  id="sub-duration-custom"
                  type="number"
                  min={1}
                  max={60}
                  step={1}
                  aria-label="Durée personnalisée en mois"
                  value={durationMonths}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '') {
                      setDurationMonths(1);
                      return;
                    }
                    handleDurationChange(Math.max(1, Math.min(60, Number(val) || 1)));
                  }}
                  className="w-16 h-9 px-2 rounded-lg bg-[#131F33] border border-[#243656] text-xs font-mono text-center text-white focus:outline-none focus:border-[#F2C94C]"
                />
                <span className="text-[11px] text-[#94A3B8]">mois</span>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="sub-account" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Compte maître associé
            </label>
            <select
              id="sub-account"
              value={masterAccountId}
              onChange={(e) => setMasterAccountId(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white focus:outline-none focus:border-[#F2C94C]"
            >
              <option value="">Aucun compte assigné</option>
              {accountOptions.map((acc) => {
                const usage = getMasterAccountUsage(acc, subscribers);
                return (
                  <option key={acc.id} value={acc.id}>
                    {acc.platform} · {acc.email} ({usage.remaining} place{usage.remaining > 1 ? 's' : ''} libre{usage.remaining > 1 ? 's' : ''})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="sub-profile" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Profil attribué
              </label>
              <input
                id="sub-profile"
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Profil 1"
                className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white focus:outline-none focus:border-[#F2C94C]"
              />
            </div>

            <div>
              <label htmlFor="sub-pin" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Code PIN du profil
              </label>
              <input
                id="sub-pin"
                type="text"
                value={profilePin}
                onChange={(e) => setProfilePin(e.target.value)}
                placeholder="4821"
                className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white focus:outline-none focus:border-[#F2C94C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="sub-start" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Date de début
              </label>
              <input
                id="sub-start"
                type="date"
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white focus:outline-none focus:border-[#F2C94C]"
              />
            </div>
            <div>
              <label htmlFor="sub-end" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Date de fin (+{effectiveMonths} mois auto)
              </label>
              <input
                id="sub-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white focus:outline-none focus:border-[#F2C94C]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="sub-custom-amount" className="text-xs font-medium text-[#94A3B8]">
                Montant personnalisé / Remise (F CFA)
              </label>
              {trimmedCustom !== '' && (
                <button
                  type="button"
                  onClick={() => setCustomAmountInput('')}
                  className="text-[11px] font-semibold text-[#F2C94C] hover:underline"
                >
                  Revenir au calcul auto ({formatCFAShort(autoAmount)})
                </button>
              )}
            </div>
            <input
              id="sub-custom-amount"
              type="number"
              min={0}
              step={50}
              value={customAmountInput}
              onChange={(e) => setCustomAmountInput(e.target.value)}
              placeholder={`Auto : ${formatCFA(autoAmount)} (laisser vide pour le tarif normal)`}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#F2C94C]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="sub-pay-status" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Statut de paiement
              </label>
              <select
                id="sub-pay-status"
                value={paymentStatus}
                onChange={(e) => handlePaymentStatusChange(e.target.value as SubscriberPaymentStatus)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white focus:outline-none focus:border-[#F2C94C]"
              >
                {PAYMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sub-pay-method" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Moyen de paiement
              </label>
              <select
                id="sub-pay-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white focus:outline-none focus:border-[#F2C94C]"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0B1320] border border-[#243656] space-y-3">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div className="flex items-center gap-2.5">
                <Gift className="w-4 h-4 text-[#F2C94C] shrink-0" />
                <div>
                  <span className="text-sm font-medium text-white block">
                    Bonus parrainage (-{settings.referralDiscount} F)
                  </span>
                  <span className="text-xs text-[#94A3B8]">
                    Applique la remise sur le prochain règlement
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={hasReferralBonus}
                onChange={(e) => setHasReferralBonus(e.target.checked)}
                className="w-5 h-5 accent-[#F2C94C] rounded"
              />
            </label>

            {sponsorCandidates.length > 0 && (
              <div className="pt-2 border-t border-[#243656]/70">
                <label htmlFor="sub-sponsor" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Parrainé par (facultatif)
                </label>
                <select
                  id="sub-sponsor"
                  value={referredById}
                  onChange={(e) => setReferredById(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#131F33] border border-[#243656] text-sm text-white focus:outline-none focus:border-[#F2C94C]"
                >
                  <option value="">Aucun parrain</option>
                  {sponsorCandidates.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.platform})
                    </option>
                  ))}
                </select>

                {selectedSponsor && (!editing || !editing.referralRewarded) && (
                  <label className="mt-2.5 flex items-center gap-2 text-xs text-[#F2C94C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={creditSponsor}
                      onChange={(e) => setCreditSponsor(e.target.checked)}
                      className="w-4 h-4 accent-[#F2C94C]"
                    />
                    Créditer automatiquement -{settings.referralDiscount} F à {selectedSponsor.fullName}
                  </label>
                )}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="sub-notes" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Notes libres
            </label>
            <textarea
              id="sub-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Préférences de contact, appareil secondaire..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#F2C94C] resize-none"
            />
          </div>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-12 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-[#94A3B8] hover:text-white transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="flex-[1.5] h-12 rounded-xl az-gold-gradient text-sm font-bold text-[#0B1320] hover:opacity-95 active:scale-[0.98] transition-all"
            >
              {editing ? 'Enregistrer' : 'Ajouter l’abonné'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
