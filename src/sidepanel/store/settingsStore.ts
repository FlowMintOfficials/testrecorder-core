/**
 * Settings store - load/save extension settings from chrome.storage
 */

import type { ExtensionSettings } from '@/types/settings';
import { loadSettings, saveSettings, DEFAULT_SETTINGS } from '@/types/settings';

let cachedSettings: ExtensionSettings | null = null;

export async function getSettings(): Promise<ExtensionSettings> {
  if (cachedSettings) return cachedSettings;
  cachedSettings = await loadSettings();
  return cachedSettings;
}

export async function updateSettings(partial: Partial<ExtensionSettings>): Promise<ExtensionSettings> {
  const current = await getSettings();
  const next: ExtensionSettings = {
    recording: { ...current.recording, ...partial.recording },
    selectors: { ...current.selectors, ...partial.selectors },
    export: { ...current.export, ...partial.export },
    advanced: { ...current.advanced, ...partial.advanced },
    appearance: { ...current.appearance, ...partial.appearance }
  };
  await saveSettings(next);
  cachedSettings = next;
  return next;
}

export async function resetSettingsToDefault(): Promise<ExtensionSettings> {
  await saveSettings(DEFAULT_SETTINGS);
  cachedSettings = DEFAULT_SETTINGS;
  return DEFAULT_SETTINGS;
}

export { loadSettings, DEFAULT_SETTINGS };
