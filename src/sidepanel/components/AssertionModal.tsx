/**
 * Assertion modal component
 * Allows users to add assertions to recorded actions
 */

import { X, CheckCircle } from 'lucide-react';
import { useState } from 'react';
import type { AssertAction, AssertionType } from '@/types/actions';

interface AssertionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (assertion: Omit<AssertAction, 'id' | 'timestamp'>) => void;
  targetSelector: string;
  targetElement?: {
    text?: string;
    isVisible?: boolean;
    attributes?: Record<string, string>;
  };
}

export function AssertionModal({ 
  isOpen, 
  onClose, 
  onSave, 
  targetSelector,
  targetElement 
}: AssertionModalProps) {
  const [assertionType, setAssertionType] = useState<AssertionType>('visibility');
  const [operator, setOperator] = useState<'equals' | 'contains' | 'greaterThan' | 'lessThan' | 'exists'>('equals');
  const [expectedValue, setExpectedValue] = useState('');
  const [attributeName, setAttributeName] = useState('');
  
  if (!isOpen) return null;
  
  const handleSave = () => {
    let expected: string | number | boolean = expectedValue;
    
    // Convert expected value based on assertion type
    if (assertionType === 'visibility') {
      expected = expectedValue === 'true';
    } else if (assertionType === 'count') {
      expected = parseInt(expectedValue, 10) || 0;
    }
    
    const assertion: Omit<AssertAction, 'id' | 'timestamp'> = {
      type: 'assert',
      selector: targetSelector,
      description: generateDescription(),
      assertionType,
      expected,
      operator,
      attribute: assertionType === 'attribute' ? attributeName : undefined
    };
    
    onSave(assertion);
    onClose();
  };
  
  const generateDescription = () => {
    switch (assertionType) {
      case 'text':
        return `Assert text ${operator} "${expectedValue}"`;
      case 'visibility':
        return `Assert element is ${expectedValue === 'true' ? 'visible' : 'hidden'}`;
      case 'attribute':
        return `Assert attribute "${attributeName}" ${operator} "${expectedValue}"`;
      case 'count':
        return `Assert element count ${operator} ${expectedValue}`;
      case 'url':
        return `Assert URL ${operator} "${expectedValue}"`;
      case 'value':
        return `Assert value ${operator} "${expectedValue}"`;
      default:
        return 'Assert';
    }
  };
  
  const renderAssertionFields = () => {
    switch (assertionType) {
      case 'text':
        return (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Operator
              </label>
              <select
                value={operator}
                onChange={(e) => setOperator(e.target.value as typeof operator)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="equals">Equals</option>
                <option value="contains">Contains</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Expected Text
              </label>
              <input
                type="text"
                value={expectedValue}
                onChange={(e) => setExpectedValue(e.target.value)}
                placeholder={targetElement?.text || 'Enter expected text...'}
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </>
        );
        
      case 'visibility':
        return (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Expected State
            </label>
            <select
              value={expectedValue || 'true'}
              onChange={(e) => setExpectedValue(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="true">Visible</option>
              <option value="false">Hidden</option>
            </select>
          </div>
        );
        
      case 'attribute':
        return (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Attribute Name
              </label>
              <input
                type="text"
                value={attributeName}
                onChange={(e) => setAttributeName(e.target.value)}
                placeholder="e.g., class, href, data-id"
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Operator
              </label>
              <select
                value={operator}
                onChange={(e) => setOperator(e.target.value as typeof operator)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="equals">Equals</option>
                <option value="contains">Contains</option>
                <option value="exists">Exists</option>
              </select>
            </div>
            
            {operator !== 'exists' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Expected Value
                </label>
                <input
                  type="text"
                  value={expectedValue}
                  onChange={(e) => setExpectedValue(e.target.value)}
                  placeholder="Enter expected value..."
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
            )}
          </>
        );
        
      case 'count':
        return (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Operator
              </label>
              <select
                value={operator}
                onChange={(e) => setOperator(e.target.value as typeof operator)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="equals">Equals</option>
                <option value="greaterThan">Greater Than</option>
                <option value="lessThan">Less Than</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Expected Count
              </label>
              <input
                type="number"
                value={expectedValue}
                onChange={(e) => setExpectedValue(e.target.value)}
                placeholder="Enter expected count..."
                min="0"
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </>
        );
        
      case 'url':
        return (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Operator
              </label>
              <select
                value={operator}
                onChange={(e) => setOperator(e.target.value as typeof operator)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="equals">Equals</option>
                <option value="contains">Contains</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Expected URL
              </label>
              <input
                type="text"
                value={expectedValue}
                onChange={(e) => setExpectedValue(e.target.value)}
                placeholder="Enter expected URL..."
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </>
        );
        
      case 'value':
        return (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Operator
              </label>
              <select
                value={operator}
                onChange={(e) => setOperator(e.target.value as typeof operator)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="equals">Equals</option>
                <option value="contains">Contains</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Expected Value
              </label>
              <input
                type="text"
                value={expectedValue}
                onChange={(e) => setExpectedValue(e.target.value)}
                placeholder="Enter expected value..."
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </>
        );
        
      default:
        return null;
    }
  };
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl max-w-md w-full mx-4 border-2 border-slate-200 dark:border-slate-600">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-slate-600">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-primary-600 dark:text-primary-400" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-slate-100">Add Assertion</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 dark:hover:bg-slate-700 rounded transition-colors"
          >
            <X className="w-5 h-5 text-gray-500 dark:text-slate-400" />
          </button>
        </div>
        
        {/* Body */}
        <div className="p-4 space-y-4">
          {/* Target selector display */}
          <div className="p-3 bg-gray-50 dark:bg-slate-700/50 rounded-md">
            <div className="text-xs font-medium text-gray-500 dark:text-slate-400 mb-1">Target Element</div>
            <div className="text-sm font-mono text-gray-900 dark:text-slate-200 break-all">{targetSelector}</div>
          </div>
          
          {/* Assertion type selector */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">
              Assertion Type
            </label>
            <select
              value={assertionType}
              onChange={(e) => {
                setAssertionType(e.target.value as AssertionType);
                setExpectedValue('');
                setAttributeName('');
              }}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="text">Text Content</option>
              <option value="visibility">Visibility</option>
              <option value="attribute">Attribute</option>
              <option value="count">Element Count</option>
              <option value="url">URL</option>
              <option value="value">Input Value</option>
            </select>
          </div>
          
          {/* Dynamic assertion fields */}
          {renderAssertionFields()}
        </div>
        
        {/* Footer */}
        <div className="flex items-center justify-end gap-2 p-4 border-t border-gray-200 dark:border-slate-600">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg transition-colors"
          >
            Add Assertion
          </button>
        </div>
      </div>
    </div>
  );
}
