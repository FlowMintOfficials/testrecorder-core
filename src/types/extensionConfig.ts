/**
 * Extension configuration (extension-config.json).
 * Loaded at runtime so you can change behavior without touching code.
 * Edit public/extension-config.json and reload the extension to apply.
 */

import type { ExtensionSettings } from './settings';
import type { PremiumFeature } from './entitlements';

export interface ExtensionConfigBranding {
  appName?: string;
  tagline?: string;
  upgradeUrl?: string;
  privacyUrl?: string;
  termsUrl?: string;
  /** Main docs / user guide (e.g. GitHub Pages). */
  docsUrl?: string;
  /** GitHub / source repo URL (Source & repo card). */
  repoUrl?: string;
  /** Support / issues URL (e.g. GitHub issues). */
  supportUrl?: string;
}

export interface ExtensionConfigDefaults {
  settings?: Partial<ExtensionSettings>;
}

export interface ExtensionConfigFeatures {
  /** Override list of Pro feature IDs. Empty or omit to use built-in list. */
  proFeaturesList?: string[];
  /** Override labels for Pro features. Key = feature ID, value = label. */
  featureLabels?: Partial<Record<string, string>>;
  /** Deprecated: no longer used; Pro is unlocked by license or premium flag only. */
  defaultUnlockedForDev?: boolean;
}

export interface ExtensionConfigLimits {
  /** Max actions per test (0 = no limit). */
  maxActionsPerTest?: number;
  /** Max tests per suite (0 = no limit). */
  maxTestsPerSuite?: number;
}

/** AI Export: backend URL that converts recorded actions to framework code (pytest, behave, etc.). */
export interface ExtensionConfigAiExport {
  /** POST endpoint: body { testName, actions, frameworkId }, response { code } or { error }. API key should live on the server. */
  endpoint?: string;
}

/** Export: which language IDs require Pro to export (e.g. ["python", "javascript"] = those two are paid). */
export interface ExtensionConfigExport {
  /** Language IDs that require Pro: javascript, python, java, csharp, ruby. Omit or [] = all free. */
  proLanguages?: string[];
}

/** Offline license validation: Ed25519 public key (hex) from Django export_license_public_key_hex. */
export interface ExtensionConfigLicense {
  /** Public key hex – run: python manage.py export_license_public_key_hex. Paste here or set in code. */
  publicKeyHex?: string;
}

export interface ExtensionConfig {
  version?: number;
  branding?: ExtensionConfigBranding;
  /** Optional: license public key for offline validation (see Django license system docs/LICENSING.md). */
  license?: ExtensionConfigLicense;
  defaults?: ExtensionConfigDefaults;
  features?: ExtensionConfigFeatures;
  limits?: ExtensionConfigLimits;
  aiExport?: ExtensionConfigAiExport;
  export?: ExtensionConfigExport;
}

const CONFIG_URL = 'extension-config.json';
const emptyConfig: ExtensionConfig = {};

let cachedConfig: ExtensionConfig | null = null;

/**
 * Load extension-config.json from the extension package.
 * Returns empty config on failure (file missing or invalid JSON).
 */
export async function loadExtensionConfig(): Promise<ExtensionConfig> {
  if (cachedConfig !== null) return cachedConfig;
  try {
    const url = chrome.runtime.getURL(CONFIG_URL);
    const res = await fetch(url);
    if (!res.ok) {
      cachedConfig = emptyConfig;
      return emptyConfig;
    }
    const raw = await res.json();
    cachedConfig = typeof raw === 'object' && raw !== null ? (raw as ExtensionConfig) : emptyConfig;
    return cachedConfig;
  } catch {
    cachedConfig = emptyConfig;
    return emptyConfig;
  }
}

/**
 * Get default settings merged with config defaults.
 * Use when initializing or loading settings (config overrides code defaults).
 */
export function getDefaultSettingsFromConfig(config: ExtensionConfig): Partial<ExtensionSettings> | undefined {
  return config.defaults?.settings;
}

/**
 * Get Pro feature list from config, or undefined to use built-in list.
 */
export function getProFeaturesFromConfig(config: ExtensionConfig): PremiumFeature[] | undefined {
  const list = config.features?.proFeaturesList;
  if (!list || !Array.isArray(list) || list.length === 0) return undefined;
  return list.filter((id): id is PremiumFeature => typeof id === 'string') as PremiumFeature[];
}

/**
 * Get feature label overrides from config.
 */
export function getFeatureLabelsFromConfig(config: ExtensionConfig): Partial<Record<string, string>> | undefined {
  return config.features?.featureLabels;
}

/**
 * Get branding overrides from config.
 */
export function getBrandingFromConfig(config: ExtensionConfig): ExtensionConfigBranding | undefined {
  return config.branding;
}

/**
 * Get limits from config.
 */
export function getLimitsFromConfig(config: ExtensionConfig): ExtensionConfigLimits | undefined {
  return config.limits;
}

/**
 * Get AI Export config (endpoint URL). Extension calls this endpoint when user clicks Generate with AI.
 */
export function getAiExportConfig(config: ExtensionConfig): ExtensionConfigAiExport | undefined {
  return config.aiExport;
}

/**
 * Get Pro export languages: language IDs that require Pro to export (e.g. ["python", "javascript"]).
 */
export function getProExportLanguages(config: ExtensionConfig): string[] {
  const list = config.export?.proLanguages;
  if (!Array.isArray(list)) return [];
  return list.filter((id): id is string => typeof id === 'string');
}

/**
 * Get license public key hex from config (for offline license verification).
 * Set in extension-config.json: "license": { "publicKeyHex": "..." }.
 */
export function getLicensePublicKeyHex(config: ExtensionConfig): string | undefined {
  const hex = config.license?.publicKeyHex;
  return typeof hex === 'string' && hex.length === 64 ? hex : undefined;
}
