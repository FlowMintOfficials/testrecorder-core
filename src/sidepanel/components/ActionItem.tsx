/**
 * Individual action item component
 * Displays a single recorded action with edit and delete options
 */

import {
  MousePointer2,
  Type,
  Navigation,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Trash2,
  Edit2,
  MousePointerClick,
  Plus,
  ChevronUp,
  Copy,
  Play,
  PlayCircle,
  Database
} from 'lucide-react';
import type { Action, AssertAction } from '@/types/actions';
import { useState } from 'react';
import { AssertionModal } from './AssertionModal';

interface ActionItemProps {
  action: Action;
  index: number;
  totalCount: number;
  /** Controlled expand (from parent for collapse/expand all). */
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onDelete: (id: string) => void;
  onUpdate: (id: string, updates: Partial<Action>) => void;
  onAddAssertion: (assertion: Omit<AssertAction, 'id' | 'timestamp'>) => void;
  onMoveUp?: (index: number) => void;
  onMoveDown?: (index: number) => void;
  onDuplicate?: (id: string) => void;
  canReorder?: boolean;
  canEditSelector?: boolean;
  canAddAssertion?: boolean;
  canRunFromStep?: boolean;
  onRunFromStep?: (fromIndex: number) => Promise<{ success: boolean; error?: string }>;
  onRunSingleStep?: (stepIndex: number) => Promise<{ success: boolean; error?: string }>;
}

export function ActionItem({
  action,
  index,
  totalCount,
  isExpanded: isExpandedProp,
  onToggleExpand,
  onDelete,
  onUpdate,
  onAddAssertion,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  canReorder,
  canEditSelector,
  canAddAssertion,
  canRunFromStep,
  onRunFromStep,
  onRunSingleStep
}: ActionItemProps) {
  const [localExpanded, setLocalExpanded] = useState(false);
  const isControlled = onToggleExpand !== undefined && isExpandedProp !== undefined;
  const isExpanded = isControlled ? isExpandedProp : localExpanded;
  const handleToggleExpand = isControlled ? (onToggleExpand ?? (() => {})) : () => setLocalExpanded(e => !e);

  const [isEditing, setIsEditing] = useState(false);
  const [editedSelector, setEditedSelector] = useState(action.selector);
  const [showAssertionModal, setShowAssertionModal] = useState(false);
  
  const getActionIcon = () => {
    switch (action.type) {
      case 'click':
      case 'doubleClick':
      case 'rightClick':
        return <MousePointer2 className="w-4 h-4" />;
      case 'type':
        return <Type className="w-4 h-4" />;
      case 'navigate':
        return <Navigation className="w-4 h-4" />;
      case 'assert':
        return <CheckCircle className="w-4 h-4" />;
      case 'extract':
        return <Database className="w-4 h-4" />;
      default:
        return <MousePointerClick className="w-4 h-4" />;
    }
  };
  
  const getActionColor = () => {
    switch (action.type) {
      case 'click':
      case 'doubleClick':
      case 'rightClick':
        return 'bg-gradient-to-br from-primary-100 to-primary-200 text-primary-700';
      case 'type':
        return 'bg-gradient-to-br from-success-100 to-success-200 text-success-700';
      case 'navigate':
        return 'bg-gradient-to-br from-accent-100 to-accent-200 text-accent-700';
      case 'assert':
        return 'bg-gradient-to-br from-warning-100 to-warning-200 text-warning-700';
      case 'extract':
        return 'bg-gradient-to-br from-primary-100 to-primary-200 text-primary-700';
      default:
        return 'bg-gradient-to-br from-slate-100 to-slate-200 text-slate-700';
    }
  };
  
  const handleSaveEdit = () => {
    if (editedSelector !== action.selector) {
      onUpdate(action.id, { selector: editedSelector });
    }
    setIsEditing(false);
  };
  
  const formatTimestamp = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
  };
  
  return (
    <div className="border-2 border-slate-200 dark:border-slate-600 rounded-2xl overflow-hidden bg-white dark:bg-slate-800 hover:border-primary-300 dark:hover:border-primary-500 hover:shadow-soft transition-all">
      {/* Action header */}
      <div className="p-4 flex items-center gap-4">
        <div className="flex-shrink-0 text-sm font-bold text-slate-500 dark:text-slate-400 w-10 text-center bg-slate-100 dark:bg-slate-700 rounded-lg py-1">
          #{index + 1}
        </div>
        
        <div className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center shadow-soft ${getActionColor()}`}>
          {getActionIcon()}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-slate-900 dark:text-slate-100 truncate text-base">
            {action.description}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium px-2 py-1 bg-slate-100 dark:bg-slate-700 rounded-full inline-block mt-1">
            {formatTimestamp(action.timestamp)}
          </div>
        </div>
        
        {/* Step actions: View → Run → Reorder → Add → Edit → Delete */}
        <div className="flex items-center gap-1 sm:gap-2 flex-wrap justify-end">
          {/* 1. View details – right = expand, up = collapse (distinct from Move down) */}
          <button
            onClick={handleToggleExpand}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors"
            title={isExpanded ? 'Collapse' : 'View details'}
          >
            {isExpanded ? (
              <ChevronUp className="w-5 h-5 text-slate-600 dark:text-slate-400" />
            ) : (
              <ChevronRight className="w-5 h-5 text-slate-600 dark:text-slate-400" />
            )}
          </button>

          {/* 2. Run (Pro) */}
          {canRunFromStep && onRunFromStep && (
            <button
              onClick={() => onRunFromStep(index)}
              className="p-2 hover:bg-primary-50 dark:hover:bg-primary-900/30 rounded-xl transition-colors"
              title="Run from this step"
            >
              <PlayCircle className="w-5 h-5 text-primary-600 dark:text-primary-400" />
            </button>
          )}
          {canRunFromStep && onRunSingleStep && (
            <button
              onClick={() => onRunSingleStep(index)}
              className="p-2 hover:bg-primary-50 dark:hover:bg-primary-900/30 rounded-xl transition-colors"
              title="Run this step only"
            >
              <Play className="w-5 h-5 text-primary-600 dark:text-primary-400" />
            </button>
          )}

          {/* 3. Reorder & duplicate (Pro) */}
          {canReorder && (
            <>
              <button
                onClick={() => onMoveUp?.(index)}
                disabled={index === 0}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors disabled:opacity-40"
                title="Move up"
              >
                <ChevronUp className="w-5 h-5 text-slate-600 dark:text-slate-400" />
              </button>
              <button
                onClick={() => onMoveDown?.(index)}
                disabled={index >= totalCount - 1}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors disabled:opacity-40"
                title="Move down"
              >
                <ChevronDown className="w-5 h-5 text-slate-600 dark:text-slate-400" />
              </button>
              <button
                onClick={() => onDuplicate?.(action.id)}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors"
                title="Duplicate step"
              >
                <Copy className="w-5 h-5 text-slate-600 dark:text-slate-400" />
              </button>
            </>
          )}

          {/* 4. Add assertion (Pro) */}
          {canAddAssertion && action.type !== 'assert' && action.selector && (
            <button
              onClick={() => setShowAssertionModal(true)}
              className="p-2 hover:bg-success-50 dark:hover:bg-success-900/30 rounded-xl transition-colors"
              title="Add assertion"
            >
              <Plus className="w-5 h-5 text-success-600 dark:text-success-400" />
            </button>
          )}

          {/* 5. Edit selector (Pro) – expand details so the input is visible */}
          {canEditSelector && (
            <button
              onClick={() => {
                const next = !isEditing;
                setIsEditing(next);
                if (next) {
                  if (!isExpanded) handleToggleExpand();
                  setEditedSelector(action.selector ?? '');
                }
              }}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors"
              title="Edit selector"
            >
              <Edit2 className="w-5 h-5 text-slate-600 dark:text-slate-400" />
            </button>
          )}

          {/* 6. Delete – last, destructive */}
          <button
            onClick={() => onDelete(action.id)}
            className="p-2 hover:bg-error-50 dark:hover:bg-error-900/30 rounded-xl transition-colors"
            title="Delete step"
          >
            <Trash2 className="w-5 h-5 text-error-600 dark:text-error-400" />
          </button>
        </div>
      </div>
      
      {/* Expanded details */}
      {isExpanded && (
        <div className="px-4 py-4 bg-slate-50/50 dark:bg-slate-700/30 border-t-2 border-slate-100 dark:border-slate-600 space-y-3 text-sm">
          <div className="flex gap-3">
            <span className="font-semibold text-slate-600 dark:text-slate-400 min-w-[100px]">Type:</span>
            <span className="text-slate-800 dark:text-slate-200 flex-1 bg-white dark:bg-slate-700 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600 font-mono">{action.type}</span>
          </div>
          
          {(action.selector || isEditing) && (
            <div className="flex gap-3">
              <span className="font-semibold text-slate-600 dark:text-slate-400 min-w-[100px]">CSS Selector:</span>
              {isEditing ? (
                <div className="flex-1 flex gap-2">
                  <input
                    type="text"
                    value={editedSelector}
                    onChange={(e) => setEditedSelector(e.target.value)}
                    className="flex-1 px-3 py-2 border-2 border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm font-mono"
                    placeholder="e.g. #id or .class or [data-testid=...]"
                  />
                  <button
                    onClick={handleSaveEdit}
                    className="px-4 py-2 bg-primary-500 text-white rounded-lg text-sm font-medium hover:bg-primary-600"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <div className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm font-mono break-all dark:text-slate-200">
                  {action.selector || '—'}
                </div>
              )}
            </div>
          )}
          
          {action.xpath && (
            <div className="flex gap-3">
              <span className="font-semibold text-slate-600 dark:text-slate-400 min-w-[100px]">XPath:</span>
              <div className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm font-mono break-all dark:text-slate-200">
                {action.xpath}
              </div>
            </div>
          )}
          
          {action.type === 'type' && 'value' in action && (
            <div className="flex gap-3">
              <span className="font-semibold text-slate-600 dark:text-slate-400 min-w-[100px]">Value:</span>
              <span className="flex-1 text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-700 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600">{action.value}</span>
            </div>
          )}
          
          {action.type === 'navigate' && 'url' in action && (
            <div className="flex gap-3">
              <span className="font-semibold text-slate-600 dark:text-slate-400 min-w-[100px]">URL:</span>
              <div className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm break-all dark:text-slate-200">
                {action.url}
              </div>
            </div>
          )}
          
          {action.type === 'assert' && 'expected' in action && (
            <div className="flex gap-3">
              <span className="font-semibold text-slate-600 dark:text-slate-400 min-w-[100px]">Expected:</span>
              <span className="flex-1 text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-700 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600">{String(action.expected)}</span>
            </div>
          )}
          {action.type === 'extract' && 'variableName' in action && (
            <div className="flex gap-3 flex-wrap">
              <div className="flex gap-3">
                <span className="font-semibold text-slate-600 dark:text-slate-400 min-w-[100px]">Variable:</span>
                <span className="text-slate-800 dark:text-slate-200 bg-primary-50 dark:bg-primary-900/50 px-2 py-1 rounded-lg font-medium">{action.variableName}</span>
              </div>
              <div className="flex gap-3">
                <span className="font-semibold text-slate-600 dark:text-slate-400 min-w-[80px]">Type:</span>
                <span className="text-slate-800 dark:text-slate-200">{action.extractType}</span>
              </div>
              {action.extractType === 'attribute' && action.attribute && (
                <div className="flex gap-3">
                  <span className="font-semibold text-slate-600 dark:text-slate-400 min-w-[80px]">Attribute:</span>
                  <span className="text-slate-800 dark:text-slate-200">{action.attribute}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      
      {/* Assertion Modal */}
      <AssertionModal
        isOpen={showAssertionModal}
        onClose={() => setShowAssertionModal(false)}
        onSave={onAddAssertion}
        targetSelector={action.selector}
      />
    </div>
  );
}
