import { createClient } from '@supabase/supabase-js';
import type { AppData, ServiceDefinition } from '../types';
import { validateImportedData } from '../utils/logic';
import { DEFAULT_SETTINGS, DEFAULT_TEMPLATES } from '../utils/seedData';

const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
const SUPABASE_URL =
  metaEnv?.VITE_SUPABASE_URL || 'https://wscgxrubehudchjsudjx.supabase.co';
const SUPABASE_KEY =
  metaEnv?.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_DbKDjbNBB-4SsGdLBXJ-MA_-dlWiasb';

export const ACCOUNTZONE_TABLE = 'accountzone_data';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

export type CloudSyncStatus = 'idle' | 'loading' | 'syncing' | 'synced' | 'offline' | 'error';

export type InitialCloudAction =
  | 'apply_remote'
  | 'push_local'
  | 'keep_local_no_push'
  | 'block_invalid_remote';

export interface CloudFetchResult {
  status: 'found' | 'missing' | 'invalid';
  found: boolean;
  data: AppData | null;
  customServices: ServiceDefinition[] | null;
  updatedAt: string | null;
}

export interface CloudAppPayload extends AppData {
  customServices?: ServiceDefinition[];
}

const DEMO_MASTER_ACCOUNT_IDS = new Set(['acc_netflix_1', 'acc_prime_1', 'acc_crunchy_1']);
const DEMO_SUBSCRIBER_IDS = new Set(['sub_1', 'sub_2', 'sub_3', 'sub_4', 'sub_5', 'sub_6']);
const DEMO_TRANSACTION_IDS = new Set([
  'tx_cur_1',
  'tx_cur_2',
  'tx_cur_3',
  'tx_cur_4',
  'tx_cur_5',
  'tx_cur_6',
  'tx_cur_exp_1',
  'tx_cur_exp_2',
  'tx_cur_exp_3',
  'tx_cur_exp_4',
  'tx_cur_exp_5',
  'tx_m1_1',
  'tx_m1_2',
  'tx_m1_e1',
  'tx_m1_e2',
  'tx_m2_1',
  'tx_m2_e1',
  'tx_m3_1',
  'tx_m3_e1',
]);

export function isDefaultDemoData(data: AppData): boolean {
  if (
    data.masterAccounts.length !== DEMO_MASTER_ACCOUNT_IDS.size ||
    data.subscribers.length !== DEMO_SUBSCRIBER_IDS.size ||
    data.transactions.length !== DEMO_TRANSACTION_IDS.size
  ) {
    return false;
  }
  const sameAccounts = data.masterAccounts.every((a) => DEMO_MASTER_ACCOUNT_IDS.has(a.id));
  const sameSubscribers = data.subscribers.every((s) => DEMO_SUBSCRIBER_IDS.has(s.id));
  const sameTransactions = data.transactions.every((t) => DEMO_TRANSACTION_IDS.has(t.id));
  return sameAccounts && sameSubscribers && sameTransactions;
}

export function decideInitialCloudAction(params: {
  remoteStatus: CloudFetchResult['status'];
  hasStoredLocalData: boolean;
  localData: AppData;
  customServicesCount?: number;
}): InitialCloudAction {
  if (params.remoteStatus === 'found') {
    return 'apply_remote';
  }
  if (params.remoteStatus === 'invalid') {
    return 'block_invalid_remote';
  }
  // Supabase genuinely returned no row (first-ever login)
  if (!params.hasStoredLocalData) {
    return 'keep_local_no_push';
  }
  if (isDefaultDemoData(params.localData) && (params.customServicesCount ?? 0) === 0) {
    return 'keep_local_no_push';
  }
  return 'push_local';
}

export function canAutoUpsertToCloud(params: {
  hasSession: boolean;
  sessionUserId: string | null;
  isCloudHydrated: boolean;
  hydratedUserId: string | null;
}): boolean {
  return (
    params.hasSession &&
    Boolean(params.sessionUserId) &&
    params.isCloudHydrated &&
    params.hydratedUserId === params.sessionUserId
  );
}

export function buildCloudPayload(
  data: AppData,
  customServices: ServiceDefinition[]
): CloudAppPayload {
  return {
    ...data,
    customServices,
  };
}

export function parseCloudPayload(
  raw: unknown
): { data: AppData; customServices: ServiceDefinition[] | null } | null {
  const valid = validateImportedData(raw);
  if (!valid) return null;

  const templates =
    valid.templates.length > 0 ? valid.templates : DEFAULT_TEMPLATES.map((t) => ({ ...t }));
  const settings = {
    ...DEFAULT_SETTINGS,
    ...valid.settings,
    prices: { ...DEFAULT_SETTINGS.prices, ...(valid.settings?.prices ?? {}) },
    paymentNumbers: {
      ...DEFAULT_SETTINGS.paymentNumbers,
      ...(valid.settings?.paymentNumbers ?? {}),
    },
  };

  let customServices: ServiceDefinition[] | null = null;
  if (raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).customServices)) {
    const rawList = (raw as Record<string, unknown>).customServices as unknown[];
    customServices = rawList.filter(
      (item): item is ServiceDefinition =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as ServiceDefinition).id === 'string' &&
        typeof (item as ServiceDefinition).name === 'string' &&
        typeof (item as ServiceDefinition).defaultPrice === 'number' &&
        typeof (item as ServiceDefinition).color === 'string'
    );
  }

  return {
    data: {
      ...valid,
      templates,
      settings,
      readAlertIds: Array.isArray(valid.readAlertIds) ? valid.readAlertIds : [],
      dismissedAlertIds: Array.isArray(valid.dismissedAlertIds) ? valid.dismissedAlertIds : [],
    },
    customServices,
  };
}

export function mapSupabaseAuthError(error: unknown): string {
  const rawMessage =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message?: unknown }).message ?? '')
      : '';
  const msg = rawMessage.toLowerCase();

  if (
    msg.includes('invalid login credentials') ||
    msg.includes('invalid credentials') ||
    msg.includes('wrong password')
  ) {
    return 'Adresse e-mail ou mot de passe incorrect.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Cette adresse e-mail n’a pas encore été confirmée.';
  }
  if (
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('fetch') ||
    msg.includes('timeout') ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  ) {
    return 'Impossible de joindre le serveur. Vérifiez votre connexion internet.';
  }
  if (msg.includes('too many requests') || msg.includes('rate limit')) {
    return 'Trop de tentatives. Veuillez patienter quelques instants avant de réessayer.';
  }
  if (msg.includes('user banned') || msg.includes('disabled')) {
    return 'Ce compte administrateur est temporairement désactivé.';
  }
  return 'Connexion impossible. Vérifiez vos identifiants et réessayez.';
}

export async function fetchCloudAppData(userId: string): Promise<CloudFetchResult> {
  const { data: row, error } = await supabase
    .from(ACCOUNTZONE_TABLE)
    .select('app_data, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!row) {
    return { status: 'missing', found: false, data: null, customServices: null, updatedAt: null };
  }
  if (!row.app_data) {
    return {
      status: 'invalid',
      found: true,
      data: null,
      customServices: null,
      updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
    };
  }

  const parsed = parseCloudPayload(row.app_data);
  if (!parsed) {
    return {
      status: 'invalid',
      found: true,
      data: null,
      customServices: null,
      updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
    };
  }

  return {
    status: 'found',
    found: true,
    data: parsed.data,
    customServices: parsed.customServices,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
  };
}

export async function upsertCloudAppData(
  userId: string,
  appData: AppData,
  customServices: ServiceDefinition[]
): Promise<string> {
  const updatedAt = new Date().toISOString();
  const payload = buildCloudPayload(appData, customServices);

  const { error } = await supabase.from(ACCOUNTZONE_TABLE).upsert(
    {
      user_id: userId,
      app_data: payload,
      updated_at: updatedAt,
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw error;
  }
  return updatedAt;
}
