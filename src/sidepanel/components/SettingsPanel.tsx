/**
 * Settings panel component - Modern design with comprehensive options
 * All settings are persisted and wired to recording, selectors, and export.
 */

import { useState, useEffect } from 'react';
import { 
  Info, 
  Github, 
  FileText, 
  Zap,
  Target,
  Code2,
  Palette,
  Shield,
  Download,
  Upload,
  RotateCcw
} from 'lucide-react';
import { ToggleSwitch } from './ToggleSwitch';
import { ConfirmationModal } from './ConfirmationModal';
import { getSettings, updateSettings, resetSettingsToDefault } from '../store/settingsStore';
import { applyTheme } from '../utils/applyTheme';
import { loadExtensionConfig, getBrandingFromConfig } from '@/types/extensionConfig';
import type { ExtensionSettings } from '@/types/settings';

const DEFAULT_REPO_URL = 'https://github.com/flowmint/recorder';
const DEFAULT_DOCS_URL = 'https://github.com/flowmint/recorder/wiki';
const DEFAULT_SUPPORT_URL = 'https://github.com/flowmint/recorder/issues';

export function SettingsPanel() {
  const [settings, setSettings] = useState<ExtensionSettings | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showClearAllConfirm, setShowClearAllConfirm] = useState(false);
  const [branding, setBranding] = useState<ReturnType<typeof getBrandingFromConfig>>(undefined);

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  useEffect(() => {
    loadExtensionConfig().then((config) => setBranding(getBrandingFromConfig(config)));
  }, []);

  const update = async (partial: Partial<ExtensionSettings>) => {
    const next = await updateSettings(partial);
    setSettings(next);
    return next;
  };

  if (!settings) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50 dark:bg-black">
        <div className="text-slate-500 dark:text-slate-400">Loading settings…</div>
      </div>
    );
  }

  const {
    recording: r,
    selectors: s,
    export: e,
    advanced: a,
    appearance: app
  } = settings;

  const handleExportSettings = () => {
    const dataStr = JSON.stringify(settings, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'flowmint-settings.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSettings = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = async (event) => {
          try {
            const imported = JSON.parse(event.target?.result as string) as ExtensionSettings;
            if (imported?.recording && imported?.selectors && imported?.export && imported?.advanced) {
              const next = await updateSettings(imported);
              setSettings(next);
              alert('Settings imported successfully!');
            } else {
              alert('Invalid settings file format.');
            }
          } catch (error) {
            alert('Failed to import settings. Invalid file format.');
          }
        };
        reader.readAsText(file);
      }
    };
    input.click();
  };

  const handleResetSettings = () => setShowResetConfirm(true);
  const onConfirmResetSettings = async () => {
    const next = await resetSettingsToDefault();
    setSettings(next);
    alert('Settings reset to defaults!');
  };
  const onConfirmClearAll = () => {
    chrome.storage.local.clear(() => {
      alert('✓ All data cleared successfully');
    });
  };

  return (
    <div className="settings-panel flex-1 flex flex-col min-h-0 overflow-y-auto bg-slate-50 dark:bg-black">
      {/* Page header - same style as Steps / Data-driven / Suites / Export */}
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-0 mb-4 flex-shrink-0">
        <div className="bg-gradient-to-br from-primary-700 to-accent-600 dark:from-primary-800 dark:to-accent-700 rounded-2xl p-8 text-white shadow-large">
          <h2 className="text-3xl font-bold mb-2">Settings</h2>
          <p className="text-primary-100 text-lg">
            Customize your recording experience and configure preferences
          </p>
        </div>
      </div>

      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pb-6 flex-1 min-w-0 space-y-6">
        {/* Quick Actions */}
        <div className="grid grid-cols-3 gap-4">
          <button
            onClick={handleExportSettings}
            className="flex items-center justify-center gap-2 p-4 bg-white dark:bg-amoled-surface border-2 border-slate-200 dark:border-slate-600 rounded-xl hover:border-primary-500 hover:shadow-soft transition-all"
          >
            <Download className="w-5 h-5 text-slate-700 dark:text-slate-300" />
            <span className="font-semibold text-slate-900 dark:text-slate-100">Export Settings</span>
          </button>
          
          <button
            onClick={handleImportSettings}
            className="flex items-center justify-center gap-2 p-4 bg-white dark:bg-amoled-surface border-2 border-slate-200 dark:border-slate-600 rounded-xl hover:border-primary-500 hover:shadow-soft transition-all"
          >
            <Upload className="w-5 h-5 text-slate-700 dark:text-slate-300" />
            <span className="font-semibold text-slate-900 dark:text-slate-100">Import Settings</span>
          </button>
          
          <button
            onClick={handleResetSettings}
            className="flex items-center justify-center gap-2 p-4 bg-white dark:bg-amoled-surface border-2 border-slate-200 dark:border-slate-600 rounded-xl hover:border-warning-500 hover:shadow-soft transition-all"
          >
            <RotateCcw className="w-5 h-5 text-slate-700 dark:text-slate-300" />
            <span className="font-semibold text-slate-900 dark:text-slate-100">Reset to Defaults</span>
          </button>
        </div>

        {/* Recording Settings */}
        <section className="bg-white dark:bg-amoled-surface rounded-2xl border-2 border-slate-200 dark:border-slate-600 p-8 shadow-soft">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-gradient-to-br from-error-100 to-error-200 dark:from-error-900/50 dark:to-error-800/50 rounded-xl flex items-center justify-center">
              <Zap className="w-5 h-5 text-error-700 dark:text-error-300" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">Recording</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">Configure how actions are captured</p>
            </div>
          </div>
          
          <div className="space-y-4">
            <SettingRow
              id="auto-save"
              label="Auto-save actions"
              description="Save recorded actions to storage after each action (off = save only when you stop)"
              checked={r.autoSave}
              onChange={(v) => update({ recording: { ...r, autoSave: v } })}
            />
            
            <SettingRow
              id="notifications"
              label="Show notifications"
              description="Show in-app feedback when recording starts, pauses, or stops"
              checked={r.showNotifications}
              onChange={(v) => update({ recording: { ...r, showNotifications: v } })}
            />
            
            <SettingRow
              id="record-hovers"
              label="Record hover events"
              description="Capture mouse hover interactions (may create more steps)"
              checked={r.recordHovers}
              onChange={(v) => update({ recording: { ...r, recordHovers: v } })}
            />
            
            <SettingRow
              id="record-keystrokes"
              label="Record full input on blur"
              description="When on, records the full typed value when you leave the field (recommended)"
              checked={r.recordKeystrokes}
              onChange={(v) => update({ recording: { ...r, recordKeystrokes: v } })}
            />
            
            <SettingRow
              id="smart-waits"
              label="Smart waits"
              description="Reserved for future: auto-add wait commands for dynamic content"
              checked={r.smartWaits}
              onChange={(v) => update({ recording: { ...r, smartWaits: v } })}
            />
            
            <SettingRow
              id="pause-on-blur"
              label="Pause on window blur"
              description="Automatically pause recording when you switch to another window"
              checked={r.pauseOnBlur}
              onChange={(v) => update({ recording: { ...r, pauseOnBlur: v } })}
            />
          </div>
        </section>

        {/* Selector Settings */}
        <section className="bg-white dark:bg-amoled-surface rounded-2xl border-2 border-slate-200 dark:border-slate-600 p-8 shadow-soft">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-gradient-to-br from-primary-100 to-primary-200 dark:from-primary-900/50 dark:to-primary-800/50 rounded-xl flex items-center justify-center">
              <Target className="w-5 h-5 text-primary-700 dark:text-primary-300" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">Selectors</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">Control how elements are identified</p>
            </div>
          </div>
          
          <div className="space-y-4">
            <SettingRow
              id="prefer-data-testid"
              label="Prefer data-testid"
              description="Prioritize data-testid attributes for more stable selectors"
              checked={s.preferDataTestId}
              onChange={(v) => update({ selectors: { ...s, preferDataTestId: v } })}
            />
            
            <SettingRow
              id="prefer-aria-labels"
              label="Prefer ARIA labels"
              description="Use ARIA labels when available (selector generator)"
              checked={s.preferAriaLabels}
              onChange={(v) => update({ selectors: { ...s, preferAriaLabels: v } })}
            />
            
            <SettingRow
              id="use-xpath"
              label="Generate XPath"
              description="Include XPath in recorded actions (used in export)"
              checked={s.useXPath}
              onChange={(v) => update({ selectors: { ...s, useXPath: v } })}
            />

            <div className="p-5 bg-slate-50 dark:bg-amoled-elevated/50 rounded-xl border-2 border-slate-100 dark:border-slate-600">
              <label id="xpath-type-label" className="font-semibold text-slate-900 dark:text-slate-100 block mb-1">
                XPath type
              </label>
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">
                Relative XPath is more stable (from an element with ID). Absolute XPath starts from document root.
              </p>
              <select
                id="xpath-type"
                value={s.xpathType ?? 'relative'}
                onChange={(e) => update({ selectors: { ...s, xpathType: e.target.value as 'relative' | 'absolute' } })}
                className="w-full px-4 py-3 border-2 border-slate-200 dark:border-slate-600 dark:bg-amoled-elevated dark:text-slate-100 rounded-xl focus:outline-none focus:border-primary-500"
              >
                <option value="relative">Relative (recommended)</option>
                <option value="absolute">Absolute</option>
              </select>
            </div>

            <div className="p-5 bg-primary-50/50 dark:bg-primary-900/20 rounded-xl border-2 border-primary-100 dark:border-primary-800/50">
              <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">Locator preference order</div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Recording, playback, and export use this order: <strong>ID → XPath → CSS</strong>. Try ID first, then XPath, then CSS.
              </p>
            </div>
            
            <SettingRow
              id="short-selectors"
              label="Optimize selector length"
              description="Prefer shorter selectors when possible"
              checked={s.shortSelectors}
              onChange={(v) => update({ selectors: { ...s, shortSelectors: v } })}
            />
          </div>
        </section>

        {/* Export Settings */}
        <section className="bg-white dark:bg-amoled-surface rounded-2xl border-2 border-slate-200 dark:border-slate-600 p-8 shadow-soft">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-gradient-to-br from-accent-100 to-accent-200 dark:from-accent-900/50 dark:to-accent-800/50 rounded-xl flex items-center justify-center">
              <Code2 className="w-5 h-5 text-accent-700 dark:text-accent-300" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">Export</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">Configure code generation preferences</p>
            </div>
          </div>
          
          <div className="space-y-6">
            <div>
              <label htmlFor="default-language" className="block font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Default export language
              </label>
              <select
                id="default-language"
                value={e.defaultLanguage}
                onChange={(v) => update({ export: { ...e, defaultLanguage: v.target.value } })}
                className="w-full px-4 py-3 border-2 border-slate-200 dark:border-slate-600 dark:bg-amoled-elevated dark:text-slate-100 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 transition-all"
              >
                <option value="javascript">JavaScript (Playwright)</option>
                <option value="python">Python (Selenium)</option>
                <option value="java">Java (Selenium)</option>
                <option value="csharp">C# (Selenium)</option>
                <option value="ruby">Ruby (Selenium)</option>
              </select>
            </div>
            
            <div>
              <label htmlFor="indent-size" className="block font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Code indentation
              </label>
              <select
                id="indent-size"
                value={e.indentSize}
                onChange={(v) => update({ export: { ...e, indentSize: v.target.value } })}
                className="w-full px-4 py-3 border-2 border-slate-200 dark:border-slate-600 dark:bg-amoled-elevated dark:text-slate-100 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 transition-all"
              >
                <option value="2">2 spaces</option>
                <option value="4">4 spaces</option>
                <option value="tab">Tabs</option>
              </select>
            </div>
            
            <SettingRow
              id="include-comments"
              label="Include comments"
              description="Add descriptive comments to generated code"
              checked={e.includeComments}
              onChange={(v) => update({ export: { ...e, includeComments: v } })}
            />
            
            <SettingRow
              id="use-async"
              label="Use async/await"
              description="Generate async code (JavaScript/Python)"
              checked={e.useAsync}
              onChange={(v) => update({ export: { ...e, useAsync: v } })}
            />
          </div>
        </section>

        {/* Appearance */}
        <section className="bg-white dark:bg-amoled-surface rounded-2xl border-2 border-slate-200 dark:border-slate-600 p-8 shadow-soft">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-gradient-to-br from-primary-100 to-primary-200 dark:from-primary-900/50 dark:to-primary-800/50 rounded-xl flex items-center justify-center">
              <Palette className="w-5 h-5 text-primary-700 dark:text-primary-300" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">Appearance</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">Theme and display</p>
            </div>
          </div>
          <div>
            <label htmlFor="theme" className="block font-semibold text-slate-900 dark:text-slate-100 mb-2">
              Theme
            </label>
            <select
              id="theme"
              value={app.theme}
              onChange={async (e) => {
                const theme = e.target.value as 'light' | 'dark' | 'system';
                const next = await update({ appearance: { ...app, theme } });
                applyTheme(next.appearance.theme);
              }}
              className="w-full px-4 py-3 border-2 border-slate-200 dark:border-slate-600 dark:bg-amoled-elevated dark:text-slate-100 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 transition-all"
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">System (follow OS)</option>
            </select>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              System uses your OS light/dark preference.
            </p>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-600">
            <button
              type="button"
              onClick={() => {
                chrome.storage.local.set({ hasSeenWelcome: false });
                alert('Welcome guide will show again next time you open the Steps tab with no steps.');
              }}
              className="text-sm font-medium text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300"
            >
              Show welcome guide again
            </button>
          </div>
        </section>

        {/* Advanced Settings */}
        <section className="bg-white dark:bg-amoled-surface rounded-2xl border-2 border-slate-200 dark:border-slate-600 p-8 shadow-soft">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-gradient-to-br from-warning-100 to-warning-200 dark:from-warning-900/50 dark:to-warning-800/50 rounded-xl flex items-center justify-center">
              <Shield className="w-5 h-5 text-warning-700 dark:text-warning-300" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">Advanced</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">Power user features and debugging tools</p>
            </div>
          </div>
          
          <div className="space-y-4">
            <SettingRow
              id="developer-mode"
              label="Developer mode"
              description="Reserved for advanced features"
              checked={a.developerMode}
              onChange={(v) => update({ advanced: { ...a, developerMode: v } })}
            />
            <SettingRow
              id="debug-logs"
              label="Debug logging"
              description="Extra console logs (content script & service worker)"
              checked={a.debugLogs}
              onChange={(v) => update({ advanced: { ...a, debugLogs: v } })}
            />
            <SettingRow
              id="experimental-features"
              label="Experimental features"
              description="Reserved for future features"
              checked={a.experimentalFeatures}
              onChange={(v) => update({ advanced: { ...a, experimentalFeatures: v } })}
            />
          </div>
        </section>

        {/* About Section */}
        <section className="bg-white dark:bg-amoled-surface rounded-2xl border-2 border-slate-200 dark:border-slate-600 p-8 shadow-soft">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-gradient-to-br from-success-100 to-success-200 dark:from-success-900/50 dark:to-success-800/50 rounded-xl flex items-center justify-center">
              <Info className="w-5 h-5 text-success-700 dark:text-success-300" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">About</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">Application information and resources</p>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="p-5 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-amoled-elevated/80 dark:to-amoled-elevated rounded-xl border-2 border-slate-100 dark:border-slate-600">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-600 rounded-lg flex items-center justify-center">
                  <Info className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="font-bold text-slate-900 dark:text-slate-100">FlowMint Recorder</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Version 1.0.0</p>
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                Modern browser action recorder with multi-language export
              </p>
            </div>

            <div className="p-5 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-amoled-elevated/80 dark:to-amoled-elevated rounded-xl border-2 border-slate-100 dark:border-slate-600">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-gradient-to-br from-accent-500 to-accent-600 rounded-lg flex items-center justify-center">
                  <Github className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="font-bold text-slate-900 dark:text-slate-100">Source &amp; repo</p>
                  <a 
                    href={branding?.repoUrl || DEFAULT_REPO_URL} 
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-medium"
                  >
                    {(() => {
                      const u = branding?.repoUrl || DEFAULT_REPO_URL;
                      try {
                        const parsed = new URL(u);
                        return `${parsed.host}${parsed.pathname}`;
                      } catch {
                        return 'View repository';
                      }
                    })()} →
                  </a>
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                © FlowMint • Company-owned
              </p>
            </div>

            <div className="p-5 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-amoled-elevated/80 dark:to-amoled-elevated rounded-xl border-2 border-slate-100 dark:border-slate-600">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-gradient-to-br from-success-500 to-success-600 rounded-lg flex items-center justify-center">
                  <FileText className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="font-bold text-slate-900 dark:text-slate-100">Documentation</p>
                  <a 
                    href={branding?.docsUrl || DEFAULT_DOCS_URL} 
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-medium"
                  >
                    View full documentation →
                  </a>
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                Guides, tutorials, and API reference
              </p>
            </div>

            <div className="p-5 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-amoled-elevated/80 dark:to-amoled-elevated rounded-xl border-2 border-slate-100 dark:border-slate-600">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-gradient-to-br from-warning-500 to-warning-600 rounded-lg flex items-center justify-center">
                  <Palette className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="font-bold text-slate-900 dark:text-slate-100">Support</p>
                  <a 
                    href={branding?.supportUrl || DEFAULT_SUPPORT_URL} 
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-medium"
                  >
                    Report issues or feedback →
                  </a>
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                Bug reports and feature requests
              </p>
            </div>
          </div>
        </section>

        {/* Danger Zone */}
        <section className="bg-gradient-to-br from-error-50 to-error-100 dark:from-amoled-surface/90 dark:to-amoled-surface/70 rounded-2xl border-2 border-error-300 dark:border-error-700 p-8 shadow-soft">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-gradient-to-br from-error-500 to-error-600 dark:from-error-600 dark:to-error-700 rounded-xl flex items-center justify-center shadow-medium">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-error-900 dark:text-red-200">Danger Zone</h3>
              <p className="text-sm text-error-700 dark:text-red-300">Irreversible actions - proceed with caution</p>
            </div>
          </div>
          
          <div className="space-y-3">
            <button
              onClick={() => setShowClearAllConfirm(true)}
              className="w-full px-6 py-4 bg-gradient-to-r from-error-600 to-error-700 hover:from-error-700 hover:to-error-800 dark:from-error-600 dark:to-error-700 dark:hover:from-error-500 dark:hover:to-error-600 text-white rounded-xl transition-all font-bold shadow-medium hover:shadow-large"
            >
              Clear All Data
            </button>
            <p className="text-sm text-error-700 dark:text-red-300 text-center font-medium">
              ⚠️ This will permanently delete all saved tests, actions, and preferences
            </p>
          </div>
        </section>
      </div>
      <ConfirmationModal
        isOpen={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        onConfirm={onConfirmResetSettings}
        title="Reset settings?"
        message="Reset all settings to default values? Your current preferences will be lost."
        confirmLabel="Reset"
        cancelLabel="Cancel"
        variant="default"
      />
      <ConfirmationModal
        isOpen={showClearAllConfirm}
        onClose={() => setShowClearAllConfirm(false)}
        onConfirm={onConfirmClearAll}
        title="Clear all data?"
        message="Clear all saved tests and recordings? This action cannot be undone."
        confirmLabel="Clear all"
        cancelLabel="Cancel"
        variant="danger"
      />
    </div>
  );
}

// Reusable setting row component
interface SettingRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

function SettingRow({ id, label, description, checked, onChange, disabled }: SettingRowProps) {
  return (
    <div className="flex items-center justify-between p-5 bg-slate-50 dark:bg-amoled-elevated/50 rounded-xl border-2 border-slate-100 dark:border-slate-600 hover:border-slate-200 dark:hover:border-slate-500 transition-colors">
      <div className="flex-1 pr-4 min-w-0">
        <label id={`${id}-label`} htmlFor={id} className="font-semibold text-slate-900 dark:text-slate-100 block mb-1 cursor-pointer">
          {label}
        </label>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {description}
        </p>
      </div>
      <ToggleSwitch
        id={id}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
      />
    </div>
  );
}
