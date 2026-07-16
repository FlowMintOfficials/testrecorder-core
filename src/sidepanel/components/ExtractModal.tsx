/**
 * Modal to add an "Extract" step: capture a value from the page into a variable.
 * Used for variables and data-driven flows.
 */

import { X, Database } from 'lucide-react';
import { useState, useEffect } from 'react';
import type { ExtractAction, ExtractType } from '@/types/actions';
import { isValidVariableName } from '@/utils/interpolation';

export interface ExtractModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (extract: Omit<ExtractAction, 'id' | 'timestamp'>) => void;
  /** Pre-filled selector (e.g. from a step or empty for manual entry) */
  initialSelector?: string;
}

const EXTRACT_TYPES: { value: ExtractType; label: string }[] = [
  { value: 'text', label: 'Text content' },
  { value: 'attribute', label: 'Attribute value' },
  { value: 'value', label: 'Input/select value' }
];

export function ExtractModal({
  isOpen,
  onClose,
  onSave,
  initialSelector = ''
}: ExtractModalProps) {
  const [variableName, setVariableName] = useState('');
  const [selector, setSelector] = useState(initialSelector);
  const [extractType, setExtractType] = useState<ExtractType>('text');
  const [attributeName, setAttributeName] = useState('');
  const [variableError, setVariableError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelector(initialSelector);
      setVariableName('');
      setExtractType('text');
      setAttributeName('');
      setVariableError('');
    }
  }, [isOpen, initialSelector]);

  if (!isOpen) return null;

  const handleSave = () => {
    const trimmed = variableName.trim();
    if (!trimmed) {
      setVariableError('Variable name is required');
      return;
    }
    if (!isValidVariableName(trimmed)) {
      setVariableError('Use only letters, numbers, and underscores (e.g. userName, order_id)');
      return;
    }
    if (!selector.trim()) {
      setVariableError('Selector is required');
      return;
    }
    if (extractType === 'attribute' && !attributeName.trim()) {
      setVariableError('Attribute name is required for attribute extraction');
      return;
    }
    const description =
      extractType === 'text'
        ? `Extract text into ${trimmed}`
        : extractType === 'attribute'
          ? `Extract attribute "${attributeName}" into ${trimmed}`
          : `Extract value into ${trimmed}`;
    const extractAction: Omit<ExtractAction, 'id' | 'timestamp'> = {
      type: 'extract',
      selector: selector.trim(),
      description,
      variableName: trimmed,
      extractType,
      attribute: extractType === 'attribute' ? attributeName.trim() : undefined
    };
    onSave(extractAction);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-md w-full overflow-hidden border-2 border-slate-200 dark:border-slate-600">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-900/50 flex items-center justify-center">
              <Database className="w-5 h-5 text-primary-600 dark:text-primary-400" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Extract to variable</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">Store element content in a variable for use in later steps</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Variable name</label>
              <input
                type="text"
                value={variableName}
                onChange={(e) => {
                  setVariableName(e.target.value);
                  setVariableError('');
                }}
                placeholder="e.g. userName, orderId"
                className="w-full px-3 py-2 border-2 border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-xl focus:outline-none focus:border-primary-500"
              />
              {variableError && <p className="mt-1 text-sm text-error-600 dark:text-error-400">{variableError}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">CSS selector</label>
              <input
                type="text"
                value={selector}
                onChange={(e) => setSelector(e.target.value)}
                placeholder="#id or .class or [data-testid='x']"
                className="w-full px-3 py-2 border-2 border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-xl focus:outline-none focus:border-primary-500 font-mono text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Extract</label>
              <select
                value={extractType}
                onChange={(e) => setExtractType(e.target.value as ExtractType)}
                className="w-full px-3 py-2 border-2 border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-xl focus:outline-none focus:border-primary-500"
              >
                {EXTRACT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            {extractType === 'attribute' && (
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Attribute name</label>
                <input
                  type="text"
                  value={attributeName}
                  onChange={(e) => setAttributeName(e.target.value)}
                  placeholder="e.g. href, data-id"
                  className="w-full px-3 py-2 border-2 border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-xl focus:outline-none focus:border-primary-500"
                />
              </div>
            )}
          </div>

          <div className="mt-6 flex gap-3 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white font-medium"
            >
              Add extract step
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
