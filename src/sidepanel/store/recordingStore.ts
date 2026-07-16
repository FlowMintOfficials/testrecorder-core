/**
 * Zustand store for recording state management
 */

import { create } from 'zustand';
import type { Action, ExportBlock, RecordingState, Test } from '@/types/actions';
import type { VariableDecl, DataSource } from '@/types/variables';
import { sendToBackground, onMessage } from '@/utils/messaging';
import { getTargetTab } from '../utils/getTargetTab';

export interface PlaybackStepResult {
  actionId: string;
  success: boolean;
  error?: string;
  /** Data URL (e.g. jpeg) for HTML report */
  screenshot?: string;
}

export interface RecordingStore extends RecordingState {
  actions: Action[];
  currentTest: Test | null;
  /** Playback: currently running */
  isPlaying: boolean;
  /** Playback: last step index (0-based) */
  playbackStepIndex: number;
  /** Playback: results per action id */
  playbackResults: PlaybackStepResult[];
  /** Data-driven run: current iteration (1-based) and total */
  dataRunIteration: number;
  dataRunTotal: number;

  // Actions
  startRecording: () => Promise<void>;
  stopRecording: () => Promise<void>;
  pauseRecording: () => Promise<void>;
  resumeRecording: () => Promise<void>;
  addAction: (action: Action) => void;
  removeAction: (id: string) => Promise<void>;
  updateAction: (id: string, updates: Partial<Action>) => Promise<void>;
  clearActions: () => Promise<void>;
  loadState: () => Promise<void>;
  setCurrentTest: (test: Test | null) => void;
  updateTestName: (name: string) => void;
  /** Update declared variables for current test (data-driven / extract) */
  updateTestVariables: (variables: VariableDecl[]) => void;
  /** Update data source (CSV/JSON) for data-driven run */
  updateTestDataSource: (dataSource: DataSource | null) => void;
  /** Update export-only conditional blocks (if/for/while/switch) */
  updateExportBlocks: (blocks: ExportBlock[]) => void;
  reorderActions: (fromIndex: number, toIndex: number) => Promise<void>;
  duplicateAction: (actionId: string) => Promise<void>;
  startPlayback: () => Promise<{ success: boolean; error?: string }>;
  /** Run playback once per data row (CSV/JSON); uses currentTest.dataSource */
  runPlaybackWithData: () => Promise<{ success: boolean; error?: string }>;
  /** Pro: run from step index (0-based) in new tab */
  startPlaybackFromStep: (fromIndex: number) => Promise<{ success: boolean; error?: string }>;
  /** Pro: run only step at index (current tab) */
  runSingleStep: (stepIndex: number) => Promise<{ success: boolean; error?: string }>;
  /** Pro: run a suite (setup → tests in order → teardown) */
  startSuitePlayback: (suiteId: string, runInNewTab?: boolean) => Promise<{ success: boolean; error?: string }>;
  clearPlaybackResults: () => void;
}

export const useRecordingStore = create<RecordingStore>((set, get) => ({
  // Initial state
  isRecording: false,
  isPaused: false,
  activeTabId: undefined,
  actions: [],
  currentTest: null,
  isPlaying: false,
  playbackStepIndex: -1,
  playbackResults: [],
  dataRunIteration: 0,
  dataRunTotal: 0,

  // Start recording
  startRecording: async () => {
    try {
      // Resolve target tab using same logic as RecordingStatus (so we record on the tab the UI shows)
      const target = await getTargetTab();
      if (!target) {
        throw new Error('No valid webpage found. Please open a website (e.g. https://google.com) in a browser tab and try again.');
      }
      const existingName = get().currentTest?.name?.trim();
      console.log('Sending START_RECORDING for tab:', target.tabId, target.url, 'testName:', existingName || '(default)');
      const response = await sendToBackground({
        type: 'START_RECORDING',
        payload: { tabId: target.tabId, testName: existingName || undefined }
      });
      console.log('START_RECORDING response:', response);
      
      // Check if there was an error in the response
      if (response && typeof response === 'object' && 'error' in response) {
        throw new Error((response as { error: string }).error);
      }
      
      // State will be updated via message listener
      // Close popup so user can use the page; they control recording via the floating toolbar
      try {
        if (typeof window !== 'undefined' && window.close) {
          window.close();
        }
      } catch {
        // ignore
      }
    } catch (error) {
      console.error('Failed to start recording:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      if (errorMessage.includes('refresh')) {
        alert('Please refresh the webpage and try again.\n\n(The content script needs to be loaded on the page)');
      } else {
        alert(`Failed to start recording: ${errorMessage}`);
      }
      
      throw error;
    }
  },
  
  // Stop recording
  stopRecording: async () => {
    try {
      await sendToBackground({ type: 'STOP_RECORDING' });
      // State will be updated via message listener
    } catch (error) {
      console.error('Failed to stop recording:', error);
    }
  },
  
  // Pause recording
  pauseRecording: async () => {
    try {
      await sendToBackground({ type: 'PAUSE_RECORDING' });
      set({ isPaused: true });
    } catch (error) {
      console.error('Failed to pause recording:', error);
    }
  },
  
  // Resume recording
  resumeRecording: async () => {
    try {
      await sendToBackground({ type: 'RESUME_RECORDING' });
      set({ isPaused: false });
    } catch (error) {
      console.error('Failed to resume recording:', error);
    }
  },
  
  // Add action (e.g. assertion from UI) - update local state and sync to background so export includes it
  addAction: (action) => {
    set(state => ({
      actions: [...state.actions, action]
    }));
    sendToBackground({
      type: 'ADD_ACTION',
      payload: { action }
    }).catch((error) => {
      console.error('Failed to sync added action to background:', error);
    });
  },
  
  // Remove action
  removeAction: async (id) => {
    try {
      await sendToBackground({
        type: 'DELETE_ACTION',
        payload: { actionId: id }
      });
      set(state => ({
        actions: state.actions.filter(a => a.id !== id)
      }));
    } catch (error) {
      console.error('Failed to remove action:', error);
    }
  },
  
  // Update action
  updateAction: async (id, updates) => {
    try {
      const response = await sendToBackground<{ success?: boolean; error?: string }>({
        type: 'UPDATE_ACTION',
        payload: { actionId: id, updates }
      });
      if (response?.success === false) {
        if (response.error) alert(response.error);
        return;
      }
      set(state => ({
        actions: state.actions.map(a =>
          a.id === id ? { ...a, ...updates } as Action : a
        )
      }));
    } catch (error) {
      console.error('Failed to update action:', error);
    }
  },
  
  // Clear all actions
  clearActions: async () => {
    try {
      await sendToBackground({ type: 'CLEAR_ACTIONS' });
      set({ actions: [] });
    } catch (error) {
      console.error('Failed to clear actions:', error);
    }
  },
  
  // Load state from background
  loadState: async () => {
    try {
      const stateResponse = await sendToBackground<{ state: RecordingState }>({ 
        type: 'GET_STATE' 
      });
      const actionsResponse = await sendToBackground<{ actions: Action[]; currentTest: Test | null }>({ 
        type: 'GET_ACTIONS' 
      });
      
      set({
        ...stateResponse.state,
        actions: actionsResponse.actions || [],
        currentTest: actionsResponse.currentTest
      });
    } catch (error) {
      console.error('Failed to load state:', error);
    }
  },
  
  // Set current test
  setCurrentTest: (test) => {
    set({ currentTest: test });
  },
  
  // Update test name
  updateTestName: (name) => {
    set(state => ({
      currentTest: state.currentTest ? {
        ...state.currentTest,
        name,
        updatedAt: Date.now()
      } : null
    }));
  },

  updateTestVariables: (variables) => {
    set(state => ({
      currentTest: state.currentTest ? { ...state.currentTest, variables, updatedAt: Date.now() } : null
    }));
    sendToBackground({
      type: 'UPDATE_CURRENT_TEST_METADATA',
      payload: { variables }
    }).catch(console.error);
  },

  updateTestDataSource: (dataSource) => {
    set(state => {
      const now = Date.now();
      const value = dataSource ?? undefined;
      if (state.currentTest) {
        return { currentTest: { ...state.currentTest, dataSource: value, updatedAt: now } };
      }
      if (value == null) return { currentTest: null };
      return {
        currentTest: {
          id: `test-${now}`,
          name: 'Untitled test',
          actions: state.actions,
          createdAt: now,
          updatedAt: now,
          dataSource: value
        }
      };
    });
    sendToBackground({
      type: 'UPDATE_CURRENT_TEST_METADATA',
      payload: { dataSource }
    }).catch(console.error);
  },

  updateExportBlocks: (blocks) => {
    const now = Date.now();
    set(state => {
      if (state.currentTest) {
        return { currentTest: { ...state.currentTest, exportBlocks: blocks, updatedAt: now } };
      }
      if (blocks.length > 0) {
        return {
          currentTest: {
            id: `test-${now}`,
            name: 'Untitled test',
            actions: state.actions,
            createdAt: now,
            updatedAt: now,
            exportBlocks: blocks
          }
        };
      }
      return {};
    });
    sendToBackground({
      type: 'UPDATE_CURRENT_TEST_METADATA',
      payload: { exportBlocks: blocks }
    }).catch(console.error);
  },

  reorderActions: async (fromIndex, toIndex) => {
    try {
      const response = await sendToBackground<{ success?: boolean; error?: string }>({
        type: 'REORDER_ACTIONS',
        payload: { fromIndex, toIndex }
      });
      if (response?.success === false) {
        if (response.error) alert(response.error);
        return;
      }
      set(state => {
        const next = [...state.actions];
        const [removed] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, removed);
        return { actions: next };
      });
    } catch (error) {
      console.error('Failed to reorder actions:', error);
    }
  },

  duplicateAction: async (actionId) => {
    try {
      const response = await sendToBackground<{ success?: boolean; error?: string }>({
        type: 'DUPLICATE_ACTION',
        payload: { actionId }
      });
      if (response?.success === false) {
        if (response.error) alert(response.error);
        return;
      }
      const actionsResponse = await sendToBackground<{ actions: Action[] }>({ type: 'GET_ACTIONS' });
      if (actionsResponse?.actions) {
        set({ actions: actionsResponse.actions });
      }
    } catch (error) {
      console.error('Failed to duplicate action:', error);
    }
  },

  startPlayback: async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const target = await getTargetTab();
      if (!target) {
        return { success: false, error: 'No valid webpage. Open a website tab and try again.' };
      }
      const actionsResponse = await sendToBackground<{ actions: Action[] }>({ type: 'GET_ACTIONS' });
      const currentActions: Action[] = actionsResponse?.actions ?? [];
      if (currentActions.length === 0) {
        return { success: false, error: 'No actions to run. Record a test first.' };
      }
      set({ isPlaying: true, playbackStepIndex: -1, playbackResults: [] });
      const response: { success?: boolean; error?: string } | undefined = await sendToBackground({
        type: 'RUN_PLAYBACK',
        payload: { tabId: target.tabId, actions: currentActions, runInNewTab: true }
      });
      set({ isPlaying: false });
      return {
        success: !!response?.success,
        error: response?.error
      };
    } catch (error) {
      set({ isPlaying: false });
      const msg = error instanceof Error ? error.message : String(error);
      return { success: false, error: msg };
    }
  },

  startPlaybackFromStep: async (fromIndex: number): Promise<{ success: boolean; error?: string }> => {
    try {
      const target = await getTargetTab();
      if (!target) {
        return { success: false, error: 'No valid webpage. Open a website tab and try again.' };
      }
      const actionsResponse = await sendToBackground<{ actions: Action[] }>({ type: 'GET_ACTIONS' });
      const currentActions: Action[] = actionsResponse?.actions ?? [];
      if (currentActions.length === 0) {
        return { success: false, error: 'No actions to run.' };
      }
      set({ isPlaying: true, playbackStepIndex: -1, playbackResults: [] });
      const response = await sendToBackground<{ success?: boolean; error?: string }>({
        type: 'RUN_PLAYBACK',
        payload: { tabId: target.tabId, actions: currentActions, runInNewTab: true, fromIndex }
      });
      set({ isPlaying: false });
      return { success: !!response?.success, error: response?.error };
    } catch (error) {
      set({ isPlaying: false });
      const msg = error instanceof Error ? error.message : String(error);
      return { success: false, error: msg };
    }
  },

  runSingleStep: async (stepIndex: number): Promise<{ success: boolean; error?: string }> => {
    try {
      const target = await getTargetTab();
      if (!target) {
        return { success: false, error: 'No valid webpage. Open a website tab and try again.' };
      }
      const actionsResponse = await sendToBackground<{ actions: Action[] }>({ type: 'GET_ACTIONS' });
      const currentActions: Action[] = actionsResponse?.actions ?? [];
      if (currentActions.length === 0) {
        return { success: false, error: 'No actions to run.' };
      }
      set({ isPlaying: true, playbackStepIndex: -1, playbackResults: [] });
      const response = await sendToBackground<{ success?: boolean; error?: string }>({
        type: 'RUN_PLAYBACK',
        payload: { tabId: target.tabId, actions: currentActions, runInNewTab: false, singleStepIndex: stepIndex }
      });
      set({ isPlaying: false });
      return { success: !!response?.success, error: response?.error };
    } catch (error) {
      set({ isPlaying: false });
      const msg = error instanceof Error ? error.message : String(error);
      return { success: false, error: msg };
    }
  },

  runPlaybackWithData: async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const state: RecordingStore = get();
      const dataSource: DataSource | null | undefined = state.currentTest?.dataSource;
      if (!dataSource?.content?.trim()) {
        return { success: false, error: 'No data source. Add CSV or JSON in the Variables & Data section and try again.' };
      }
      const target = await getTargetTab();
      if (!target) {
        return { success: false, error: 'No valid webpage. Open a website tab and try again.' };
      }
      const actionsResponse = await sendToBackground<{ actions: Action[] }>({ type: 'GET_ACTIONS' });
      const currentActions: Action[] = actionsResponse?.actions ?? [];
      if (currentActions.length === 0) {
        return { success: false, error: 'No actions to run. Record a test first.' };
      }
      set({ isPlaying: true, playbackStepIndex: -1, playbackResults: [], dataRunIteration: 0, dataRunTotal: 0 });
      const response: { success?: boolean; error?: string } | undefined = await sendToBackground<{ success?: boolean; error?: string }>({
        type: 'RUN_PLAYBACK_WITH_DATA',
        payload: { dataSource, tabId: target.tabId, runInNewTab: true }
      });
      set({ isPlaying: false });
      return { success: !!response?.success, error: response?.error };
    } catch (error) {
      set({ isPlaying: false });
      const msg = error instanceof Error ? error.message : String(error);
      return { success: false, error: msg };
    }
  },

  startSuitePlayback: async (suiteId: string, runInNewTab = true): Promise<{ success: boolean; error?: string }> => {
    try {
      const target = await getTargetTab();
      if (!target) {
        return { success: false, error: 'No valid webpage. Open a website tab and try again.' };
      }
      set({ isPlaying: true, playbackStepIndex: -1, playbackResults: [] });
      const response = await sendToBackground<{ success?: boolean; error?: string }>({
        type: 'RUN_SUITE',
        payload: { suiteId, tabId: target.tabId, runInNewTab }
      });
      set({ isPlaying: false });
      return { success: !!response?.success, error: response?.error };
    } catch (error) {
      set({ isPlaying: false });
      const msg = error instanceof Error ? error.message : String(error);
      return { success: false, error: msg };
    }
  },

  clearPlaybackResults: () => {
    set({ playbackStepIndex: -1, playbackResults: [] });
  }
}));

/**
 * Initialize store and set up message listener
 */
export function initializeStore(): void {
  // Listen for state updates from background
  onMessage((message) => {
    if (message.type === 'STATE_UPDATE') {
      const { state, actions, currentTest } = message.payload as {
        state: RecordingState;
        actions: Action[];
        currentTest: Test | null;
      };
      
      useRecordingStore.setState({
        ...state,
        actions: actions || [],
        currentTest
      });
    }
    if (message.type === 'PLAYBACK_PROGRESS') {
      const { index, actionId, success, error, screenshot } = message.payload as {
        index: number;
        total: number;
        actionId: string;
        success: boolean;
        error?: string;
        screenshot?: string;
      };
      useRecordingStore.setState((s: RecordingStore) => ({
        playbackStepIndex: index,
        playbackResults: [
          ...s.playbackResults.slice(0, index),
          { actionId, success, error, screenshot },
          ...s.playbackResults.slice(index + 1)
        ]
      }));
    }
    if (message.type === 'PLAYBACK_COMPLETE') {
      useRecordingStore.setState({ isPlaying: false });
    }
    if (message.type === 'PLAYBACK_DATA_ITERATION') {
      const { iteration, total } = message.payload as { iteration: number; total: number };
      useRecordingStore.setState({ dataRunIteration: iteration, dataRunTotal: total });
    }
    if (message.type === 'PLAYBACK_DATA_COMPLETE') {
      useRecordingStore.setState({ isPlaying: false });
    }
  });
  
  // Load initial state
  useRecordingStore.getState().loadState();
}
