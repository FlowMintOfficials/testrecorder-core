/**
 * Test Suites panel - suites (setup/teardown, run order), saved tests, Load, Run, Delete (Pro)
 * Shows pass/fail step details when a test is run from the suite.
 */

import { useState, useEffect, useMemo } from 'react';
import { FolderOpen, Play, Trash2, Loader2, CheckCircle, XCircle, ChevronDown, ChevronUp, Download, Edit2, FileJson, Plus, Layers, Search } from 'lucide-react';
import { sendToBackground } from '@/utils/messaging';
import type { Action, Test } from '@/types/actions';
import type { Suite } from '@/types/suite';
import { useRecordingStore } from '../store/recordingStore';
import type { PlaybackStepResult } from '../store/recordingStore';
import { ConfirmationModal } from './ConfirmationModal';
import { downloadPlaybackReport } from '@/utils/playbackReport';
import { downloadTestAsJson } from '@/utils/downloadTestJson';

function generateSuiteId(): string {
  return `suite-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function SuitesPanel() {
  const [tests, setTests] = useState<Test[]>([]);
  const [suites, setSuites] = useState<Suite[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [runningSuiteId, setRunningSuiteId] = useState<string | null>(null);
  const [lastRunTestId, setLastRunTestId] = useState<string | null>(null);
  const [deleteConfirmTest, setDeleteConfirmTest] = useState<Test | null>(null);
  const [deleteConfirmSuite, setDeleteConfirmSuite] = useState<Suite | null>(null);
  const [expandedResultsId, setExpandedResultsId] = useState<string | null>(null);
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editingSuiteId, setEditingSuiteId] = useState<string | 'new' | null>(null);
  const [suiteForm, setSuiteForm] = useState<{ name: string; setupTestId: string; teardownTestId: string; testIds: string[] }>({ name: '', setupTestId: '', teardownTestId: '', testIds: [] });
  const [testSearchQuery, setTestSearchQuery] = useState('');
  const { loadState, startPlayback, startSuitePlayback, playbackResults, clearPlaybackResults } = useRecordingStore();

  const filteredTests = useMemo(() => {
    const q = testSearchQuery.trim().toLowerCase();
    if (!q) return tests;
    return tests.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.description?.toLowerCase().includes(q) ?? false)
    );
  }, [tests, testSearchQuery]);

  const loadSavedSuites = async () => {
    try {
      const response = await sendToBackground<{ suites: Suite[] }>({ type: 'GET_SAVED_SUITES' });
      setSuites(response?.suites ?? []);
    } catch (error) {
      console.error('Failed to load suites:', error);
      setSuites([]);
    }
  };

  const loadSavedTests = async () => {
    setLoading(true);
    try {
      const response = await sendToBackground<{ tests: Test[] }>({ type: 'GET_SAVED_TESTS' });
      setTests(response?.tests ?? []);
    } catch (error) {
      console.error('Failed to load saved tests:', error);
      setTests([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSavedTests();
    loadSavedSuites();
  }, []);

  const handleLoad = async (test: Test) => {
    try {
      await sendToBackground({ type: 'LOAD_TEST', payload: { testId: test.id } });
      await loadState();
    } catch (error) {
      console.error('Failed to load test:', error);
      alert('Failed to load test.');
    }
  };

  const handleRun = async (test: Test) => {
    try {
      await sendToBackground({ type: 'LOAD_TEST', payload: { testId: test.id } });
      await loadState();
      setRunningId(test.id);
      setLastRunTestId(test.id);
      setExpandedResultsId(test.id);
      const result = await startPlayback();
      setRunningId(null);
      if (!result.success && result.error) {
        alert(`Playback failed: ${result.error}`);
      }
    } catch (error) {
      setRunningId(null);
      console.error('Failed to run test:', error);
      alert('Failed to run test.');
    }
  };

  const handleDelete = (test: Test) => {
    setDeleteConfirmTest(test);
  };
  const handleRunSuite = async (suite: Suite) => {
    try {
      setRunningSuiteId(suite.id);
      const result = await startSuitePlayback(suite.id, true);
      setRunningSuiteId(null);
      if (!result.success && result.error) {
        alert(`Suite failed: ${result.error}`);
      }
    } catch (error) {
      setRunningSuiteId(null);
      console.error('Failed to run suite:', error);
      alert('Failed to run suite.');
    }
  };

  const handleSaveSuite = async () => {
    const name = suiteForm.name.trim();
    if (!name) {
      alert('Enter a suite name.');
      return;
    }
    try {
      if (editingSuiteId === 'new') {
        const suite: Suite = {
          id: generateSuiteId(),
          name,
          testIds: [...suiteForm.testIds],
          setupTestId: suiteForm.setupTestId || null,
          teardownTestId: suiteForm.teardownTestId || null,
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        await sendToBackground({ type: 'SAVE_SUITE', payload: { suite } });
      } else if (editingSuiteId) {
        await sendToBackground({
          type: 'UPDATE_SUITE',
          payload: {
            suiteId: editingSuiteId,
            updates: {
              name,
              testIds: suiteForm.testIds,
              setupTestId: suiteForm.setupTestId || null,
              teardownTestId: suiteForm.teardownTestId || null
            }
          }
        });
      }
      await loadSavedSuites();
      setEditingSuiteId(null);
      setSuiteForm({ name: '', setupTestId: '', teardownTestId: '', testIds: [] });
    } catch (error) {
      console.error('Failed to save suite:', error);
      alert('Failed to save suite.');
    }
  };

  const handleDeleteSuite = (suite: Suite) => {
    setDeleteConfirmSuite(suite);
  };
  const onConfirmDeleteSuite = async () => {
    if (!deleteConfirmSuite) return;
    try {
      await sendToBackground({ type: 'DELETE_SUITE', payload: { suiteId: deleteConfirmSuite.id } });
      await loadSavedSuites();
      setDeleteConfirmSuite(null);
      if (editingSuiteId === deleteConfirmSuite.id) {
        setEditingSuiteId(null);
        setSuiteForm({ name: '', setupTestId: '', teardownTestId: '', testIds: [] });
      }
    } catch (error) {
      console.error('Failed to delete suite:', error);
      alert('Failed to delete suite.');
    }
  };

  const onConfirmDelete = async () => {
    if (!deleteConfirmTest) return;
    try {
      await sendToBackground({ type: 'DELETE_SAVED_TEST', payload: { testId: deleteConfirmTest.id } });
      await loadSavedTests();
      setDeleteConfirmTest(null);
    } catch (error) {
      console.error('Failed to delete test:', error);
      alert('Failed to delete test.');
    }
  };

  const handleStartRename = (test: Test) => {
    setEditingTestId(test.id);
    setEditingName(test.name);
  };

  const handleSaveRename = async () => {
    if (!editingTestId || !editingName.trim()) {
      setEditingTestId(null);
      setEditingName('');
      return;
    }
    try {
      const response = await sendToBackground<{ success?: boolean; error?: string }>({
        type: 'RENAME_SAVED_TEST',
        payload: { testId: editingTestId, name: editingName.trim() }
      });
      if (response?.success !== true && response?.error) {
        alert(response.error);
      } else {
        await loadSavedTests();
      }
    } catch (error) {
      console.error('Failed to rename test:', error);
      alert('Failed to rename test.');
    } finally {
      setEditingTestId(null);
      setEditingName('');
    }
  };

  const handleCancelRename = () => {
    setEditingTestId(null);
    setEditingName('');
  };

  const handleExportJson = (test: Test) => {
    downloadTestAsJson(test);
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50 dark:bg-black">
        <Loader2 className="w-8 h-8 text-primary-500 dark:text-primary-400 animate-spin" />
      </div>
    );
  }

  if (tests.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-slate-50 dark:bg-black">
        <div className="text-center max-w-md">
          <div className="w-24 h-24 bg-gradient-to-br from-primary-100 to-accent-100 dark:from-primary-900/50 dark:to-accent-800/50 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-medium">
            <FolderOpen className="w-12 h-12 text-primary-600 dark:text-primary-400" />
          </div>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-3">No saved tests</h3>
          <p className="text-slate-600 dark:text-slate-400">
            Stop a recording to save it as a test. Your saved tests will appear here.
          </p>
        </div>
      </div>
    );
  }

  const getResultsForTest = (test: Test): PlaybackStepResult[] => {
    if (test.id !== lastRunTestId || playbackResults.length === 0) return [];
    return playbackResults;
  };

  const getStepDescription = (action: Action): string => {
    return action.description || action.type;
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-y-auto bg-slate-50 dark:bg-black">
      {/* Page header - same style as Actions / Data-driven / Export / Settings */}
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-0 mb-4 flex-shrink-0">
        <div className="bg-gradient-to-br from-primary-700 to-accent-600 dark:from-primary-800 dark:to-accent-700 rounded-2xl p-8 text-white shadow-large">
          <h2 className="text-3xl font-bold mb-2">
            Test Suites
          </h2>
          <p className="text-primary-100 text-lg">
            Save and manage multiple tests, run them anytime, and organize your flows.
          </p>
        </div>
      </div>
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pb-6 flex-1 min-h-0 min-w-0">
        {/* Suites: setup/teardown, run order */}
        <div className="mb-8">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Layers className="w-5 h-5 text-primary-600 dark:text-primary-400" />
              Suites ({suites.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                setEditingSuiteId('new');
                setSuiteForm({ name: '', setupTestId: '', teardownTestId: '', testIds: [] });
              }}
              className="inline-flex items-center gap-2 px-3 py-2 bg-primary-600 dark:bg-primary-500 text-white rounded-xl font-medium text-sm hover:bg-primary-700 dark:hover:bg-primary-600 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Create suite
            </button>
          </div>
          {editingSuiteId && (
            <div className="mb-4 p-4 bg-white dark:bg-amoled-surface border-2 border-slate-200 dark:border-slate-600 rounded-xl space-y-4">
              <h4 className="font-semibold text-slate-900 dark:text-slate-100">{editingSuiteId === 'new' ? 'New suite' : 'Edit suite'}</h4>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Name</label>
                <input
                  type="text"
                  value={suiteForm.name}
                  onChange={(e) => setSuiteForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Smoke tests"
                  className="w-full px-3 py-2 border-2 border-slate-200 dark:border-slate-600 dark:bg-amoled-elevated dark:text-slate-100 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Setup (run once before all tests)</label>
                <select
                  value={suiteForm.setupTestId}
                  onChange={(e) => setSuiteForm((f) => ({ ...f, setupTestId: e.target.value }))}
                  className="w-full px-3 py-2 border-2 border-slate-200 dark:border-slate-600 dark:bg-amoled-elevated dark:text-slate-100 rounded-lg text-sm"
                >
                  <option value="">None</option>
                  {tests.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Tests (run in order)</label>
                <div className="flex gap-2 mb-2">
                  <select
                    value=""
                    onChange={(e) => {
                      const id = e.target.value;
                      if (id && !suiteForm.testIds.includes(id)) setSuiteForm((f) => ({ ...f, testIds: [...f.testIds, id] }));
                      e.target.value = '';
                    }}
                    className="flex-1 px-3 py-2 border-2 border-slate-200 dark:border-slate-600 dark:bg-amoled-elevated dark:text-slate-100 rounded-lg text-sm"
                  >
                    <option value="">Add test…</option>
                    {tests.filter((t) => !suiteForm.testIds.includes(t.id)).map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
                <ul className="space-y-1">
                  {suiteForm.testIds.map((id, idx) => {
                    const test = tests.find((t) => t.id === id);
                    return (
                      <li key={id} className="flex items-center gap-2 py-1.5 px-2 bg-slate-50 dark:bg-amoled-elevated rounded-lg text-sm">
                        <span className="flex-1 text-slate-900 dark:text-slate-100">{test?.name ?? id}</span>
                        <button type="button" onClick={() => setSuiteForm((f) => ({ ...f, testIds: f.testIds.filter((_, i) => i !== idx) }))} className="text-slate-500 dark:text-slate-400 hover:text-error-600 dark:hover:text-error-400">Remove</button>
                        {idx > 0 && <button type="button" onClick={() => setSuiteForm((f) => ({ ...f, testIds: [...f.testIds.slice(0, idx - 1), f.testIds[idx], f.testIds[idx - 1], ...f.testIds.slice(idx + 1)] }))} className="text-slate-500 dark:text-slate-400">↑</button>}
                        {idx < suiteForm.testIds.length - 1 && <button type="button" onClick={() => setSuiteForm((f) => ({ ...f, testIds: [...f.testIds.slice(0, idx), f.testIds[idx + 1], f.testIds[idx], ...f.testIds.slice(idx + 2)] }))} className="text-slate-500 dark:text-slate-400">↓</button>}
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Teardown (run once after all tests)</label>
                <select
                  value={suiteForm.teardownTestId}
                  onChange={(e) => setSuiteForm((f) => ({ ...f, teardownTestId: e.target.value }))}
                  className="w-full px-3 py-2 border-2 border-slate-200 dark:border-slate-600 dark:bg-amoled-elevated dark:text-slate-100 rounded-lg text-sm"
                >
                  <option value="">None</option>
                  {tests.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={handleSaveSuite} className="px-4 py-2 bg-primary-600 dark:bg-primary-500 text-white rounded-lg font-medium text-sm">Save</button>
                <button type="button" onClick={() => { setEditingSuiteId(null); setSuiteForm({ name: '', setupTestId: '', teardownTestId: '', testIds: [] }); }} className="px-4 py-2 bg-slate-200 dark:bg-amoled-elevated text-slate-700 dark:text-slate-300 rounded-lg font-medium text-sm">Cancel</button>
              </div>
            </div>
          )}
          <ul className="space-y-2">
            {suites.map((suite) => (
              <li key={suite.id} className="flex items-center justify-between gap-4 p-3 bg-white dark:bg-amoled-surface border-2 border-slate-200 dark:border-slate-600 rounded-xl">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">{suite.name}</div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {suite.setupTestId ? 'Setup + ' : ''}{suite.testIds.length} test(s){suite.teardownTestId ? ' + Teardown' : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => handleRunSuite(suite)} disabled={runningSuiteId !== null} className="p-2 hover:bg-success-50 dark:hover:bg-success-900/30 rounded-lg transition-colors disabled:opacity-50" title="Run suite">
                    {runningSuiteId === suite.id ? <Loader2 className="w-5 h-5 text-success-600 dark:text-success-400 animate-spin" /> : <Play className="w-5 h-5 text-success-600 dark:text-success-400" />}
                  </button>
                  <button onClick={() => { const s = suites.find((x) => x.id === suite.id); if (s) { setEditingSuiteId(s.id); setSuiteForm({ name: s.name, setupTestId: s.setupTestId ?? '', teardownTestId: s.teardownTestId ?? '', testIds: s.testIds ?? [] }); } }} className="p-2 hover:bg-slate-100 dark:hover:bg-amoled-elevated rounded-lg transition-colors" title="Edit suite">
                    <Edit2 className="w-5 h-5 text-slate-600 dark:text-slate-400" />
                  </button>
                  <button onClick={() => handleDeleteSuite(suite)} className="p-2 hover:bg-error-50 dark:hover:bg-error-900/30 rounded-lg transition-colors" title="Delete suite">
                    <Trash2 className="w-5 h-5 text-error-600 dark:text-error-400" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center gap-3 mb-4">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Saved tests ({filteredTests.length}{testSearchQuery.trim() ? ` of ${tests.length}` : ''})</h3>
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
            <input
              type="text"
              value={testSearchQuery}
              onChange={(e) => setTestSearchQuery(e.target.value)}
              placeholder="Search tests…"
              className="w-full pl-9 pr-3 py-2 border-2 border-slate-200 dark:border-slate-600 dark:bg-amoled-elevated dark:text-slate-100 rounded-lg text-sm placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-primary-500 dark:focus:border-primary-400"
              aria-label="Search tests"
            />
          </div>
        </div>
        {filteredTests.length === 0 && (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
            {testSearchQuery.trim() ? `No tests match "${testSearchQuery.trim()}". Try a different search.` : 'No saved tests.'}
          </p>
        )}
        <ul className="w-full space-y-3">
          {filteredTests.map((test) => {
            const results = getResultsForTest(test);
            const passed = results.filter((r: PlaybackStepResult) => r.success).length;
            const failed = results.filter((r: PlaybackStepResult) => !r.success).length;
            const hasResults = results.length > 0;
            const isExpanded = expandedResultsId === test.id;

            return (
              <li
                key={test.id}
                className={`w-full bg-white dark:bg-slate-800 border-2 rounded-xl overflow-hidden transition-colors ${
                  hasResults
                    ? failed > 0
                      ? 'border-error-300 dark:border-error-600'
                      : 'border-success-300 dark:border-success-600'
                    : 'border-slate-200 dark:border-slate-600 hover:border-primary-300 dark:hover:border-primary-500'
                }`}
              >
                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    {editingTestId === test.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRename();
                            if (e.key === 'Escape') handleCancelRename();
                          }}
                          onBlur={handleSaveRename}
                          className="flex-1 min-w-0 px-2 py-1 border-2 border-primary-300 dark:border-primary-500 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 dark:bg-slate-700 focus:outline-none focus:border-primary-500"
                          autoFocus
                          aria-label="Rename test"
                        />
                      </div>
                    ) : (
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">{test.name}</div>
                    )}
                    <div className="text-sm text-slate-500 dark:text-slate-400">
                      {test.actions.length} steps · {new Date(test.updatedAt).toLocaleDateString()}
                      {hasResults && (
                        <span className={`ml-2 font-medium ${failed > 0 ? 'text-error-600 dark:text-error-400' : 'text-success-600 dark:text-success-400'}`}>
                          · {passed} passed, {failed} failed
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {editingTestId !== test.id && (
                      <button
                        onClick={() => handleStartRename(test)}
                        className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                        title="Rename test"
                      >
                        <Edit2 className="w-5 h-5 text-slate-600 dark:text-slate-400" />
                      </button>
                    )}
                    <button
                      onClick={() => handleLoad(test)}
                      className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                      title="Load into editor"
                    >
                      <FolderOpen className="w-5 h-5 text-slate-600 dark:text-slate-400" />
                    </button>
                    <button
                      onClick={() => handleRun(test)}
                      disabled={runningId !== null}
                      className="p-2 hover:bg-success-50 dark:hover:bg-success-900/30 rounded-lg transition-colors disabled:opacity-50"
                      title="Run test"
                    >
                      {runningId === test.id ? (
                        <Loader2 className="w-5 h-5 text-success-600 dark:text-success-400 animate-spin" />
                      ) : (
                        <Play className="w-5 h-5 text-success-600 dark:text-success-400" />
                      )}
                    </button>
                    <button
                      onClick={() => handleExportJson(test)}
                      className="p-2 hover:bg-primary-50 dark:hover:bg-primary-900/30 rounded-lg transition-colors"
                      title="Export steps as JSON"
                    >
                      <FileJson className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                    </button>
                    <button
                      onClick={() => handleDelete(test)}
                      className="p-2 hover:bg-error-50 dark:hover:bg-error-900/30 rounded-lg transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-5 h-5 text-error-600 dark:text-error-400" />
                    </button>
                    {hasResults && (
                      <>
                        <button
                          onClick={() => {
                            if (lastRunTestId === test.id) {
                              downloadPlaybackReport(test.name, test.actions, playbackResults);
                            }
                          }}
                          className="p-2 hover:bg-primary-50 dark:hover:bg-primary-900/30 rounded-lg transition-colors"
                          title="Download HTML report with step screenshots"
                        >
                          <Download className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                        </button>
                        <button
                          onClick={() => setExpandedResultsId(isExpanded ? null : test.id)}
                          className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                          title={isExpanded ? 'Collapse results' : 'Show step details'}
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-5 h-5 text-slate-600 dark:text-slate-400" />
                          ) : (
                            <ChevronDown className="w-5 h-5 text-slate-600 dark:text-slate-400" />
                          )}
                        </button>
                        <button
                          onClick={() => {
                            if (lastRunTestId === test.id) {
                              clearPlaybackResults();
                              setLastRunTestId(null);
                              setExpandedResultsId(null);
                            }
                          }}
                          className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-500 dark:text-slate-400 text-xs font-medium"
                          title="Clear results"
                        >
                          Clear
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {hasResults && isExpanded && (
                  <div className="border-t border-slate-200 dark:border-slate-600 bg-slate-50/80 dark:bg-slate-700/50 px-4 py-3">
                    <div className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Step details</div>
                    <ul className="space-y-2 max-h-64 overflow-y-auto">
                      {test.actions.map((action, index) => {
                        const result = results.find((r) => r.actionId === action.id);
                        const skipped = result === undefined;
                        const success = result?.success ?? false;
                        const error = result?.error;
                        return (
                          <li
                            key={action.id}
                            className={`flex items-start gap-2 text-sm rounded-lg px-3 py-2 ${
                              skipped
                                ? 'bg-slate-100 dark:bg-slate-600/50 text-slate-600 dark:text-slate-400'
                                : success
                                  ? 'bg-success-50 dark:bg-success-900/30 text-success-800 dark:text-success-200'
                                  : 'bg-error-50 dark:bg-error-900/30 text-error-800 dark:text-error-200'
                            }`}
                          >
                            {skipped ? (
                              <span className="w-4 h-4 flex-shrink-0 mt-0.5 text-slate-400 dark:text-slate-500 text-xs">—</span>
                            ) : success ? (
                              <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-success-600 dark:text-success-400" />
                            ) : (
                              <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-error-600 dark:text-error-400" />
                            )}
                            <div className="min-w-0 flex-1">
                              <span className="font-medium">Step {index + 1}:</span>{' '}
                              {getStepDescription(action)}
                              {skipped && (
                                <div className="mt-0.5 text-slate-500 dark:text-slate-400 text-xs">Skipped (opened in new tab)</div>
                              )}
                              {error && !skipped && (
                                <div className="mt-1 text-error-700 dark:text-error-300 text-xs">{error}</div>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <ConfirmationModal
        isOpen={!!deleteConfirmTest}
        onClose={() => setDeleteConfirmTest(null)}
        onConfirm={onConfirmDelete}
        title="Delete test?"
        message={deleteConfirmTest ? `Delete test "${deleteConfirmTest.name}"? This cannot be undone.` : ''}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
      />
      <ConfirmationModal
        isOpen={!!deleteConfirmSuite}
        onClose={() => setDeleteConfirmSuite(null)}
        onConfirm={onConfirmDeleteSuite}
        title="Delete suite?"
        message={deleteConfirmSuite ? `Delete suite "${deleteConfirmSuite.name}"? This cannot be undone.` : ''}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
      />
    </div>
  );
}
