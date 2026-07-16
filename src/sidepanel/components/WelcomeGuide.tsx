/**
 * Welcome guide for first-time users – quick start and tips
 */

import { useState } from 'react';
import { MousePointer2, Keyboard, CheckCircle, Database, Lightbulb, ChevronDown, ChevronUp } from 'lucide-react';

export function WelcomeGuide() {
  const [showTips, setShowTips] = useState(false);

  return (
    <div className="p-4 sm:p-6 bg-gradient-to-br from-primary-50 via-accent-50 to-primary-50 dark:from-slate-800 dark:via-slate-800/95 dark:to-slate-800 rounded-2xl border-2 border-primary-200 dark:border-slate-600 mb-4 overflow-visible">
      <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">Welcome to FlowMint Recorder</h3>
      
      <div className="space-y-3 text-sm leading-relaxed">
        <div className="flex items-start gap-3">
          <div className="w-6 h-6 bg-primary-500 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
            <span className="text-white text-xs font-bold">1</span>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100">Navigate to any website</p>
            <p className="text-slate-600 dark:text-slate-400">Go to the page you want to test (e.g. google.com)</p>
          </div>
        </div>
        
        <div className="flex items-start gap-3">
          <div className="w-6 h-6 bg-primary-500 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
            <span className="text-white text-xs font-bold">2</span>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100">Click &quot;Start Recording&quot;</p>
            <p className="text-slate-600 dark:text-slate-400">The recorder will capture clicks, typing, and navigation</p>
          </div>
        </div>
        
        <div className="flex items-start gap-3">
          <div className="w-6 h-6 bg-primary-500 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
            <span className="text-white text-xs font-bold">3</span>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100">Interact with the page</p>
            <p className="text-slate-600 dark:text-slate-400">Click, type, select – use the floating toolbar to add assertions or wait</p>
          </div>
        </div>
        
        <div className="flex items-start gap-3">
          <div className="w-6 h-6 bg-primary-500 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
            <span className="text-white text-xs font-bold">4</span>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100">Export to code</p>
            <p className="text-slate-600 dark:text-slate-400">Go to Export tab → pick language (JS, Python, Java, C#, Ruby) → copy or download</p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="w-6 h-6 bg-primary-500 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
            <span className="text-white text-xs font-bold">5</span>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100">Data-driven &amp; Suites</p>
            <p className="text-slate-600 dark:text-slate-400">Data-driven tab: run the same test with CSV/JSON rows. Suites tab: save and run tests later.</p>
          </div>
        </div>
      </div>
      
      <button
        type="button"
        onClick={() => setShowTips(!showTips)}
        className="mt-4 flex items-center gap-2 text-sm font-medium text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300"
      >
        <Lightbulb className="w-4 h-4" />
        {showTips ? 'Hide tips' : 'More tips'}
        {showTips ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>
      {showTips && (
        <div className="mt-3 p-3 bg-white/60 dark:bg-slate-700/50 rounded-xl border border-primary-100 dark:border-slate-600 text-sm text-slate-700 dark:text-slate-300 space-y-2">
          <p>• Use <strong>Extract value to variable</strong> (Steps) to store text or attributes for data-driven runs.</p>
          <p>• In Export, use <strong>Conditional logic</strong> to wrap steps in if/for/while/switch in generated code.</p>
          <p>• Prefer <code className="px-1 bg-slate-200 dark:bg-slate-600 rounded">data-testid</code> on elements for stable selectors.</p>
          <p>• Need help? Open <strong>Settings</strong> or check the Export tab for options.</p>
        </div>
      )}
      
      <div className="mt-4 pt-4 border-t border-primary-200 dark:border-slate-600">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div className="p-2 bg-white/50 dark:bg-slate-700/50 rounded-lg" title="Clicks and interactions">
            <MousePointer2 className="w-4 h-4 text-primary-600 dark:text-primary-400 mx-auto mb-1" />
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">Clicks</div>
          </div>
          <div className="p-2 bg-white/50 dark:bg-slate-700/50 rounded-lg" title="Typing in fields">
            <Keyboard className="w-4 h-4 text-success-600 dark:text-success-400 mx-auto mb-1" />
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">Typing</div>
          </div>
          <div className="p-2 bg-white/50 dark:bg-slate-700/50 rounded-lg" title="Data-driven tests">
            <Database className="w-4 h-4 text-accent-600 dark:text-accent-400 mx-auto mb-1" />
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">Data-driven</div>
          </div>
          <div className="p-2 bg-white/50 dark:bg-slate-700/50 rounded-lg" title="Assertions and export">
            <CheckCircle className="w-4 h-4 text-warning-600 dark:text-warning-400 mx-auto mb-1" />
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">Assertions</div>
          </div>
        </div>
      </div>
    </div>
  );
}
