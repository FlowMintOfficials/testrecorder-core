/**
 * Reusable confirmation modal for delete and other destructive actions.
 * Replaces browser confirm() with a styled in-app popup.
 */

import { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';

export interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called when user confirms; modal closes after */
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string | React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** 'danger' = red confirm button (delete/clear); 'default' = primary */
  variant?: 'danger' | 'default';
}

export function ConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger'
}: ConfirmationModalProps) {
  const [isConfirming, setIsConfirming] = useState(false);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    setIsConfirming(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setIsConfirming(false);
    }
  };

  const confirmButtonClass =
    variant === 'danger'
      ? 'bg-error-600 hover:bg-error-700 text-white'
      : 'bg-primary-500 hover:bg-primary-600 text-white';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-md w-full overflow-hidden border-2 border-slate-200 dark:border-slate-600">
        <div className="p-6">
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-error-100 dark:bg-error-900/50 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-error-600 dark:text-error-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h2>
                <button
                  onClick={onClose}
                  disabled={isConfirming}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="mt-2 text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                {typeof message === 'string' ? <p>{message}</p> : message}
              </div>
            </div>
          </div>
          <div className="mt-6 flex gap-3 justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isConfirming}
              className="px-4 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isConfirming}
              className={`px-4 py-2.5 rounded-xl font-medium transition-colors disabled:opacity-60 ${confirmButtonClass}`}
            >
              {isConfirming ? '…' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
