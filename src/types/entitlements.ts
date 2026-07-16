/**
 * Premium / paid feature entitlements
 * Used to gate Pro features for paid users
 */

export type PremiumFeature =
  | 'playback'
  | 'editSteps'
  | 'testSuites'
  | 'recordAssertions'
  | 'insertWait'
  | 'recordScroll'
  | 'runFromStep'
  | 'editSelector'
  | 'aiExport'
  | 'importTest'
  | 'exportTestJson'
  | 'exportProLanguages';

export const PREMIUM_FEATURES: PremiumFeature[] = [
  'playback',
  'editSteps',
  'testSuites',
  'recordAssertions',
  'insertWait',
  'recordScroll',
  'runFromStep',
  'editSelector',
  'aiExport',
  'importTest',
  'exportTestJson',
  'exportProLanguages'
];

export const FEATURE_LABELS: Record<PremiumFeature, string> = {
  playback: 'Run tests (Playback)',
  editSteps: 'Reorder & duplicate steps',
  testSuites: 'Test Suites',
  recordAssertions: 'Record assertions from page',
  insertWait: 'Insert Wait while recording',
  recordScroll: 'Record scroll',
  runFromStep: 'Run from step / Run single step',
  editSelector: 'Edit selector in step',
  aiExport: 'AI Export (pytest, behave, etc.)',
  importTest: 'Import test from file',
  exportTestJson: 'Export steps as JSON',
  exportProLanguages: 'Export in selected languages (Pro)'
};

export interface EntitlementsState {
  /** Whether the user has an active premium license (set via license key or payment) */
  isPremium: boolean;
}

export const STORAGE_KEY_PREMIUM = 'flowmint_premium';

/** Stored after offline license verification (signed token from Django license system). */
export const STORAGE_KEY_LICENSE = 'flowmint_license';

/** Payload from signed license token (k=key, e=email, p=plan, x=expires_at ISO, s=status). */
export interface LicensePayload {
  k: string;
  e: string;
  p: string;
  x: string | null;
  s: string;
}

export interface StoredLicense {
  token: string;
  payload: LicensePayload;
}
