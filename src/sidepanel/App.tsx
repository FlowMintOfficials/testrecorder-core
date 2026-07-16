/**
 * Main side panel application component
 */

import { useEffect, useState } from 'react';
import { RecordingControls } from './components/RecordingControls';
import { ActionList } from './components/ActionList';
import { ExportPanel } from './components/ExportPanel';
import { SuitesPanel } from './components/SuitesPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import type { TabType } from '@/types/tabs';
import { SettingsPanel } from './components/SettingsPanel';
import { RecordingStatus } from './components/RecordingStatus';
import { VariablesAndDataPanel } from './components/VariablesAndDataPanel';
import { WelcomeGuide } from './components/WelcomeGuide';
import { initializeStore, useRecordingStore } from './store/recordingStore';
import { getSettings } from './store/settingsStore';
import { applyTheme } from './utils/applyTheme';

function AppContent() {
  const [activeTab, setActiveTab] = useState<TabType>('actions');
  const { actions, isRecording, isPaused } = useRecordingStore();
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    // Initialize store and message listeners
    initializeStore();
    // Apply theme (light/dark/system)
    getSettings().then((s) => applyTheme(s.appearance.theme));
    // Check if first time user
    chrome.storage.local.get(['hasSeenWelcome'], (result) => {
      if (!result.hasSeenWelcome && actions.length === 0) {
        setShowWelcome(true);
      }
    });
  }, [actions.length]);

  const handleDismissWelcome = () => {
    setShowWelcome(false);
    chrome.storage.local.set({ hasSeenWelcome: true });
  };

  return (
    <div className="h-full min-h-0 flex bg-slate-50 dark:bg-black w-full">
      {/* Sidebar Navigation - fixed width, never shrink */}
      <Sidebar 
        activeTab={activeTab} 
        onTabChange={setActiveTab}
        actionsCount={actions.length}
        isRecording={isRecording}
        isPaused={isPaused}
      />
      
      {/* Main Content Area - scrollable so nothing is clipped */}
      <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-y-auto overflow-x-hidden">
        {activeTab === 'actions' && (
          <div className="flex flex-col min-h-0">
            {/* Page header - same style as Export / Settings */}
            <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-0 mb-4">
              <div className="bg-gradient-to-br from-primary-700 to-accent-600 dark:from-primary-800 dark:to-accent-700 rounded-2xl p-8 text-white shadow-large">
                <h2 className="text-3xl font-bold mb-2">Steps</h2>
                <p className="text-primary-100 text-lg">
                  Record and manage test steps
                </p>
              </div>
            </div>
            {/* Recording controls - Test Name input stays in its original layout */}
            <RecordingControls onGoToSettings={() => setActiveTab('settings')} />
            
            {/* Recording on + Welcome guide: same content width as Test Name (max-w-5xl mx-auto px-4 sm:px-6) */}
            <div className="w-full max-w-5xl mx-auto px-4 sm:px-6">
              <RecordingStatus />
              {showWelcome && actions.length === 0 && (
                <div className="relative flex-shrink-0">
                  <WelcomeGuide />
                  <button
                    onClick={handleDismissWelcome}
                    className="absolute top-2 right-8 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 text-sm font-medium"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
            
            {/* Action list */}
            <ActionList />
          </div>
        )}

        {activeTab === 'variables' && (
          <div className="flex flex-col min-h-0 overflow-y-auto flex-1">
            {/* Page header - same style as Export / Settings */}
            <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-0 mb-4">
              <div className="bg-gradient-to-br from-primary-700 to-accent-600 dark:from-primary-800 dark:to-accent-700 rounded-2xl p-8 text-white shadow-large">
                <h2 className="text-3xl font-bold mb-2">Data-driven tests</h2>
                <p className="text-primary-100 text-lg">
                  Declare variables, add CSV or JSON data, and run the test once per row.
                </p>
              </div>
            </div>
            <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-4">
              <VariablesAndDataPanel />
            </div>
          </div>
        )}
        
        {activeTab === 'export' && <ExportPanel />}

        {activeTab === 'suites' && <SuitesPanel />}
        
        {activeTab === 'settings' && <SettingsPanel />}
      </main>
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
