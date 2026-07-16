/**
 * Entitlements store – premium / paid feature access
 * Reads from chrome.storage: flowmint_premium, flowmint_license (offline signed token).
 */

import { create } from 'zustand';
import type { PremiumFeature, StoredLicense } from '@/types/entitlements';

interface EntitlementsStore {
  isPremium: boolean;
  isLoading: boolean;
  /** Valid license from storage (if any). */
  license: StoredLicense | null;
  loadEntitlements: () => Promise<void>;
  setPremium: (value: boolean) => Promise<void>;
  /** Set validated license (enables Pro) or clear it. */
  setLicense: (license: StoredLicense | null) => Promise<void>;
  hasFeature: (feature: PremiumFeature) => boolean;
}

/**
 * Open-source build: all features are free.
 * The entitlements API is kept intact so existing imports keep working,
 * but every feature is always unlocked and there is no license/premium gating.
 */
export const useEntitlementsStore = create<EntitlementsStore>(() => ({
  isPremium: true,
  isLoading: false,
  license: null,

  loadEntitlements: async () => {
    // Nothing to load — everything is unlocked in the open-source build.
  },

  setPremium: async () => {
    // No-op: the extension is fully free.
  },

  setLicense: async () => {
    // No-op: no licensing in the open-source build.
  },

  // Every feature is available for free.
  hasFeature: (_feature: PremiumFeature) => true
}));
