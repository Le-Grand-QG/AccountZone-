import type {
  AppData,
  AppSettings,
  MasterAccount,
  MessageTemplate,
  Subscriber,
  TemplateImage,
  Transaction,
} from '../types';
import { normalizeTemplates } from './defaultTemplates';
import { DEFAULT_SETTINGS } from './seedData';

function toSafeArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value.filter((item) => item !== null && item !== undefined) as T[]) : [];
}

function toSafeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function normalizeSubscriber(raw: unknown): Subscriber | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const id = typeof s.id === 'string' && s.id ? s.id : '';
  if (!id) return null;
  return {
    ...(s as unknown as Subscriber),
    id,
    fullName: typeof s.fullName === 'string' ? s.fullName : 'Abonné',
    whatsapp: typeof s.whatsapp === 'string' ? s.whatsapp : '',
    platform: typeof s.platform === 'string' && s.platform ? s.platform : 'Netflix',
    device: typeof s.device === 'string' ? (s.device as Subscriber['device']) : 'Téléphone',
    masterAccountId: typeof s.masterAccountId === 'string' ? s.masterAccountId : '',
    profileName: typeof s.profileName === 'string' ? s.profileName : 'Profil 1',
    profilePin: typeof s.profilePin === 'string' ? s.profilePin : '',
    startDate: typeof s.startDate === 'string' ? s.startDate : '',
    endDate: typeof s.endDate === 'string' ? s.endDate : '',
    durationMonths:
      typeof s.durationMonths === 'number' && Number.isFinite(s.durationMonths) && s.durationMonths >= 1
        ? Math.round(s.durationMonths)
        : 1,
    hasReferralBonus: Boolean(s.hasReferralBonus),
    amount: typeof s.amount === 'number' && Number.isFinite(s.amount) ? s.amount : 0,
    customAmount:
      typeof s.customAmount === 'number' && Number.isFinite(s.customAmount) && s.customAmount >= 0
        ? Math.round(s.customAmount)
        : undefined,
    paymentMethod:
      s.paymentMethod === 'Orange Money' ||
      s.paymentMethod === 'MTN Money' ||
      s.paymentMethod === 'Wave' ||
      s.paymentMethod === 'En attente'
        ? s.paymentMethod
        : 'Wave',
    paymentStatus:
      s.paymentStatus === 'Payé' ||
      s.paymentStatus === 'En attente' ||
      s.paymentStatus === 'En pause'
        ? s.paymentStatus
        : 'Payé',
    notes: typeof s.notes === 'string' ? s.notes : '',
    createdAt: typeof s.createdAt === 'string' ? s.createdAt : '',
  };
}

function normalizeMasterAccount(raw: unknown): MasterAccount | null {
  if (!raw || typeof raw !== 'object') return null;
  const a = raw as Record<string, unknown>;
  const id = typeof a.id === 'string' && a.id ? a.id : '';
  if (!id) return null;
  return {
    ...(a as unknown as MasterAccount),
    id,
    platform: typeof a.platform === 'string' && a.platform ? a.platform : 'Netflix',
    label: typeof a.label === 'string' ? a.label : 'Compte maître',
    email: typeof a.email === 'string' ? a.email : '',
    password: typeof a.password === 'string' ? a.password : '',
    maxProfiles:
      typeof a.maxProfiles === 'number' && Number.isFinite(a.maxProfiles) && a.maxProfiles > 0
        ? a.maxProfiles
        : 5,
    monthlyCost:
      typeof a.monthlyCost === 'number' && Number.isFinite(a.monthlyCost) ? a.monthlyCost : 0,
    renewalDate: typeof a.renewalDate === 'string' ? a.renewalDate : '',
    notes: typeof a.notes === 'string' ? a.notes : '',
  };
}

function normalizeTransaction(raw: unknown): Transaction | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  const id = typeof t.id === 'string' && t.id ? t.id : '';
  if (!id) return null;
  return {
    ...(t as unknown as Transaction),
    id,
    type: t.type === 'recette' || t.type === 'depense' ? t.type : 'recette',
    label: typeof t.label === 'string' ? t.label : 'Transaction',
    amount: typeof t.amount === 'number' && Number.isFinite(t.amount) ? t.amount : 0,
    date: typeof t.date === 'string' ? t.date : '',
    paymentMethod:
      t.paymentMethod === 'Orange Money' ||
      t.paymentMethod === 'MTN Money' ||
      t.paymentMethod === 'Wave' ||
      t.paymentMethod === 'Espèces'
        ? t.paymentMethod
        : 'Wave',
    category:
      typeof t.category === 'string' && t.category
        ? (t.category as Transaction['category'])
        : t.type === 'depense'
          ? 'Autres'
          : 'Abonnement',
    notes: typeof t.notes === 'string' ? t.notes : undefined,
  };
}

function normalizeMediaLibrary(raw: unknown): TemplateImage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (img): img is TemplateImage =>
        Boolean(img) &&
        typeof img === 'object' &&
        typeof (img as TemplateImage).id === 'string' &&
        typeof (img as TemplateImage).url === 'string'
    )
    .map((img) => ({
      id: img.id,
      label: typeof img.label === 'string' ? img.label : 'Image guide',
      url: img.url,
      path: typeof img.path === 'string' ? img.path : '',
    }));
}

/**
 * Normalizes any raw AppData payload loaded from Supabase, localStorage, or JSON import.
 * Guarantees every expected array, template field, and settings sub-object is always valid
 * while preserving 100% of existing user records and backwards compatibility.
 */
export function normalizeAppData(
  raw: unknown,
  fallbackSettings: AppSettings = DEFAULT_SETTINGS
): AppData {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawSettings =
    obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as Partial<AppSettings>)
      : {};

  const rawPrices =
    rawSettings.prices && typeof rawSettings.prices === 'object' ? rawSettings.prices : {};
  const rawNumbers =
    rawSettings.paymentNumbers && typeof rawSettings.paymentNumbers === 'object'
      ? rawSettings.paymentNumbers
      : {};

  const settings: AppSettings = {
    ...fallbackSettings,
    ...rawSettings,
    prices: {
      ...fallbackSettings.prices,
      ...rawPrices,
    },
    paymentNumbers: {
      ...fallbackSettings.paymentNumbers,
      ...rawNumbers,
    },
    referralDiscount:
      typeof rawSettings.referralDiscount === 'number' && Number.isFinite(rawSettings.referralDiscount)
        ? rawSettings.referralDiscount
        : fallbackSettings.referralDiscount,
    defaultDurationDays:
      typeof rawSettings.defaultDurationDays === 'number' &&
      Number.isFinite(rawSettings.defaultDurationDays) &&
      rawSettings.defaultDurationDays > 0
        ? rawSettings.defaultDurationDays
        : fallbackSettings.defaultDurationDays,
    alertThresholdDays:
      typeof rawSettings.alertThresholdDays === 'number' &&
      Number.isFinite(rawSettings.alertThresholdDays) &&
      rawSettings.alertThresholdDays >= 0
        ? rawSettings.alertThresholdDays
        : fallbackSettings.alertThresholdDays,
    managerName:
      typeof rawSettings.managerName === 'string'
        ? rawSettings.managerName
        : fallbackSettings.managerName,
    pinEnabled: Boolean(rawSettings.pinEnabled),
    pinCode: typeof rawSettings.pinCode === 'string' ? rawSettings.pinCode : fallbackSettings.pinCode,
    hidePasswordsByDefault:
      typeof rawSettings.hidePasswordsByDefault === 'boolean'
        ? rawSettings.hidePasswordsByDefault
        : fallbackSettings.hidePasswordsByDefault,
    browserNotificationsEnabled: Boolean(rawSettings.browserNotificationsEnabled),
  };

  const rawAccounts = Array.isArray(obj.masterAccounts)
    ? obj.masterAccounts
    : Array.isArray(obj.accounts)
      ? obj.accounts
      : [];

  const subscribers = toSafeArray<unknown>(obj.subscribers)
    .map(normalizeSubscriber)
    .filter((s): s is Subscriber => s !== null);

  const masterAccounts = toSafeArray<unknown>(rawAccounts)
    .map(normalizeMasterAccount)
    .filter((a): a is MasterAccount => a !== null);

  const transactions = toSafeArray<unknown>(obj.transactions)
    .map(normalizeTransaction)
    .filter((t): t is Transaction => t !== null);

  const templates = normalizeTemplates(
    Array.isArray(obj.templates) ? (obj.templates as MessageTemplate[]) : []
  );

  return {
    version: typeof obj.version === 'number' && Number.isFinite(obj.version) ? obj.version : 1,
    subscribers,
    masterAccounts,
    transactions,
    templates,
    settings,
    readAlertIds: toSafeStringArray(obj.readAlertIds),
    dismissedAlertIds: toSafeStringArray(obj.dismissedAlertIds),
    mediaLibrary: normalizeMediaLibrary(obj.mediaLibrary),
  };
}
