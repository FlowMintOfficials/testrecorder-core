/**
 * Recording status indicator - shows which tab is being recorded
 */

import { useEffect, useState } from 'react';
import { Globe, AlertCircle } from 'lucide-react';
import { getTargetTab } from '../utils/getTargetTab';

export function RecordingStatus() {
  const [currentTabUrl, setCurrentTabUrl] = useState<string>('');
  const [isValidPage, setIsValidPage] = useState(true);

  useEffect(() => {
    const updateTabInfo = async () => {
      try {
        const target = await getTargetTab();
        
        if (target) {
          setCurrentTabUrl(target.url);
          setIsValidPage(true);
        } else {
          setCurrentTabUrl('');
          setIsValidPage(false);
        }
      } catch (error) {
        console.error('Failed to get tab info:', error);
        setCurrentTabUrl('');
        setIsValidPage(false);
      }
    };

    updateTabInfo();

    // Update when tab changes
    const handleTabUpdate = () => {
      updateTabInfo();
    };

    chrome.tabs.onActivated.addListener(handleTabUpdate);
    chrome.tabs.onUpdated.addListener(handleTabUpdate);

    return () => {
      chrome.tabs.onActivated.removeListener(handleTabUpdate);
      chrome.tabs.onUpdated.removeListener(handleTabUpdate);
    };
  }, []);

  const displayUrl = currentTabUrl.length > 45 
    ? currentTabUrl.substring(0, 45) + '…' 
    : currentTabUrl;

  if (!isValidPage) {
    return (
      <div className="mt-4 mb-4 p-4 rounded-xl border-2 bg-warning-50 dark:bg-warning-900/30 border-warning-300 dark:border-warning-600 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-warning-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <AlertCircle className="w-4 h-4 text-white" />
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold mb-0.5 text-warning-700 dark:text-warning-300">
              Navigate to a website first
            </div>
            <div className="text-xs font-mono truncate text-warning-600 dark:text-warning-400">
              {displayUrl || 'No valid page'}
            </div>
          </div>
        </div>
        
        <div className="mt-3 text-xs text-warning-800 dark:text-warning-200 bg-warning-100 dark:bg-warning-900/50 rounded-lg p-3">
          <strong>💡 Quick Start:</strong> Open a new tab, go to any website (like google.com), 
          then come back here and click "Start Recording"
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 mb-4 p-3 rounded-xl border-2 bg-success-50 dark:bg-success-900/30 border-success-200 dark:border-success-600 flex-shrink-0">
      <div className="flex items-center gap-3">
        <div className="w-7 h-7 bg-success-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <Globe className="w-4 h-4 text-white" />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="text-xs font-semibold text-success-700 dark:text-success-300">
            Recording on:
          </div>
          <div className="text-xs font-mono truncate text-success-600 dark:text-success-400">
            {displayUrl}
          </div>
        </div>
      </div>
    </div>
  );
}
