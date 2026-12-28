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

export interface CloudAppPayload extends AppData {
  customServices?: ServiceDefinition[];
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

export async function fetchCloudAppData(userId: string): Promise<{
  found: boolean;
  data: AppData | null;
  customServices: ServiceDefinition[] | null;
  updatedAt: string | null;
}> {
  const { data: row, error } = await supabase
    .from(ACCOUNTZONE_TABLE)
    .select('app_data, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!row || !row.app_data) {
    return { found: false, data: null, customServices: null, updatedAt: null };
  }

  const parsed = parseCloudPayload(row.app_data);
  if (!parsed) {
    return { found: false, data: null, customServices: null, updatedAt: null };
  }

  return {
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
