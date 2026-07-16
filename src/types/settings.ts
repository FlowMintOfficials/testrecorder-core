/**
 * Extension settings type and defaults
 * Used by Settings panel, service worker, content script, and exporters
 * Defaults can be overridden via extension-config.json (no code change).
 */

import { loadExtensionConfig, getDefaultSettingsFromConfig } from './extensionConfig';

export interface RecordingSettings {
  autoSave: boolean;
  showNotifications: boolean;
  recordHovers: boolean;
  recordKeystrokes: boolean;
  smartWaits: boolean;
  pauseOnBlur: boolean;
}

export type LocatorType = 'id' | 'xpath' | 'css';

export interface SelectorSettings {
  preferDataTestId: boolean;
  preferAriaLabels: boolean;
  useXPath: boolean;
  shortSelectors: boolean;
  /** XPath style: relative (recommended) or absolute from document root */
  xpathType: 'relative' | 'absolute';
  /** Locator preference order: ID first, then XPath, then CSS. Used in recording, playback, and export. */
  locatorPreferenceOrder: LocatorType[];
}

export interface ExportSettings {
  defaultLanguage: string;
  indentSize: string;
  includeComments: boolean;
  useAsync: boolean;
}

export interface AdvancedSettings {
  developerMode: boolean;
  debugLogs: boolean;
  experimentalFeatures: boolean;
  /** Unlock Pro features for development/testing (not for production) */
  proDevOverride: boolean;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export interface AppearanceSettings {
  /** UI theme: light, dark, or follow system preference */
  theme: ThemeMode;
}

export interface ExtensionSettings {
  recording: RecordingSettings;
  selectors: SelectorSettings;
  export: ExportSettings;
  advanced: AdvancedSettings;
  appearance: AppearanceSettings;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  recording: {
    autoSave: true,
    showNotifications: true,
    recordHovers: false,
    recordKeystrokes: true,
    smartWaits: true,
    pauseOnBlur: false
  },
  selectors: {
    preferDataTestId: true,
    preferAriaLabels: true,
    useXPath: false,
    shortSelectors: true,
    xpathType: 'relative',
    locatorPreferenceOrder: ['id', 'xpath', 'css'] as LocatorType[]
  },
  export: {
    defaultLanguage: 'javascript',
    indentSize: '2',
    includeComments: true,
    useAsync: true
  },
  advanced: {
    developerMode: false,
    debugLogs: false,
    experimentalFeatures: false,
    proDevOverride: false
  },
  appearance: {
    theme: 'system'
  }
};

const STORAGE_KEY = 'extensionSettings';

export async function loadSettings(): Promise<ExtensionSettings> {
  const config = await loadExtensionConfig();
  const configDefaults = getDefaultSettingsFromConfig(config) ?? {};
  const base = deepMerge(DEFAULT_SETTINGS, configDefaults);

  const result = await chrome.storage.local.get([STORAGE_KEY]);
  const stored = result[STORAGE_KEY];
  if (!stored || typeof stored !== 'object') {
    return base;
  }
  return deepMerge(base, stored);
}

export async function saveSettings(settings: ExtensionSettings): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: settings });
}

function deepMerge(target: ExtensionSettings, source: Partial<ExtensionSettings>): ExtensionSettings {
  return {
    recording: { ...target.recording, ...source.recording },
    selectors: {
      ...target.selectors,
      ...source.selectors,
      xpathType: source.selectors?.xpathType ?? target.selectors.xpathType,
      locatorPreferenceOrder: source.selectors?.locatorPreferenceOrder ?? target.selectors.locatorPreferenceOrder
    },
    export: { ...target.export, ...source.export },
    advanced: {
      ...target.advanced,
      ...source.advanced,
      proDevOverride: source.advanced?.proDevOverride ?? target.advanced.proDevOverride
    },
    appearance: { ...target.appearance, ...source.appearance }
  };
}
