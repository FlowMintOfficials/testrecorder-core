/**
 * Recording controls component
 * Provides buttons to start, pause, and stop recording, and Run test (Pro)
 */

import { useState } from 'react';
import { Circle, Pause, Square, Play, Trash2, PlayCircle, Download } from 'lucide-react';
import { useRecordingStore } from '../store/recordingStore';
import type { PlaybackStepResult } from '../store/recordingStore';
import { ConfirmationModal } from './ConfirmationModal';
import { downloadPlaybackReport } from '@/utils/playbackReport';

export interface RecordingControlsProps {
  /** Reserved for future use (e.g. "Activate in Settings" callback) */
  onGoToSettings?: () => void;
}

export function RecordingControls(_props: RecordingControlsProps = {}) {
  const {
    isRecording,
    isPaused,
    currentTest,
    actions,
    isPlaying,
    playbackStepIndex,
    playbackResults,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    clearActions,
    updateTestName,
    setCurrentTest,
    startPlayback,
    clearPlaybackResults
  } = useRecordingStore();
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const handleTestNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value;
    
    // If no current test, create one
    if (!currentTest) {
      setCurrentTest({
        id: `test-${Date.now()}`,
        name: newName,
        actions: [],
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
    } else {
      updateTestName(newName);
    }
  };
  
  const handleStartRecording = async () => {
    try {
      console.log('Start recording button clicked');
      await startRecording();
      console.log('Start recording message sent');
    } catch (error) {
      console.error('Error starting recording:', error);
      alert('Failed to start recording. Please check the console for errors.');
    }
  };
  
  const handleClearActions = () => setShowClearConfirm(true);
  const onConfirmClearActions = async () => {
    await clearActions();
  };

  const handleRunTest = async () => {
    if (actions.length === 0) {
      alert('No actions to run. Record a test first.');
      return;
    }
    clearPlaybackResults();
    const result = await startPlayback();
    if (!result.success && result.error) {
      alert(`Playback failed: ${result.error}`);
    }
  };
  
  return (
    <div className="flex-shrink-0 w-full max-w-5xl mx-auto px-4 sm:px-6 pb-4">
      <div className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-2xl shadow-soft p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-4">
          {/* Test name: label + input on same row as buttons for alignment */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3 flex-1 min-w-0">
            <label htmlFor="test-name" className="flex-shrink-0 text-sm font-semibold text-slate-700 dark:text-slate-300 sm:mb-0">
              Test Name
            </label>
            <input
              id="test-name"
              type="text"
              value={currentTest?.name || ''}
              onChange={handleTestNameChange}
              placeholder="Enter test name..."
              className="w-full min-w-0 h-12 px-4 py-3 border-2 border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 dark:focus:ring-primary-900/50 transition-all text-base sm:flex-1"
            />
          </div>
          
          {/* Control buttons: Recording → Run test → Clear (Delete last) */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 flex-shrink-0">
            {!isRecording ? (
              <button
                onClick={handleStartRecording}
                title="This extension will minimize while recording."
                className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-error-600 to-error-500 hover:from-error-700 hover:to-error-600 text-white rounded-xl transition-all shadow-medium hover:shadow-large font-medium"
              >
                <Circle className="w-5 h-5 fill-current animate-pulse" />
                Start Recording
              </button>
            ) : (
              <>
                {!isPaused ? (
                  <button
                    onClick={pauseRecording}
                    className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-warning-500 to-warning-600 hover:from-warning-600 hover:to-warning-700 text-white rounded-xl transition-all shadow-medium hover:shadow-large font-medium"
                  >
                    <Pause className="w-5 h-5" />
                    Pause
                  </button>
                ) : (
                  <button
                    onClick={resumeRecording}
                    className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-success-500 to-success-600 hover:from-success-600 hover:to-success-700 text-white rounded-xl transition-all shadow-medium hover:shadow-large font-medium"
                  >
                    <Play className="w-5 h-5" />
                    Resume
                  </button>
                )}
                <button
                  onClick={stopRecording}
                  className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-800 hover:to-slate-900 text-white rounded-xl transition-all shadow-medium hover:shadow-large font-medium"
                >
                  <Square className="w-4 h-4" fill="white" />
                  Stop
                </button>
              </>
            )}

            {/* Run test on the current tab */}
            <button
              onClick={handleRunTest}
              className="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-success-500 to-success-600 hover:from-success-600 hover:to-success-700 text-white rounded-xl transition-all shadow-medium font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              title="Run test on current tab"
              disabled={isRecording || isPlaying || actions.length === 0}
            >
              <PlayCircle className="w-5 h-5" />
              Run test
            </button>

            {/* Clear all – last, separated from primary actions */}
            <button
              onClick={handleClearActions}
              className="p-3 sm:px-4 sm:py-3 bg-slate-200 dark:bg-slate-600 hover:bg-slate-300 dark:hover:bg-slate-500 text-slate-700 dark:text-slate-300 rounded-xl transition-colors flex-shrink-0"
              title="Clear all actions"
              disabled={isRecording}
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Playback progress - same row layout as Test Name so passed count and Download report align */}
        {(isPlaying || playbackResults.length > 0) && (
          <div className="pb-3 pt-1 border-t border-slate-100 dark:border-slate-600 -mx-4 sm:-mx-6 px-4 sm:px-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3 flex-1 min-w-0">
                {isPlaying ? (
                  <span className="text-slate-600 dark:text-slate-400 font-medium text-sm">Running step {playbackStepIndex + 1} of {actions.length}…</span>
                ) : (
                  <>
                    <span className="text-slate-600 dark:text-slate-400 font-medium text-sm">
                      {playbackResults.filter((r: PlaybackStepResult) => r.success).length} / {playbackResults.length} passed
                    </span>
                    <button
                      type="button"
                      onClick={() => downloadPlaybackReport(currentTest?.name ?? 'Test', actions, playbackResults)}
                      className="w-fit flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 bg-primary-50 dark:bg-primary-900/30 hover:bg-primary-100 dark:hover:bg-primary-800/50 rounded-lg transition-colors"
                      title="Download HTML report with step screenshots"
                    >
                      <Download className="w-4 h-4" />
                      Download report
                    </button>
                    {playbackResults.some((r: PlaybackStepResult) => !r.success) && (
                      <button
                        type="button"
                        onClick={clearPlaybackResults}
                        className="w-fit text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-medium text-sm"
                      >
                        Clear
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <ConfirmationModal
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        onConfirm={onConfirmClearActions}
        title="Clear all actions?"
        message="Are you sure you want to clear all recorded actions? This cannot be undone."
        confirmLabel="Clear all"
        cancelLabel="Cancel"
        variant="danger"
      />
    </div>
  );
}
