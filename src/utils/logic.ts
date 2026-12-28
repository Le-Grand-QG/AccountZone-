import type {
  AlertItem,
  AppData,
  AppSettings,
  ComputedStatus,
  MasterAccount,
  MessageTemplate,
  PaidPaymentMethod,
  Platform,
  ServiceDefinition,
  Subscriber,
  Transaction,
  TransactionPaymentMethod,
} from '../types';

export const PLATFORM_COLORS: Record<Platform, string> = {
  Netflix: '#E50914',
  'Prime Video': '#00A8E1',
  Crunchyroll: '#F47521',
};

export const PAYMENT_COLORS: Record<PaidPaymentMethod, string> = {
  'Orange Money': '#FF7900',
  'MTN Money': '#FFCC00',
  Wave: '#1DC4FF',
};

export const STATUS_COLORS: Record<ComputedStatus, string> = {
  Actif: '#22C55E',
  'Expire bientôt': '#EAB308',
  "Expire aujourd'hui": '#F97316',
  Expiré: '#EF4444',
  'Attente paiement': '#3B82F6',
  'En pause': '#64748B',
};

export const PAID_PAYMENT_METHODS: PaidPaymentMethod[] = [
  'Orange Money',
  'MTN Money',
  'Wave',
];

export const EXPENSE_PAYMENT_METHODS: TransactionPaymentMethod[] = [
  'Wave',
  'Orange Money',
  'MTN Money',
  'Espèces',
];

export const TRANSACTION_PAYMENT_COLORS: Record<TransactionPaymentMethod, string> = {
  'Orange Money': '#FF7900',
  'MTN Money': '#FFCC00',
  Wave: '#1DC4FF',
  Espèces: '#94A3B8',
};

export const PLATFORMS: Platform[] = ['Netflix', 'Prime Video', 'Crunchyroll'];

export const SERVICE_COLOR_PRESETS: string[] = [
  '#1DB954', // Spotify green
  '#113CCF', // Disney+ blue
  '#FF0000', // YouTube red
  '#A855F7', // Purple
  '#EC4899', // Pink
  '#14B8A6', // Teal
  '#F59E0B', // Amber
  '#3B82F6', // Royal Blue
];

export function mergeServices(
  customServices: ServiceDefinition[],
  prices: Record<string, number>
): ServiceDefinition[] {
  const safeCustom = Array.isArray(customServices) ? customServices : [];
  const safePrices = prices && typeof prices === 'object' ? prices : {};
  const defaults: ServiceDefinition[] = PLATFORMS.map((name) => ({
    id: `default_${name.toLowerCase().replace(/\s+/g, '_')}`,
    name,
    defaultPrice: safePrices[name] ?? (name === 'Netflix' ? 1500 : 1600),
    color: PLATFORM_COLORS[name] ?? '#F2C94C',
    isDefault: true,
  }));
  const seen = new Set(defaults.map((s) => s.name.toLowerCase()));
  const extras = safeCustom
    .filter((s) => s && typeof s.name === 'string' && s.name.trim() && !seen.has(s.name.trim().toLowerCase()))
    .map((s) => ({
      ...s,
      defaultPrice: safePrices[s.name] ?? s.defaultPrice ?? 0,
      color: typeof s.color === 'string' && s.color ? s.color : '#F2C94C',
      isDefault: false,
    }));
  return [...defaults, ...extras];
}

export function getPlatformColor(
  platform: string,
  services?: ServiceDefinition[]
): string {
  const safePlat = typeof platform === 'string' ? platform : '';
  const found = (Array.isArray(services) ? services : []).find(
    (s) => (s?.name ?? '').toLowerCase() === safePlat.toLowerCase()
  );
  if (found?.color) return found.color;
  return PLATFORM_COLORS[safePlat] ?? '#F2C94C';
}

export function validateNewService(
  name: string,
  priceInput: string | number,
  color: string,
  existingServices: ServiceDefinition[]
): { ok: true; service: ServiceDefinition } | { ok: false; error: string } {
  const cleanName = name.trim();
  if (!cleanName) {
    return { ok: false, error: 'Veuillez saisir un nom de service.' };
  }
  if (cleanName.length > 32) {
    return { ok: false, error: 'Le nom doit contenir 32 caractères maximum.' };
  }
  const duplicate = existingServices.some(
    (s) => s.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, error: `Le service « ${cleanName} » existe déjà.` };
  }
  const parsedPrice = Number(priceInput);
  if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
    return { ok: false, error: 'Veuillez saisir un prix mensuel valide (F CFA).' };
  }
  const safeColor = /^#[0-9A-Fa-f]{6}$/.test(color) ? color : '#F2C94C';
  return {
    ok: true,
    service: {
      id: uid('srv'),
      name: cleanName,
      defaultPrice: Math.round(parsedPrice),
      color: safeColor,
      isDefault: false,
    },
  };
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO(refDate: Date = new Date()): string {
  return toISODate(refDate);
}

export function parseISODate(iso: string): Date {
  if (typeof iso !== 'string' || !iso) return new Date();
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0);
}

export const DURATION_PRESETS: number[] = [1, 2, 3, 6, 12];

export function normalizeDurationMonths(months?: number | string | null): number {
  const n = typeof months === 'number' ? months : Number(months);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.max(1, Math.round(n));
}

export function formatDurationFR(months?: number | null): string {
  const m = normalizeDurationMonths(months);
  return `${m} mois`;
}

export function addDaysISO(iso: string, days: number): string {
  const dt = parseISODate(iso);
  dt.setDate(dt.getDate() + (Number.isFinite(days) ? days : 0));
  return toISODate(dt);
}

/**
 * Adds exact calendar months to a YYYY-MM-DD date with safe month-end clamping
 * (e.g. 2026-12-28 + 3 months -> 2027-03-28, 2026-01-31 + 1 month -> 2026-02-28).
 */
export function addMonthsISO(iso: string, months: number): string {
  const mCount = Number.isFinite(months) ? Math.round(months) : 1;
  const match = typeof iso === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
  if (!match) {
    const fallback = new Date();
    return addMonthsISO(toISODate(fallback), mCount);
  }
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);

  const totalMonths = year * 12 + monthIndex + mCount;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12;
  const maxDayInTargetMonth = new Date(targetYear, targetMonthIndex + 1, 0).getDate();
  const clampedDay = Math.min(day, maxDayInTargetMonth);
  return toISODate(new Date(targetYear, targetMonthIndex, clampedDay, 12, 0, 0));
}

export function diffDaysISO(targetISO: string, fromISO: string): number {
  const t = parseISODate(targetISO);
  const f = parseISODate(fromISO);
  const msPerDay = 86400000;
  return Math.round((t.getTime() - f.getTime()) / msPerDay);
}

export function formatCFA(amount: number): string {
  const safe = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  const isNeg = safe < 0;
  const rounded = Math.round(Math.abs(safe));
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${isNeg ? '-' : ''}${formatted} F CFA`;
}

export function formatCFAShort(amount: number): string {
  const safe = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  const isNeg = safe < 0;
  const rounded = Math.round(Math.abs(safe));
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${isNeg ? '-' : ''}${formatted} F`;
}

export function formatDateFR(iso: string): string {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '--/--/----';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function getMonthKey(iso: string): string {
  if (typeof iso !== 'string' || iso.length < 7) return '';
  return iso.slice(0, 7);
}

export function formatMonthLabelFR(monthKey: string): string {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const [y, m] = monthKey.split('-').map(Number);
  const months = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
  ];
  return `${months[(m || 1) - 1]} ${y}`;
}

export function formatMonthShortFR(monthKey: string): string {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const [, m] = monthKey.split('-').map(Number);
  const short = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
  return short[(m || 1) - 1] ?? monthKey;
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1 + deltaMonths, 15);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function calculateSubscriptionAmount(
  platform: Platform,
  hasReferralBonus: boolean,
  settings: Pick<AppSettings, 'prices' | 'referralDiscount'>,
  durationMonths: number = 1,
  customAmount?: number | null
): number {
  if (typeof customAmount === 'number' && Number.isFinite(customAmount) && customAmount >= 0) {
    return Math.round(customAmount);
  }
  const unitPrice = settings.prices[platform] ?? 1500;
  const months = normalizeDurationMonths(durationMonths);
  const base = unitPrice * months;
  const discount = hasReferralBonus ? settings.referralDiscount : 0;
  return Math.max(0, Math.round(base - discount));
}

export function computeSubscriberStatus(
  sub: Pick<Subscriber, 'paymentStatus' | 'endDate'>,
  todayISO: string = getTodayISO(),
  alertThresholdDays: number = 3
): ComputedStatus {
  if (sub.paymentStatus === 'En pause') return 'En pause';
  if (sub.paymentStatus === 'En attente') return 'Attente paiement';
  const days = diffDaysISO(sub.endDate, todayISO);
  if (days < 0) return 'Expiré';
  if (days === 0) return "Expire aujourd'hui";
  if (days <= alertThresholdDays) return 'Expire bientôt';
  return 'Actif';
}

export function formatDaysCountdown(
  sub: Pick<Subscriber, 'paymentStatus' | 'endDate'>,
  todayISO: string = getTodayISO()
): string {
  if (sub.paymentStatus === 'En pause') return 'En pause';
  if (sub.paymentStatus === 'En attente') return 'Paiement en attente';
  const days = diffDaysISO(sub.endDate, todayISO);
  if (days < 0) {
    const abs = Math.abs(days);
    return `Expiré depuis ${abs} j`;
  }
  if (days === 0) return "Expire aujourd'hui";
  return `J-${days}`;
}

export function getMasterAccountUsage(
  account: MasterAccount,
  subscribers: Subscriber[]
): {
  linked: Subscriber[];
  occupied: number;
  remaining: number;
  ratio: number;
  isFull: boolean;
} {
  const linked = subscribers.filter((s) => s.masterAccountId === account.id);
  const occupiedSubscribers = linked.filter((s) => s.paymentStatus !== 'En pause');
  const occupied = occupiedSubscribers.length;
  const remaining = Math.max(0, account.maxProfiles - occupied);
  const ratio = account.maxProfiles > 0 ? Math.min(1, occupied / account.maxProfiles) : 1;
  return {
    linked,
    occupied,
    remaining,
    ratio,
    isFull: remaining === 0,
  };
}

export function buildAlerts(
  data: Pick<AppData, 'subscribers' | 'masterAccounts' | 'settings'>,
  todayISO: string = getTodayISO()
): AlertItem[] {
  const alerts: AlertItem[] = [];
  const threshold = data?.settings?.alertThresholdDays ?? 3;
  const subs = Array.isArray(data?.subscribers) ? data.subscribers : [];
  const accounts = Array.isArray(data?.masterAccounts) ? data.masterAccounts : [];

  for (const sub of subs) {
    if (!sub) continue;
    const status = computeSubscriberStatus(sub, todayISO, threshold);
    const days = diffDaysISO(sub.endDate, todayISO);
    if (status === "Expire aujourd'hui") {
      alerts.push({
        id: `sub_jour_j_${sub.id}_${sub.endDate}`,
        kind: 'jour_j',
        priority: 1,
        title: sub.fullName,
        subtitle: `${sub.platform} · ${sub.profileName} · Échéance aujourd'hui (${formatDateFR(sub.endDate)})`,
        badgeLabel: 'Jour J',
        color: STATUS_COLORS["Expire aujourd'hui"],
        subscriberId: sub.id,
        daysDiff: 0,
      });
    } else if (status === 'Expiré') {
      alerts.push({
        id: `sub_expire_${sub.id}_${sub.endDate}`,
        kind: 'expire',
        priority: 2,
        title: sub.fullName,
        subtitle: `${sub.platform} · ${sub.profileName} · Expiré depuis ${Math.abs(days)} j (${formatDateFR(sub.endDate)})`,
        badgeLabel: `-${Math.abs(days)} j`,
        color: STATUS_COLORS.Expiré,
        subscriberId: sub.id,
        daysDiff: days,
      });
    } else if (status === 'Expire bientôt') {
      alerts.push({
        id: `sub_bientot_${sub.id}_${sub.endDate}`,
        kind: 'bientot',
        priority: 3,
        title: sub.fullName,
        subtitle: `${sub.platform} · ${sub.profileName} · Expire dans ${days} j (${formatDateFR(sub.endDate)})`,
        badgeLabel: `J-${days}`,
        color: STATUS_COLORS['Expire bientôt'],
        subscriberId: sub.id,
        daysDiff: days,
      });
    } else if (status === 'Attente paiement') {
      alerts.push({
        id: `sub_attente_${sub.id}_${sub.startDate || sub.endDate}`,
        kind: 'attente',
        priority: 4,
        title: sub.fullName,
        subtitle: `${sub.platform} · ${formatCFA(sub.amount)} à encaisser après test`,
        badgeLabel: 'Attente',
        color: STATUS_COLORS['Attente paiement'],
        subscriberId: sub.id,
        daysDiff: days,
      });
    }
  }

  for (const acc of accounts) {
    if (!acc) continue;
    const days = diffDaysISO(acc.renewalDate, todayISO);
    const usage = getMasterAccountUsage(acc, subs);
    if (days <= threshold) {
      alerts.push({
        id: `acc_renew_${acc.id}_${acc.renewalDate}`,
        kind: 'fournisseur_echeance',
        priority: 5,
        title: `${acc.platform} · ${acc.label}`,
        subtitle:
          days < 0
            ? `Renouvellement fournisseur en retard de ${Math.abs(days)} j (${formatCFA(acc.monthlyCost)})`
            : days === 0
              ? `Renouvellement fournisseur aujourd'hui (${formatCFA(acc.monthlyCost)})`
              : `Renouvellement fournisseur dans ${days} j (${formatDateFR(acc.renewalDate)})`,
        badgeLabel: days <= 0 ? 'Fournisseur' : `J-${days}`,
        color: '#F2C94C',
        masterAccountId: acc.id,
        daysDiff: days,
      });
    }
    if (usage.isFull) {
      alerts.push({
        id: `acc_full_${acc.id}_${usage.occupied}`,
        kind: 'fournisseur_complet',
        priority: 5,
        title: `${acc.platform} · ${acc.label}`,
        subtitle: `Aucune place libre (${usage.occupied}/${acc.maxProfiles} profils occupés)`,
        badgeLabel: 'Complet',
        color: '#F2C94C',
        masterAccountId: acc.id,
      });
    }
  }

  return alerts.sort((a, b) => a.priority - b.priority || (a.daysDiff ?? 99) - (b.daysDiff ?? 99));
}

export type AlertCategory = 'en_attente' | 'echeances' | 'comptes';

export function getAlertCategory(alert: AlertItem): AlertCategory {
  if (alert.kind === 'attente') return 'en_attente';
  if (alert.kind === 'fournisseur_echeance' || alert.kind === 'fournisseur_complet') {
    return 'comptes';
  }
  return 'echeances';
}

export function buildMasterAccountExpenseLabel(accountLabel: string, platform: string): string {
  const raw = accountLabel.trim() || platform.trim() || 'Streaming';
  return /^compte\s+/i.test(raw) ? raw : `Compte ${raw}`;
}

export const MISSING_MASTER_ACCOUNT_LABEL = '[Aucun compte maître lié]';

export interface ResolveTemplateOptions {
  subscriber?: Partial<Subscriber> | null;
  masterAccount?: Partial<MasterAccount> | null;
  accounts?: Array<Partial<MasterAccount> | null | undefined>;
  settings?: AppSettings | null;
}

const EMAIL_PLACEHOLDER_REGEX =
  /\{(?:email|mail|gmail)\}|\[coller\s+l['’]adresse\s+(?:gmail|e-?mail)\s+ici\]/gi;
const PASSWORD_PLACEHOLDER_REGEX =
  /\{(?:mdp|mot_de_passe|password)\}|\[coller\s+le\s+mot\s+de\s+passe\s+ici\]/gi;
const ACCOUNT_NAME_PLACEHOLDER_REGEX = /\{nom_compte\}/gi;

export function findLinkedMasterAccount(
  subscriber?: Partial<Subscriber> | null,
  accounts?: Array<Partial<MasterAccount> | null | undefined>
): Partial<MasterAccount> | null {
  if (!subscriber || !Array.isArray(accounts) || accounts.length === 0) return null;
  const subAny = subscriber as Record<string, unknown>;
  const linkedId =
    (typeof subscriber.masterAccountId === 'string' && subscriber.masterAccountId.trim()) ||
    (typeof subAny.accountId === 'string' && subAny.accountId.trim()) ||
    '';

  if (linkedId) {
    const byId = accounts.find((acc) => acc && acc.id === linkedId);
    if (byId) return byId;
  }

  const candidateEmail =
    (typeof subAny.accountEmail === 'string' && subAny.accountEmail.trim()) ||
    (typeof subAny.email === 'string' && subAny.email.trim()) ||
    '';

  if (candidateEmail) {
    const lower = candidateEmail.toLowerCase();
    const byEmail = accounts.find(
      (acc) => acc && typeof acc.email === 'string' && acc.email.trim().toLowerCase() === lower
    );
    if (byEmail) return byEmail;
  }

  return null;
}

export function templateUsesMasterAccountCredentials(templateText: string): boolean {
  if (typeof templateText !== 'string' || !templateText) return false;
  return (
    new RegExp(EMAIL_PLACEHOLDER_REGEX.source, 'i').test(templateText) ||
    new RegExp(PASSWORD_PLACEHOLDER_REGEX.source, 'i').test(templateText) ||
    new RegExp(ACCOUNT_NAME_PLACEHOLDER_REGEX.source, 'i').test(templateText)
  );
}

/**
 * Single central template variable resolver used across the entire AccountZone Manager app
 * (WhatsApp modal, Alerts quick copy, Templates center, Template editor preview).
 */
export function resolveTemplateMessage(
  templateText: string,
  options: ResolveTemplateOptions = {}
): string {
  const safeContent = typeof templateText === 'string' ? templateText : '';
  const { subscriber, settings } = options;
  const resolvedAccount =
    options.masterAccount ?? findLinkedMasterAccount(subscriber, options.accounts);

  const nums = settings?.paymentNumbers;
  const om = nums?.['Orange Money'] || 'Non défini';
  const mtn = nums?.['MTN Money'] || 'Non défini';
  const wave = nums?.Wave || 'Non défini';

  let result = safeContent
    .replace(/\{remise\}/gi, () => formatCFA(settings?.referralDiscount ?? 0))
    .replace(/\{boutique\}/gi, () => settings?.managerName || 'AccountZone')
    .replace(/\{(?:orange|om)\}/gi, () => om)
    .replace(/\{mtn\}/gi, () => mtn)
    .replace(/\{wave\}/gi, () => wave);

  if (subscriber) {
    const amountText =
      typeof subscriber.amount === 'number' && Number.isFinite(subscriber.amount)
        ? formatCFA(subscriber.amount)
        : formatCFA(1500);
    const phoneText =
      typeof subscriber.whatsapp === 'string' && subscriber.whatsapp.trim()
        ? subscriber.whatsapp.trim()
        : 'Non défini';

    result = result
      .replace(/\{nom\}/gi, () => subscriber.fullName || 'Client')
      .replace(/\{(?:telephone|whatsapp)\}/gi, () => phoneText)
      .replace(/\{plateforme\}/gi, () => subscriber.platform || 'Streaming')
      .replace(/\{appareil\}/gi, () => subscriber.device || 'Non défini')
      .replace(/\{duree\}/gi, () => formatDurationFR(subscriber.durationMonths))
      .replace(/\{profil\}/gi, () => subscriber.profileName || 'Profil')
      .replace(/\{pin\}/gi, () => subscriber.profilePin || '0000')
      .replace(/\{date_debut\}/gi, () =>
        subscriber.startDate ? formatDateFR(subscriber.startDate) : '--/--/----'
      )
      .replace(/\{date_fin\}/gi, () =>
        subscriber.endDate ? formatDateFR(subscriber.endDate) : '--/--/----'
      )
      .replace(/\{montant\}/gi, () => amountText);
  }

  const accAny = (resolvedAccount ?? {}) as Record<string, unknown>;
  const accountEmail =
    typeof resolvedAccount?.email === 'string' && resolvedAccount.email.trim()
      ? resolvedAccount.email.trim()
      : '';
  const accountPassword =
    typeof resolvedAccount?.password === 'string' && resolvedAccount.password.trim()
      ? resolvedAccount.password.trim()
      : '';
  const accountShortName =
    (typeof resolvedAccount?.label === 'string' && resolvedAccount.label.trim()) ||
    (typeof accAny.shortName === 'string' && accAny.shortName.trim()) ||
    (typeof accAny.name === 'string' && accAny.name.trim()) ||
    '';

  if (accountEmail) {
    result = result.replace(EMAIL_PLACEHOLDER_REGEX, () => accountEmail);
  } else if (subscriber) {
    result = result.replace(EMAIL_PLACEHOLDER_REGEX, () => MISSING_MASTER_ACCOUNT_LABEL);
  }

  if (accountPassword) {
    result = result.replace(PASSWORD_PLACEHOLDER_REGEX, () => accountPassword);
  } else if (subscriber) {
    result = result.replace(PASSWORD_PLACEHOLDER_REGEX, () => MISSING_MASTER_ACCOUNT_LABEL);
  }

  if (accountShortName) {
    result = result.replace(ACCOUNT_NAME_PLACEHOLDER_REGEX, () => accountShortName);
  } else if (subscriber) {
    result = result.replace(ACCOUNT_NAME_PLACEHOLDER_REGEX, () => MISSING_MASTER_ACCOUNT_LABEL);
  }

  return result;
}

export function interpolateTemplate(
  templateContent: string,
  sub: Partial<Subscriber>,
  settings: AppSettings,
  masterAccount?: Partial<MasterAccount> | null,
  accounts?: Array<Partial<MasterAccount> | null | undefined>
): string {
  return resolveTemplateMessage(templateContent, {
    subscriber: sub,
    masterAccount,
    accounts,
    settings,
  });
}

export function renderQuickReplyText(
  templateContent: string,
  settings: AppSettings,
  sub?: Partial<Subscriber> | null,
  masterAccount?: Partial<MasterAccount> | null,
  accounts?: Array<Partial<MasterAccount> | null | undefined>
): string {
  return resolveTemplateMessage(templateContent, {
    subscriber: sub,
    masterAccount,
    accounts,
    settings,
  });
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = (typeof phone === 'string' ? phone : '').replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(typeof message === 'string' ? message : '');
  return `https://wa.me/${digits}?text=${encoded}`;
}

export function computePeriodSummary(
  transactions: Transaction[],
  period: string // 'ALL' or 'YYYY-MM'
): {
  revenue: number;
  expenses: number;
  net: number;
  marginPercent: number;
  filtered: Transaction[];
  byPaymentMethod: Array<{ name: PaidPaymentMethod; value: number; color: string }>;
  byExpenseCategory: Array<{ name: string; value: number }>;
} {
  const safeTransactions = Array.isArray(transactions) ? transactions : [];
  const filtered =
    period === 'ALL'
      ? safeTransactions
      : safeTransactions.filter((t) => t && getMonthKey(t.date) === period);

  let revenue = 0;
  let expenses = 0;
  const paymentMap: Record<PaidPaymentMethod, number> = {
    'Orange Money': 0,
    'MTN Money': 0,
    Wave: 0,
  };
  const expenseMap: Record<string, number> = {};

  for (const tx of filtered) {
    if (!tx) continue;
    const amt = typeof tx.amount === 'number' && Number.isFinite(tx.amount) ? tx.amount : 0;
    if (tx.type === 'recette') {
      revenue += amt;
      if (tx.paymentMethod in paymentMap) {
        paymentMap[tx.paymentMethod as PaidPaymentMethod] += amt;
      }
    } else {
      expenses += amt;
      const cat = tx.category || 'Autres';
      expenseMap[cat] = (expenseMap[cat] ?? 0) + amt;
    }
  }

  const net = revenue - expenses;
  const marginPercent = revenue > 0 ? Math.round((net / revenue) * 100) : expenses > 0 ? -100 : 0;

  const byPaymentMethod = PAID_PAYMENT_METHODS.map((name) => ({
    name,
    value: paymentMap[name],
    color: PAYMENT_COLORS[name],
  }));

  const byExpenseCategory = Object.entries(expenseMap)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  return {
    revenue,
    expenses,
    net,
    marginPercent,
    filtered: [...filtered].sort((a, b) => (b?.date ?? '').localeCompare(a?.date ?? '')),
    byPaymentMethod,
    byExpenseCategory,
  };
}

export function buildMonthlySeries(
  transactions: Transaction[],
  currentMonthKey: string,
  monthsCount: number = 4
): Array<{ monthKey: string; mois: string; Recettes: number; Dépenses: number; Bénéfice: number }> {
  const safeTxs = Array.isArray(transactions) ? transactions : [];
  const keys: string[] = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    keys.push(shiftMonthKey(currentMonthKey, -i));
  }
  return keys.map((key) => {
    const txs = safeTxs.filter((t) => t && getMonthKey(t.date) === key);
    const rev = txs
      .filter((t) => t.type === 'recette')
      .reduce((sum, t) => sum + (Number.isFinite(t.amount) ? t.amount : 0), 0);
    const exp = txs
      .filter((t) => t.type === 'depense')
      .reduce((sum, t) => sum + (Number.isFinite(t.amount) ? t.amount : 0), 0);
    return {
      monthKey: key,
      mois: formatMonthShortFR(key),
      Recettes: rev,
      Dépenses: exp,
      Bénéfice: rev - exp,
    };
  });
}

export function buildEvolution30DaysSeries(
  transactions: Transaction[],
  todayISO: string = getTodayISO()
): Array<{
  dateKey: string;
  label: string;
  fullLabel: string;
  Recettes: number;
  Dépenses: number;
  Bénéfice: number;
}> {
  const safeTxs = Array.isArray(transactions) ? transactions : [];
  const dayMap = new Map<string, { rev: number; exp: number }>();
  for (const tx of safeTxs) {
    if (!tx?.date || tx.date.length < 10) continue;
    const key = tx.date.slice(0, 10);
    const curr = dayMap.get(key) ?? { rev: 0, exp: 0 };
    const amt = Number.isFinite(tx.amount) ? tx.amount : 0;
    if (tx.type === 'recette') curr.rev += amt;
    else curr.exp += amt;
    dayMap.set(key, curr);
  }

  let cumulativeNet = 0;
  const result = [];
  for (let offset = 29; offset >= 0; offset--) {
    const dateKey = addDaysISO(todayISO, -offset);
    const entry = dayMap.get(dateKey) ?? { rev: 0, exp: 0 };
    cumulativeNet += entry.rev - entry.exp;
    const [, m, d] = dateKey.split('-');
    result.push({
      dateKey,
      label: `${d}/${m}`,
      fullLabel: formatDateFR(dateKey),
      Recettes: entry.rev,
      Dépenses: entry.exp,
      Bénéfice: cumulativeNet,
    });
  }
  return result;
}

export function buildPlatformStats(
  subscribers: Subscriber[],
  transactions: Transaction[],
  period: string,
  services?: ServiceDefinition[]
): Array<{ platform: Platform; count: number; revenue: number; color: string }> {
  const safeSubs = Array.isArray(subscribers) ? subscribers : [];
  const safeTxs = Array.isArray(transactions) ? transactions : [];
  const txs =
    period === 'ALL'
      ? safeTxs
      : safeTxs.filter((t) => t && getMonthKey(t.date) === period);
  const serviceList =
    Array.isArray(services) && services.length > 0
      ? services
      : PLATFORMS.map((name) => ({
          id: name,
          name,
          defaultPrice: 1500,
          color: PLATFORM_COLORS[name] ?? '#F2C94C',
          isDefault: true,
        }));
  return serviceList.map((srv) => {
    const count = safeSubs.filter(
      (s) => s?.platform === srv.name && s.paymentStatus !== 'En pause'
    ).length;
    const revenue = txs
      .filter((t) => t?.type === 'recette' && t.platform === srv.name)
      .reduce((sum, t) => sum + (Number.isFinite(t.amount) ? t.amount : 0), 0);
    return {
      platform: srv.name,
      count,
      revenue,
      color: srv.color,
    };
  });
}

export function renewSubscriberCalculation(
  sub: Subscriber,
  settings: AppSettings,
  paymentMethod: PaidPaymentMethod,
  todayISO: string = getTodayISO(),
  durationMonths?: number,
  customAmount?: number | null
): { updatedSubscriber: Subscriber; transaction: Transaction } {
  const effectiveMonths = normalizeDurationMonths(durationMonths ?? sub.durationMonths ?? 1);
  const isExpired = diffDaysISO(sub.endDate, todayISO) < 0 || sub.paymentStatus !== 'Payé';
  const newStartDate = isExpired ? todayISO : sub.endDate;
  const newEndDate = addMonthsISO(newStartDate, effectiveMonths);
  const chargedAmount = calculateSubscriptionAmount(
    sub.platform,
    sub.hasReferralBonus,
    settings,
    effectiveMonths,
    customAmount
  );
  const nextRegularAmount = calculateSubscriptionAmount(
    sub.platform,
    false,
    settings,
    effectiveMonths,
    customAmount
  );

  const updatedSubscriber: Subscriber = {
    ...sub,
    startDate: newStartDate,
    endDate: newEndDate,
    durationMonths: effectiveMonths,
    paymentStatus: 'Payé',
    paymentMethod,
    hasReferralBonus: false,
    amount: nextRegularAmount,
    customAmount:
      typeof customAmount === 'number' && Number.isFinite(customAmount) && customAmount >= 0
        ? Math.round(customAmount)
        : undefined,
  };

  const durationSuffix = effectiveMonths > 1 ? ` (${effectiveMonths} mois)` : '';
  const transaction: Transaction = {
    id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type: 'recette',
    label: `Renouvellement ${sub.platform}${durationSuffix} — ${sub.fullName}`,
    amount: chargedAmount,
    date: todayISO,
    paymentMethod,
    category: 'Abonnement',
    subscriberId: sub.id,
    masterAccountId: sub.masterAccountId,
    platform: sub.platform,
    notes: sub.hasReferralBonus ? `Remise parrainage appliquée (-${settings.referralDiscount} F)` : undefined,
  };

  return { updatedSubscriber, transaction };
}

export function previewSubscriberRenewal(
  sub: Subscriber,
  settings: AppSettings,
  todayISO: string = getTodayISO(),
  durationMonths?: number,
  customAmount?: number | null
): { nextEndDate: string; chargedAmount: number; durationMonths: number } {
  const effectiveMonths = normalizeDurationMonths(durationMonths ?? sub.durationMonths ?? 1);
  const isExpired = diffDaysISO(sub.endDate, todayISO) < 0 || sub.paymentStatus !== 'Payé';
  const newStartDate = isExpired ? todayISO : sub.endDate;
  const nextEndDate = addMonthsISO(newStartDate, effectiveMonths);
  const chargedAmount = calculateSubscriptionAmount(
    sub.platform,
    sub.hasReferralBonus,
    settings,
    effectiveMonths,
    customAmount
  );
  return { nextEndDate, chargedAmount, durationMonths: effectiveMonths };
}

export function previewAccountRenewal(
  account: Pick<MasterAccount, 'renewalDate' | 'monthlyCost'>,
  todayISO: string = getTodayISO()
): { nextRenewalDate: string; amount: number } {
  const base = account.renewalDate < todayISO ? todayISO : account.renewalDate;
  return {
    nextRenewalDate: addDaysISO(base, 30),
    amount: account.monthlyCost,
  };
}

export function escapeCSVCell(val: string | number | boolean | undefined): string {
  const s = String(val ?? '');
  if (/[;"\n\r]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export function generateSubscribersCSV(
  subscribers: Subscriber[],
  masterAccounts: MasterAccount[],
  todayISO: string,
  threshold: number
): string {
  const headers = [
    'Nom',
    'WhatsApp',
    'Plateforme',
    'Appareil',
    'Compte Maître',
    'Profil',
    'PIN',
    'Date Début',
    'Date Fin',
    'Statut',
    'Montant (F CFA)',
    'Paiement',
    'Bonus -500F',
    'Notes',
  ];
  const accMap = new Map(masterAccounts.map((a) => [a.id, a.email]));
  const rows = subscribers.map((s) => [
    s.fullName,
    s.whatsapp,
    s.platform,
    s.device,
    accMap.get(s.masterAccountId) ?? '',
    s.profileName,
    s.profilePin,
    formatDateFR(s.startDate),
    formatDateFR(s.endDate),
    computeSubscriberStatus(s, todayISO, threshold),
    s.amount,
    s.paymentMethod,
    s.hasReferralBonus ? 'Oui' : 'Non',
    s.notes,
  ]);
  return [headers, ...rows].map((row) => row.map(escapeCSVCell).join(';')).join('\r\n');
}

export function generateFinanceCSV(transactions: Transaction[]): string {
  const headers = ['Date', 'Type', 'Libellé', 'Catégorie', 'Moyen de paiement', 'Montant (F CFA)', 'Notes'];
  const safeTxs = Array.isArray(transactions) ? transactions : [];
  const sorted = [...safeTxs].sort((a, b) => (b?.date ?? '').localeCompare(a?.date ?? ''));
  const rows = sorted.map((t) => [
    formatDateFR(t.date),
    t.type === 'recette' ? 'Recette' : 'Dépense',
    t.label ?? '',
    t.category ?? '',
    t.paymentMethod ?? '',
    t.type === 'recette' ? t.amount ?? 0 : -(t.amount ?? 0),
    t.notes ?? '',
  ]);
  return [headers, ...rows].map((row) => row.map(escapeCSVCell).join(';')).join('\r\n');
}

export function validateImportedData(raw: unknown): AppData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const hasAccountsArray = Array.isArray(obj.masterAccounts) || Array.isArray(obj.accounts);
  if (
    !Array.isArray(obj.subscribers) ||
    !hasAccountsArray ||
    !Array.isArray(obj.transactions) ||
    !obj.settings ||
    typeof obj.settings !== 'object'
  ) {
    return null;
  }
  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    subscribers: obj.subscribers as Subscriber[],
    masterAccounts: (Array.isArray(obj.masterAccounts)
      ? obj.masterAccounts
      : obj.accounts) as MasterAccount[],
    transactions: obj.transactions as Transaction[],
    templates: Array.isArray(obj.templates) ? (obj.templates as MessageTemplate[]) : [],
    settings: obj.settings as AppSettings,
    readAlertIds: Array.isArray(obj.readAlertIds) ? (obj.readAlertIds as string[]) : [],
    dismissedAlertIds: Array.isArray(obj.dismissedAlertIds)
      ? (obj.dismissedAlertIds as string[])
      : [],
    mediaLibrary: Array.isArray(obj.mediaLibrary) ? (obj.mediaLibrary as AppData['mediaLibrary']) : [],
  };
}

export function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}
