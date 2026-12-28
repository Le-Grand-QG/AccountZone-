import type { AppData, ServiceDefinition } from '../types';
import { validateImportedData } from './logic';
import { createDemoData, DEFAULT_SETTINGS, DEFAULT_TEMPLATES } from './seedData';

const STORAGE_KEY = 'accountzone_manager_data_v1';
const CUSTOM_SERVICES_KEY = 'accountzone_custom_services_v1';

export function loadCustomServices(): ServiceDefinition[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_SERVICES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ServiceDefinition =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.defaultPrice === 'number' &&
        typeof item.color === 'string'
    );
  } catch {
    return [];
  }
}

export function saveCustomServices(services: ServiceDefinition[]): void {
  try {
    window.localStorage.setItem(CUSTOM_SERVICES_KEY, JSON.stringify(services));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function hasStoredAppData(): boolean {
  try {
    return Boolean(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return false;
  }
}

export function loadAppData(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createDemoData();
    }
    const parsed = JSON.parse(raw);
    const valid = validateImportedData(parsed);
    if (!valid) {
      return createDemoData();
    }
    // Merge missing default templates/settings fields cleanly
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
    return {
      ...valid,
      templates,
      settings,
      readAlertIds: Array.isArray(valid.readAlertIds) ? valid.readAlertIds : [],
      dismissedAlertIds: Array.isArray(valid.dismissedAlertIds) ? valid.dismissedAlertIds : [],
    };
  } catch {
    return createDemoData();
  }
}

export function saveAppData(data: AppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
