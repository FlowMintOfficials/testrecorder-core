/**
 * Action list component
 * Displays all recorded actions in chronological order
 */

import { useState, useCallback } from 'react';
import { useRecordingStore } from '../store/recordingStore';
import { ActionItem } from './ActionItem';
import { ConfirmationModal } from './ConfirmationModal';
import { ExtractModal } from './ExtractModal';
import { FileCode, Database, ChevronsUp, ChevronsDown, FileJson } from 'lucide-react';
import type { Action, AssertAction, ExtractAction, Test } from '@/types/actions';
import { downloadTestAsJson } from '@/utils/downloadTestJson';

export function ActionList() {
  const {
    actions,
    currentTest,
    removeAction,
    updateAction,
    addAction,
    reorderActions,
    duplicateAction,
    startPlaybackFromStep,
    runSingleStep
  } = useRecordingStore();
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [showExtractModal, setShowExtractModal] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const isExpanded = useCallback((id: string) => expandedIds.has(id), [expandedIds]);
  const toggleExpand = useCallback((id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const expandAll = useCallback(() => {
    setExpandedIds(new Set(actions.map((a: Action) => a.id)));
  }, [actions]);
  const collapseAll = useCallback(() => {
    setExpandedIds(new Set());
  }, []);

  const handleExportStepsClick = useCallback(() => {
    const test: Test = currentTest
      ? { ...currentTest, actions }
      : {
          id: `test-${Date.now()}`,
          name: 'Recorded Test',
          actions,
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
    downloadTestAsJson(test);
  }, [currentTest, actions]);

  const handleDeleteRequest = (id: string) => setPendingDeleteId(id);
  const onConfirmDeleteStep = () => {
    if (pendingDeleteId) {
      removeAction(pendingDeleteId);
      setPendingDeleteId(null);
    }
  };
  const pendingAction = pendingDeleteId ? actions.find((a: Action) => a.id === pendingDeleteId) : null;
  
  const handleAddAssertion = (assertion: Omit<AssertAction, 'id' | 'timestamp'>) => {
    const newAssertion: AssertAction = {
      ...assertion,
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now()
    };
    addAction(newAssertion);
  };
  
  const handleAddExtract = (extract: Omit<ExtractAction, 'id' | 'timestamp'>) => {
    const newExtract: ExtractAction = {
      ...extract,
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now()
    };
    addAction(newExtract);
  };
  
  if (actions.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-br from-slate-50 to-primary-50/20 dark:from-black dark:to-amoled-surface">
        <div className="text-center max-w-md">
          <div className="w-24 h-24 bg-gradient-to-br from-primary-100 to-accent-100 dark:from-primary-900/50 dark:to-accent-800/50 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-medium">
            <FileCode className="w-12 h-12 text-primary-600 dark:text-primary-400" />
          </div>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-3">
            Ready to Record
          </h3>
          <p className="text-slate-600 dark:text-slate-400 text-base leading-relaxed">
            Click "Start Recording" to begin capturing your browser steps.
            All clicks, inputs, and navigations will be recorded automatically.
          </p>
        </div>
      </div>
    );
  }
  
  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-black">
      <div className="max-w-5xl mx-auto p-6 space-y-3">
        <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Recorded Steps ({actions.length})
          </h2>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={collapseAll}
              className="p-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              title="Collapse all steps"
              aria-label="Collapse all steps"
            >
              <ChevronsUp className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={expandAll}
              className="p-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              title="Expand all steps"
              aria-label="Expand all steps"
            >
              <ChevronsDown className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleExportStepsClick}
              className="p-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              title="Export steps as JSON"
              aria-label="Export steps as JSON"
            >
              <FileJson className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowExtractModal(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl border-2 border-primary-200 dark:border-primary-700 bg-primary-50 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300 hover:bg-primary-100 dark:hover:bg-primary-800/50 font-medium text-sm"
            >
              <Database className="w-4 h-4" />
              Extract value to variable
            </button>
          </div>
        </div>
        {actions.map((action: Action, index: number) => (
          <ActionItem
            key={action.id}
            action={action}
            index={index}
            totalCount={actions.length}
            isExpanded={isExpanded(action.id)}
            onToggleExpand={() => toggleExpand(action.id)}
            onDelete={handleDeleteRequest}
            onUpdate={updateAction}
            onAddAssertion={handleAddAssertion}
            onMoveUp={(i) => reorderActions(i, i - 1)}
            onMoveDown={(i) => reorderActions(i, i + 1)}
            onDuplicate={duplicateAction}
            canReorder={true}
            canEditSelector={true}
            canAddAssertion={true}
            canRunFromStep={true}
            onRunFromStep={startPlaybackFromStep}
            onRunSingleStep={runSingleStep}
          />
        ))}
      </div>
      <ConfirmationModal
        isOpen={!!pendingDeleteId}
        onClose={() => setPendingDeleteId(null)}
        onConfirm={onConfirmDeleteStep}
        title="Delete step?"
        message={
          pendingAction
            ? `Delete this step: "${pendingAction.description || pendingAction.type}"?`
            : ''
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
      />
      <ExtractModal
        isOpen={showExtractModal}
        onClose={() => setShowExtractModal(false)}
        onSave={handleAddExtract}
      />
    </div>
  );
}
