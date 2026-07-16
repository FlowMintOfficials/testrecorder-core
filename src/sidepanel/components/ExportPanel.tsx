/**
 * Export panel component
 * Allows exporting recorded tests to various formats
 */

import { Download, Copy, Check, Code, Plus, Trash2, Sparkles, Loader2, Upload, FileJson } from 'lucide-react';
import { useState, useMemo, useEffect, useRef } from 'react';
import { useRecordingStore } from '../store/recordingStore';
import { getSettings, updateSettings } from '../store/settingsStore';
import { loadExtensionConfig, getAiExportConfig } from '@/types/extensionConfig';
import { getExporter, getAvailableExporters } from '@/exporters';
import { sendToBackground } from '@/utils/messaging';
import { downloadTestAsJson } from '@/utils/downloadTestJson';
import type { ExportBlock, Test } from '@/types/actions';

function isValidTest(obj: unknown): obj is Test {
  if (!obj || typeof obj !== 'object') return false;
  const o = obj as Record<string, unknown>;
  return (
    typeof o.id === 'string' &&
    typeof o.name === 'string' &&
    Array.isArray(o.actions) &&
    typeof o.createdAt === 'number' &&
    typeof o.updatedAt === 'number'
  );
}

function generateBlockId(): string {
  return `block-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

const AI_EXPORT_FRAMEWORKS = [
  { id: 'python_pytest', label: 'Python + pytest' },
  { id: 'python_behave', label: 'Python + behave' },
  { id: 'javascript_playwright_jest', label: 'JavaScript + Playwright + Jest' }
] as const;

export function ExportPanel() {
  const { actions, currentTest, updateExportBlocks, loadState } = useRecordingStore();
  const [selectedLanguage, setSelectedLanguage] = useState<string>('javascript');
  const importFileInputRef = useRef<HTMLInputElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [aiExportFramework, setAiExportFramework] = useState<string>(AI_EXPORT_FRAMEWORKS[0].id);
  const [aiExportEndpoint, setAiExportEndpoint] = useState<string | null>(null);
  const [aiExportLoading, setAiExportLoading] = useState(false);
  const [aiExportResult, setAiExportResult] = useState<string | null>(null);
  const [aiExportError, setAiExportError] = useState<string | null>(null);
  const [aiExportCopied, setAiExportCopied] = useState(false);
  const [developerMode, setDeveloperMode] = useState(false);
  const [addBlockType, setAddBlockType] = useState<'if' | 'for' | 'while' | 'switch' | null>(null);
  const [newIf, setNewIf] = useState({ start: 1, end: 1, condition: '' });
  const [newFor, setNewFor] = useState({ start: 1, end: 1, variable: 'i', from: '0', to: '10', step: '1' });
  const [newWhile, setNewWhile] = useState({ start: 1, end: 1, condition: '' });
  const [newSwitch, setNewSwitch] = useState({ expression: '', cases: [{ value: '', start: 1, end: 1 }] });

  const exportBlocks: ExportBlock[] = currentTest?.exportBlocks ?? [];
  const maxStep = Math.max(1, actions.length);

  useEffect(() => {
    getSettings().then(s => {
      if (s.export.defaultLanguage) setSelectedLanguage(s.export.defaultLanguage);
    });
  }, []);

  useEffect(() => {
    loadExtensionConfig().then(config => {
      const url = getAiExportConfig(config)?.endpoint?.trim();
      setAiExportEndpoint(url && url.length > 0 ? url : null);
    });
  }, []);

  useEffect(() => {
    getSettings().then(s => {
      setDeveloperMode(!!s?.advanced?.developerMode);
    });
  }, []);

  const handleLanguageChange = async (langId: string) => {
    setSelectedLanguage(langId);
    const s = await getSettings();
    await updateSettings({ export: { ...s.export, defaultLanguage: langId } });
  };
  
  const languages = useMemo(() => {
    return getAvailableExporters().map(exp => ({
      id: exp.id,
      name: `${exp.name} (${exp.framework})`,
      ext: exp.extension
    }));
  }, []);
  
  const generateCode = () => {
    if (actions.length === 0) {
      return '// No actions recorded yet';
    }
    
    try {
      const exporter = getExporter(selectedLanguage);
      const test: Test = currentTest
        ? { ...currentTest, actions }
        : {
            id: 'temp',
            name: 'Recorded Test',
            actions,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            exportBlocks: []
          };
      
      return exporter.export(test);
    } catch (error) {
      console.error('Export error:', error);
      return `// Error exporting: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }
  };

  const handleAddBlock = () => {
    if (addBlockType === 'if') {
      const startIndex = Math.max(0, Math.min(newIf.start - 1, actions.length - 1));
      const endIndex = Math.max(0, Math.min(newIf.end - 1, actions.length - 1));
      if (startIndex > endIndex || !newIf.condition.trim()) return;
      updateExportBlocks([
        ...exportBlocks,
        { id: generateBlockId(), type: 'if', startIndex, endIndex, condition: newIf.condition.trim() }
      ]);
      setNewIf({ start: 1, end: 1, condition: '' });
      setAddBlockType(null);
    } else if (addBlockType === 'for') {
      const startIndex = Math.max(0, Math.min(newFor.start - 1, actions.length - 1));
      const endIndex = Math.max(0, Math.min(newFor.end - 1, actions.length - 1));
      if (startIndex > endIndex) return;
      updateExportBlocks([
        ...exportBlocks,
        {
          id: generateBlockId(),
          type: 'for',
          startIndex,
          endIndex,
          variable: newFor.variable.trim() || 'i',
          from: newFor.from.trim() || '0',
          to: newFor.to.trim() || '10',
          step: newFor.step.trim() || undefined
        }
      ]);
      setNewFor({ start: 1, end: 1, variable: 'i', from: '0', to: '10', step: '1' });
      setAddBlockType(null);
    } else if (addBlockType === 'while') {
      const startIndex = Math.max(0, Math.min(newWhile.start - 1, actions.length - 1));
      const endIndex = Math.max(0, Math.min(newWhile.end - 1, actions.length - 1));
      if (startIndex > endIndex || !newWhile.condition.trim()) return;
      updateExportBlocks([
        ...exportBlocks,
        { id: generateBlockId(), type: 'while', startIndex, endIndex, condition: newWhile.condition.trim() }
      ]);
      setNewWhile({ start: 1, end: 1, condition: '' });
      setAddBlockType(null);
    } else if (addBlockType === 'switch') {
      const cases = newSwitch.cases
        .filter(c => c.value.trim() !== '')
        .map(c => ({
          value: c.value.trim(),
          startIndex: Math.max(0, Math.min(c.start - 1, actions.length - 1)),
          endIndex: Math.max(0, Math.min(c.end - 1, actions.length - 1))
        }));
      if (cases.length === 0 || !newSwitch.expression.trim()) return;
      updateExportBlocks([
        ...exportBlocks,
        { id: generateBlockId(), type: 'switch', expression: newSwitch.expression.trim(), cases }
      ]);
      setNewSwitch({ expression: '', cases: [{ value: '', start: 1, end: 1 }] });
      setAddBlockType(null);
    }
  };

  const handleRemoveBlock = (id: string) => {
    updateExportBlocks(exportBlocks.filter(b => b.id !== id));
  };

  const blockLabel = (b: ExportBlock): string => {
    if (b.type === 'if') return `if (${b.condition})`;
    if (b.type === 'for') return `for (${b.variable} = ${b.from}; ${b.variable} < ${b.to})`;
    if (b.type === 'while') return `while (${b.condition})`;
    if (b.type === 'switch') return `switch (${b.expression})`;
    return '';
  };

  const blockRange = (b: ExportBlock): string => {
    if (b.type === 'switch') {
      const min = Math.min(...b.cases.map(c => c.startIndex));
      const max = Math.max(...b.cases.map(c => c.endIndex));
      return `Steps ${min + 1}–${max + 1}`;
    }
    return `Steps ${b.startIndex + 1}–${b.endIndex + 1}`;
  };
  
  const handleCopy = async () => {
    const code = generateCode();
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  
  const handleDownload = () => {
    const code = generateCode();
    const lang = languages.find(l => l.id === selectedLanguage);
    const filename = `${currentTest?.name || 'test'}.${lang?.ext || 'txt'}`;
    
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  /** AI Export: call configured endpoint with actions + frameworkId; expect { code } or { error }. */
  const handleGenerateAi = async () => {
    if (!aiExportEndpoint) {
      if (developerMode) {
        alert('AI Export endpoint not set. Add aiExport.endpoint in public/extension-config.json (e.g. https://your-api.com/ai-export), then rebuild and reload the extension.');
      } else {
        alert('AI export is not configured for this installation. Contact your administrator or enable Developer mode in Settings for details.');
      }
      return;
    }
    setAiExportLoading(true);
    setAiExportError(null);
    setAiExportResult(null);
    try {
      const testName = currentTest?.name ?? 'Recorded Test';
      const body = { testName, actions, frameworkId: aiExportFramework };
      const res = await fetch(aiExportEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
      if (!res.ok) {
        setAiExportError(data.error ?? `HTTP ${res.status}`);
        return;
      }
      if (data.code != null) {
        setAiExportResult(data.code);
      } else {
        setAiExportError(data.error ?? 'No code in response');
      }
    } catch (err) {
      setAiExportError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setAiExportLoading(false);
    }
  };

  const handleCopyAiResult = async () => {
    if (aiExportResult) {
      await navigator.clipboard.writeText(aiExportResult);
      setAiExportCopied(true);
      setTimeout(() => setAiExportCopied(false), 2000);
    }
  };

  const handleExportJsonClick = () => {
    const test: Test = currentTest
      ? { ...currentTest, actions }
      : {
          id: `test-${Date.now()}`,
          name: 'Recorded Test',
          actions,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          exportBlocks: exportBlocks.length > 0 ? exportBlocks : undefined
        };
    downloadTestAsJson(test);
  };

  const handleImportClick = () => {
    importFileInputRef.current?.click();
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text) as unknown;
      if (!isValidTest(data)) {
        alert('Invalid test file. Need id, name, actions, createdAt, updatedAt.');
        return;
      }
      const res = await sendToBackground<{ success?: boolean; error?: string }>({
        type: 'IMPORT_TEST',
        payload: { test: data }
      });
      if (res?.success !== true && res?.error) {
        alert(res.error);
        return;
      }
      await loadState();
      alert(`Imported "${data.name}" (${data.actions.length} steps).`);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to import file.');
    }
  };
  
  if (actions.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-br from-slate-50 to-primary-50/20 dark:from-black dark:to-amoled-surface">
        <div className="text-center max-w-md">
          <div className="w-24 h-24 bg-gradient-to-br from-primary-100 to-accent-100 dark:from-primary-900/50 dark:to-accent-800/50 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-medium">
            <Code className="w-12 h-12 text-primary-600 dark:text-primary-400" />
          </div>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-3">
            No steps to export
          </h3>
          <p className="text-slate-600 dark:text-slate-400 text-base leading-relaxed mb-6">
            Record some steps first, or import a test from file.
          </p>
          <input
            ref={importFileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleImportFileChange}
            aria-hidden
          />
          <button
            type="button"
            onClick={handleImportClick}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border-2 border-primary-200 dark:border-primary-700 bg-primary-50 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300 hover:bg-primary-100 dark:hover:bg-primary-800/50 font-semibold transition-colors"
          >
            <Upload className="w-5 h-5 shrink-0" aria-hidden />
            <span>Import test from file</span>
          </button>
        </div>
      </div>
    );
  }
  
  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-black">
      <div className="max-w-5xl mx-auto p-6 space-y-6">
        <div className="bg-gradient-to-br from-primary-700 to-accent-600 dark:from-primary-800 dark:to-accent-700 rounded-2xl p-8 text-white shadow-large">
          <h2 className="text-3xl font-bold mb-2">Export Test</h2>
          <p className="text-primary-100 text-lg">
            Export your recorded test to your preferred programming language and testing framework.
          </p>
        </div>
        
        {/* Export Options */}
        <section className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-600 p-8 shadow-soft">
          <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-6">Export Options</h3>
          
          <div className="space-y-6">
            {/* Language selector */}
            <div>
              <label htmlFor="language" className="block text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
                Target Language & Framework
              </label>
              <select
                id="language"
                value={selectedLanguage}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="w-full px-5 py-4 border-2 border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 dark:focus:ring-primary-900/50 transition-all text-base font-medium bg-white"
              >
                {languages.map(lang => (
                  <option key={lang.id} value={lang.id}>
                    {lang.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Action buttons: Copy code, Download code, Export as JSON, Import */}
            <input
              ref={importFileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportFileChange}
              aria-hidden
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                onClick={handleCopy}
                className="flex items-center justify-center gap-3 px-6 py-4 bg-gradient-to-r from-primary-600 to-primary-500 hover:from-primary-700 hover:to-primary-600 text-white rounded-xl transition-all shadow-medium hover:shadow-large font-semibold"
              >
                {copied ? (
                  <>
                    <Check className="w-5 h-5" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-5 h-5" />
                    Copy Code
                  </>
                )}
              </button>
              <button
                onClick={handleDownload}
                className="flex items-center justify-center gap-3 px-6 py-4 bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-800 hover:to-slate-900 text-white rounded-xl transition-all shadow-medium hover:shadow-large font-semibold"
              >
                <Download className="w-5 h-5" />
                Download Code
              </button>
              <button
                type="button"
                onClick={handleExportJsonClick}
                className="flex items-center justify-center gap-3 px-6 py-4 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-600 hover:border-primary-500 dark:hover:border-primary-500 text-slate-700 dark:text-slate-200 rounded-xl transition-all shadow-soft font-semibold"
                title="Export steps as JSON (same format as import)"
              >
                <FileJson className="w-5 h-5" />
                Export as JSON
              </button>
              <button
                type="button"
                onClick={handleImportClick}
                className="flex items-center justify-center gap-3 px-6 py-4 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-600 hover:border-primary-500 dark:hover:border-primary-500 text-slate-700 dark:text-slate-200 rounded-xl transition-all shadow-soft font-semibold"
              >
                <Upload className="w-5 h-5" />
                Import test
              </button>
            </div>
          </div>
        </section>

        {/* AI Export — separate from standard export; does not affect language selector or Copy/Download above */}
        <section className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-600 p-8 shadow-soft">
          <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2 flex items-center gap-2">
            Generate with AI
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
            Send your recorded steps to an AI API to get framework-standard code (e.g. pytest, behave, Playwright + Jest).
          </p>
          {(
            <div className="space-y-4">
              {developerMode && (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  <strong>Config:</strong> <code className="bg-slate-200 dark:bg-slate-600 px-1 rounded">public/extension-config.json</code> → <code className="bg-slate-200 dark:bg-slate-600 px-1 rounded">aiExport.endpoint</code> (your backend URL). API key should live on the server.
                </p>
              )}
              <div>
                <label htmlFor="ai-framework" className="block text-sm font-bold text-slate-900 dark:text-slate-100 mb-2">
                  Target framework
                </label>
                <select
                  id="ai-framework"
                  value={aiExportFramework}
                  onChange={(e) => setAiExportFramework(e.target.value)}
                  disabled={aiExportLoading}
                  className="w-full px-5 py-4 border-2 border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-xl focus:outline-none focus:border-primary-500 text-base font-medium bg-white disabled:opacity-50"
                >
                  {AI_EXPORT_FRAMEWORKS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handleGenerateAi}
                disabled={aiExportLoading || !aiExportEndpoint}
                className="flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-primary-500 to-accent-500 hover:from-primary-600 hover:to-accent-600 disabled:from-slate-400 disabled:to-slate-500 text-white rounded-xl font-semibold shadow-medium transition-all disabled:cursor-not-allowed"
              >
                {aiExportLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Generating…
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    Generate with AI
                  </>
                )}
              </button>
              {!aiExportEndpoint && (
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {developerMode
                    ? <>Set <code className="bg-slate-200 dark:bg-slate-600 px-1 rounded">aiExport.endpoint</code> in extension-config.json to enable.</>
                    : 'AI export is not configured for this installation.'}
                </p>
              )}
              {aiExportError && (
                <div className="p-4 rounded-xl bg-error-50 dark:bg-error-900/30 border border-error-200 dark:border-error-700 text-error-800 dark:text-error-200 text-sm">
                  {aiExportError}
                </div>
              )}
              {aiExportResult && (
                <div className="rounded-xl border-2 border-slate-200 dark:border-slate-600 overflow-hidden">
                  <div className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold flex items-center justify-between">
                    <span>AI-generated code</span>
                    <button
                      type="button"
                      onClick={handleCopyAiResult}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-500 hover:bg-primary-600 text-white text-sm font-medium"
                    >
                      {aiExportCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {aiExportCopied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="p-4 bg-slate-950 dark:bg-slate-900 text-slate-100 text-sm overflow-x-auto max-h-64 overflow-y-auto font-mono whitespace-pre">
                    {aiExportResult}
                  </pre>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Conditional logic (export only) */}
        <section className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-600 p-8 shadow-soft">
          <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">Conditional logic (export only)</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
            Wrap a range of steps in if/else, for, while, or switch. Applied only in the generated code.
          </p>
          {exportBlocks.length > 0 && (
            <ul className="space-y-2 mb-4">
              {exportBlocks.map(b => (
                <li
                  key={b.id}
                  className="flex items-center justify-between gap-2 py-2 px-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg border border-slate-200 dark:border-slate-600"
                >
                  <span className="font-mono text-sm text-slate-700 dark:text-slate-300 truncate flex-1" title={blockLabel(b)}>
                    {b.type}: {blockLabel(b)} — {blockRange(b)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveBlock(b.id)}
                    className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded"
                    title="Remove block"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {addBlockType === null ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setAddBlockType('if')}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary-100 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300 rounded-lg hover:bg-primary-200 dark:hover:bg-primary-800/50 font-medium text-sm"
              >
                <Plus className="w-4 h-4" /> If
              </button>
              <button
                type="button"
                onClick={() => setAddBlockType('for')}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary-100 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300 rounded-lg hover:bg-primary-200 dark:hover:bg-primary-800/50 font-medium text-sm"
              >
                <Plus className="w-4 h-4" /> For
              </button>
              <button
                type="button"
                onClick={() => setAddBlockType('while')}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary-100 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300 rounded-lg hover:bg-primary-200 dark:hover:bg-primary-800/50 font-medium text-sm"
              >
                <Plus className="w-4 h-4" /> While
              </button>
              <button
                type="button"
                onClick={() => setAddBlockType('switch')}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary-100 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300 rounded-lg hover:bg-primary-200 dark:hover:bg-primary-800/50 font-medium text-sm"
              >
                <Plus className="w-4 h-4" /> Switch
              </button>
            </div>
          ) : (
            <div className="border border-slate-200 dark:border-slate-600 rounded-xl p-4 bg-slate-50 dark:bg-slate-700/50 space-y-3">
              {addBlockType === 'if' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Start step (1–{maxStep})</label>
                      <input
                        type="number"
                        min={1}
                        max={maxStep}
                        value={newIf.start}
                        onChange={e => setNewIf(prev => ({ ...prev, start: parseInt(e.target.value, 10) || 1 }))}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">End step (1–{maxStep})</label>
                      <input
                        type="number"
                        min={1}
                        max={maxStep}
                        value={newIf.end}
                        onChange={e => setNewIf(prev => ({ ...prev, end: parseInt(e.target.value, 10) || 1 }))}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Condition (e.g. await page.locator(...).textContent() === &quot;x&quot;)</label>
                    <input
                      type="text"
                      value={newIf.condition}
                      onChange={e => setNewIf(prev => ({ ...prev, condition: e.target.value }))}
                      placeholder="condition"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm font-mono"
                    />
                  </div>
                </>
              )}
              {addBlockType === 'for' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Start step</label>
                      <input
                        type="number"
                        min={1}
                        max={maxStep}
                        value={newFor.start}
                        onChange={e => setNewFor(prev => ({ ...prev, start: parseInt(e.target.value, 10) || 1 }))}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">End step</label>
                      <input
                        type="number"
                        min={1}
                        max={maxStep}
                        value={newFor.end}
                        onChange={e => setNewFor(prev => ({ ...prev, end: parseInt(e.target.value, 10) || 1 }))}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Variable</label>
                      <input
                        type="text"
                        value={newFor.variable}
                        onChange={e => setNewFor(prev => ({ ...prev, variable: e.target.value }))}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">From</label>
                      <input
                        type="text"
                        value={newFor.from}
                        onChange={e => setNewFor(prev => ({ ...prev, from: e.target.value }))}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">To</label>
                      <input
                        type="text"
                        value={newFor.to}
                        onChange={e => setNewFor(prev => ({ ...prev, to: e.target.value }))}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Step (optional)</label>
                      <input
                        type="text"
                        value={newFor.step}
                        onChange={e => setNewFor(prev => ({ ...prev, step: e.target.value }))}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm font-mono"
                      />
                    </div>
                  </div>
                </>
              )}
              {addBlockType === 'while' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Start step</label>
                      <input
                        type="number"
                        min={1}
                        max={maxStep}
                        value={newWhile.start}
                        onChange={e => setNewWhile(prev => ({ ...prev, start: parseInt(e.target.value, 10) || 1 }))}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">End step</label>
                      <input
                        type="number"
                        min={1}
                        max={maxStep}
                        value={newWhile.end}
                        onChange={e => setNewWhile(prev => ({ ...prev, end: parseInt(e.target.value, 10) || 1 }))}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Condition</label>
                    <input
                      type="text"
                      value={newWhile.condition}
                      onChange={e => setNewWhile(prev => ({ ...prev, condition: e.target.value }))}
                      placeholder="condition"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm font-mono"
                    />
                  </div>
                </>
              )}
              {addBlockType === 'switch' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Expression (e.g. role or await page.locator(...).textContent())</label>
                    <input
                      type="text"
                      value={newSwitch.expression}
                      onChange={e => setNewSwitch(prev => ({ ...prev, expression: e.target.value }))}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm font-mono"
                    />
                  </div>
                  <div className="space-y-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Cases (value, start step, end step)</span>
                    {newSwitch.cases.map((c, idx) => (
                      <div key={idx} className="flex gap-2 items-center flex-wrap">
                        <input
                          type="text"
                          value={c.value}
                          onChange={e => {
                            const next = [...newSwitch.cases];
                            next[idx] = { ...next[idx], value: e.target.value };
                            setNewSwitch(prev => ({ ...prev, cases: next }));
                          }}
                          placeholder="value"
                          className="flex-1 min-w-[80px] px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm font-mono"
                        />
                        <input
                          type="number"
                          min={1}
                          max={maxStep}
                          value={c.start}
                          onChange={e => {
                            const next = [...newSwitch.cases];
                            next[idx] = { ...next[idx], start: parseInt(e.target.value, 10) || 1 };
                            setNewSwitch(prev => ({ ...prev, cases: next }));
                          }}
                          className="w-20 px-2 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm"
                        />
                        <input
                          type="number"
                          min={1}
                          max={maxStep}
                          value={c.end}
                          onChange={e => {
                            const next = [...newSwitch.cases];
                            next[idx] = { ...next[idx], end: parseInt(e.target.value, 10) || 1 };
                            setNewSwitch(prev => ({ ...prev, cases: next }));
                          }}
                          className="w-20 px-2 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm"
                        />
                        {newSwitch.cases.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setNewSwitch(prev => ({ ...prev, cases: prev.cases.filter((_, i) => i !== idx) }))}
                            className="text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 text-sm"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setNewSwitch(prev => ({ ...prev, cases: [...prev.cases, { value: '', start: 1, end: 1 }] }))}
                      className="text-sm text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-medium"
                    >
                      + Add case
                    </button>
                  </div>
                </>
              )}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleAddBlock}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium text-sm"
                >
                  Add block
                </button>
                <button
                  type="button"
                  onClick={() => setAddBlockType(null)}
                  className="px-4 py-2 bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-500 font-medium text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
        
        {/* Code preview */}
        <section className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-600 overflow-hidden shadow-soft">
          <div className="px-8 py-5 bg-gradient-to-r from-slate-800 to-slate-900 dark:from-slate-700 dark:to-slate-800 border-b-2 border-slate-700 dark:border-slate-600">
            <h3 className="text-xl font-bold text-white">Code Preview</h3>
            <p className="text-sm text-slate-300 mt-1">
              {`Generated test code with ${actions.length} action${actions.length !== 1 ? 's' : ''}`}
            </p>
          </div>
          <div className="p-0">
            <div className="bg-slate-950 dark:bg-slate-900 text-slate-100 p-8 overflow-x-auto" style={{ maxHeight: '600px' }}>
              <pre className="text-sm font-mono leading-relaxed">{generateCode()}</pre>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
