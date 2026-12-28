import type { AppData } from '../types';
import { validateImportedData } from './logic';
import { createDemoData, DEFAULT_SETTINGS, DEFAULT_TEMPLATES } from './seedData';

const STORAGE_KEY = 'accountzone_manager_data_v1';

export function loadAppData(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const demo = createDemoData();
      saveAppData(demo);
      return demo;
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
    return { ...valid, templates, settings };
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
