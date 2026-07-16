/**
 * Background service worker for FlowMint Recorder
 * Coordinates recording state and manages communication between content scripts and side panel
 */

import type { Action, RecordingState, Test } from '@/types/actions';
import type { Suite } from '@/types/suite';
import type { VariableValues } from '@/types/variables';
import { parseDataSource } from '@/types/variables';
import { interpolateAction } from '@/utils/actionInterpolation';
import { onMessage, sendToTab } from '@/utils/messaging';

let recordingState: RecordingState = {
  isRecording: false,
  isPaused: false,
  activeTabId: undefined
};

let currentTest: Test | null = null;
let actions: Action[] = [];

/**
 * Open-source build: every feature is free, so Pro status is always true.
 * Kept as an async function so existing call sites (await getIsPremium()) are unchanged.
 */
async function getIsPremium(): Promise<boolean> {
  return true;
}

/**
 * Initialize service worker
 */
function init(): void {
  console.log('FlowMint Recorder: Service worker initialized');
  
  // Load saved state from storage
  loadState();
  
  // Set up message listeners
  setupMessageListeners();
  
  // Handle extension icon click to open popup window
  chrome.action.onClicked.addListener(async (tab) => {
    console.log('Extension icon clicked for tab:', tab.id);
    
    // Store the target tab ID that we want to record
    if (tab.id && isValidRecordingUrl(tab.url)) {
      await chrome.storage.local.set({ targetTabId: tab.id });
      console.log('Stored target tab ID:', tab.id);
    }
    
    // Check if popup window already exists
    const windows = await chrome.windows.getAll({ windowTypes: ['popup'] });
    const existingPopup = windows.find(w => w.type === 'popup');
    
    if (existingPopup && existingPopup.id) {
      // Focus existing popup
      await chrome.windows.update(existingPopup.id, { focused: true });
      console.log('Focused existing popup window');
    } else {
      // Create new popup window, then maximize it
      const win = await chrome.windows.create({
        url: chrome.runtime.getURL('src/sidepanel/index.html'),
        type: 'popup',
        width: 620,
        height: 760,
        left: 60,
        top: 40,
        focused: true
      });
      if (win?.id) {
        try {
          await chrome.windows.update(win.id, { state: 'maximized' });
        } catch {
          // Ignore if maximized not supported (e.g. some popup types)
        }
      }
      console.log('Created new popup window');
    }
  });
  
  // Monitor tab updates
  chrome.tabs.onUpdated.addListener(handleTabUpdate);
  chrome.tabs.onActivated.addListener(handleTabActivated);
}

/**
 * Open (or focus) the extension popup window (e.g. after stopping from floating toolbar)
 */
async function openExtensionWindow(): Promise<void> {
  const windows = await chrome.windows.getAll({ windowTypes: ['popup'] });
  const existing = windows.find(w => w.type === 'popup');
  if (existing?.id) {
    await chrome.windows.update(existing.id, { focused: true });
    return;
  }
  const win = await chrome.windows.create({
    url: chrome.runtime.getURL('src/sidepanel/index.html'),
    type: 'popup',
    width: 620,
    height: 760,
    left: 60,
    top: 40,
    focused: true
  });
  if (win?.id) {
    try {
      await chrome.windows.update(win.id, { state: 'maximized' });
    } catch {
      // Ignore if maximized not supported
    }
  }
}

/**
 * Setup message listeners
 */
function setupMessageListeners(): void {
  onMessage((message, sender, sendResponse) => {
    console.debug('Service worker received message:', message.type);
    
    switch (message.type) {
      case 'START_RECORDING': {
        const payload = message.payload && typeof message.payload === 'object' ? (message.payload as { tabId?: number; testName?: string }) : undefined;
        const tabId = payload?.tabId ?? sender.tab?.id;
        const testName = payload?.testName?.trim();
        handleStartRecording(tabId, testName)
          .then(() => {
            sendResponse({ success: true });
          })
          .catch((error) => {
            sendResponse({ 
              success: false, 
              error: error instanceof Error ? error.message : 'Failed to start recording' 
            });
          });
        return true; // Keep channel open for async response
      }
        
      case 'STOP_RECORDING': {
        const fromContentScript = !!sender.tab;
        handleStopRecording().then(() => {
          if (fromContentScript) {
            openExtensionWindow();
          }
        });
        sendResponse({ success: true });
        break;
      }
        
      case 'PAUSE_RECORDING':
        handlePauseRecording();
        sendResponse({ success: true });
        break;
        
      case 'RESUME_RECORDING':
        handleResumeRecording();
        sendResponse({ success: true });
        break;
        
      case 'ACTION_RECORDED':
        if (message.payload && typeof message.payload === 'object' && 'action' in message.payload) {
          const payload = message.payload as { action: Action };
          // Stamp the frame the action came from so playback can target it
          // (top frame is 0). Only sub-frames need explicit targeting.
          if (typeof sender.frameId === 'number' && sender.frameId > 0) {
            payload.action.frameId = sender.frameId;
          }
          handleActionRecorded(payload);
        }
        sendResponse({ success: true });
        break;
        
      case 'ADD_ACTION':
        if (message.payload && typeof message.payload === 'object' && 'action' in message.payload) {
          const { action: addAction } = message.payload as { action: Action };
          const isProOnlyAction = addAction.type === 'wait' || addAction.type === 'assert';
          if (isProOnlyAction) {
            (async () => {
              if (!(await getIsPremium())) {
                sendResponse({ success: false, error: 'Insert Wait / Assert is a Pro feature.' });
                return;
              }
              await handleAddAction(addAction);
              sendResponse({ success: true });
            })();
            return true;
          }
          handleAddAction(addAction).then(() => sendResponse({ success: true }));
          return true;
        }
        sendResponse({ success: true });
        break;
        
      case 'GET_STATE':
        sendResponse({ state: recordingState });
        break;
        
      case 'GET_ACTIONS':
        sendResponse({ actions, currentTest });
        break;
        
      case 'CLEAR_ACTIONS':
        handleClearActions();
        sendResponse({ success: true });
        break;
        
      case 'DELETE_ACTION': {
        const delActionPayload = message.payload && typeof message.payload === 'object' && 'actionId' in message.payload
          ? (message.payload as { actionId: string })
          : undefined;
        const actionId = typeof delActionPayload?.actionId === 'string' ? delActionPayload.actionId.trim() : '';
        if (actionId) {
          handleDeleteAction(actionId);
        }
        sendResponse({ success: true });
        break;
      }
        
      case 'UPDATE_ACTION': {
        if (message.payload && typeof message.payload === 'object' && 'actionId' in message.payload && 'updates' in message.payload) {
          const { actionId: updateActionId, updates } = message.payload as { actionId: string; updates: Partial<Action> };
          const actionId = typeof updateActionId === 'string' ? updateActionId.trim() : '';
          if (!actionId) {
            sendResponse({ success: false, error: 'Missing or invalid actionId' });
            return true;
          }
          const isEditSelector = updates && ('selector' in updates || 'xpath' in updates || 'idSelector' in updates);
          if (isEditSelector) {
            (async () => {
              if (!(await getIsPremium())) {
                sendResponse({ success: false, error: 'Edit selector is a Pro feature. Unlock Pro in Settings.' });
                return;
              }
              await handleUpdateAction(actionId, updates);
              sendResponse({ success: true });
            })();
            return true;
          }
          handleUpdateAction(actionId, updates).then(() => sendResponse({ success: true }));
          return true;
        }
        sendResponse({ success: true });
        break;
      }

      case 'RUN_PLAYBACK': {
        const payload = message.payload as {
          tabId?: number;
          actions?: Action[];
          runInNewTab?: boolean;
          fromIndex?: number;
          singleStepIndex?: number;
          variableValues?: VariableValues;
        } | undefined;
        handleRunPlayback(
          payload?.tabId,
          payload?.actions,
          payload?.runInNewTab,
          payload?.fromIndex,
          payload?.singleStepIndex,
          payload?.variableValues
        )
          .then((result) => sendResponse(result))
          .catch((err) => sendResponse({ success: false, error: err instanceof Error ? err.message : String(err) }));
        return true;
      }

      case 'RUN_PLAYBACK_WITH_DATA': {
        const payload = message.payload as { dataSource: import('@/types/variables').DataSource; tabId?: number; runInNewTab?: boolean } | undefined;
        if (!payload?.dataSource?.content?.trim()) {
          sendResponse({ success: false, error: 'No data source content. Add CSV or JSON data to run with data.' });
          return false;
        }
        (async () => {
          try {
            if (!(await getIsPremium())) {
              sendResponse({ success: false, error: 'Run with data is a Pro feature. Unlock Pro in Settings to use data-driven tests.' });
              return;
            }
            const rows = parseDataSource(payload.dataSource);
            if (rows.length === 0) {
              sendResponse({ success: false, error: 'Data source has no rows. Check CSV header or JSON array.' });
              return;
            }
            let failedIteration: number | null = null;
            let lastError: string | undefined;
            for (let i = 0; i < rows.length; i++) {
              try {
                chrome.runtime.sendMessage({
                  type: 'PLAYBACK_DATA_ITERATION',
                  payload: { iteration: i + 1, total: rows.length, variableValues: rows[i] }
                }).catch(() => {});
                const result = await handleRunPlayback(
                  payload.tabId,
                  undefined,
                  payload.runInNewTab,
                  undefined,
                  undefined,
                  rows[i] as VariableValues
                );
                if (!result.success) {
                  failedIteration = i + 1;
                  lastError = result.error;
                  break;
                }
              } catch (err) {
                failedIteration = i + 1;
                lastError = err instanceof Error ? err.message : String(err);
                break;
              }
            }
            try {
              chrome.runtime.sendMessage({
                type: 'PLAYBACK_DATA_COMPLETE',
                payload: {
                  success: failedIteration == null,
                  totalIterations: rows.length,
                  failedIteration: failedIteration ?? undefined,
                  error: lastError
                }
              }).catch(() => {});
            } catch {
              // no listener
            }
            if (failedIteration != null) {
              sendResponse({ success: false, error: `Iteration ${failedIteration} failed: ${lastError ?? 'Unknown error'}` });
            } else {
              sendResponse({ success: true });
            }
          } catch (err) {
            sendResponse({ success: false, error: err instanceof Error ? err.message : String(err) });
          }
        })();
        return true;
      }

      case 'GET_SAVED_TESTS':
        (async () => {
          if (!(await getIsPremium())) {
            sendResponse({ tests: [] });
            return;
          }
          const tests = await handleGetSavedTests();
          sendResponse({ tests });
        })();
        return true;

      case 'LOAD_TEST': {
        const loadPayload = message.payload && typeof message.payload === 'object' && 'testId' in message.payload
          ? (message.payload as { testId: string })
          : undefined;
        const testId = typeof loadPayload?.testId === 'string' ? loadPayload.testId.trim() : '';
        if (!testId) {
          sendResponse({ success: false, error: 'Missing or invalid testId' });
          return true;
        }
        (async () => {
          if (!(await getIsPremium())) {
            sendResponse({ success: false, error: 'Test Suites is a Pro feature. Unlock Pro in Settings.' });
            return;
          }
          try {
            await handleLoadTest(testId);
            sendResponse({ success: true });
          } catch (err) {
            sendResponse({ success: false, error: err instanceof Error ? err.message : 'Load failed' });
          }
        })();
        return true;
      }

      case 'IMPORT_TEST': {
        const importPayload = message.payload && typeof message.payload === 'object' && 'test' in message.payload
          ? (message.payload as { test: unknown })
          : undefined;
        const test = importPayload?.test;
        if (!isValidTestShape(test)) {
          sendResponse({ success: false, error: 'Invalid test: need id, name, actions, createdAt, updatedAt' });
          return true;
        }
        (async () => {
          if (!(await getIsPremium())) {
            sendResponse({ success: false, error: 'Import test from file is a Pro feature. Unlock Pro in Settings.' });
            return;
          }
          try {
            await handleImportTest(test);
            sendResponse({ success: true });
          } catch (err) {
            sendResponse({ success: false, error: err instanceof Error ? err.message : 'Import failed' });
          }
        })();
        return true;
      }

      case 'GET_SAVED_SUITES': {
        (async () => {
          if (!(await getIsPremium())) {
            sendResponse({ suites: [] });
            return;
          }
          const suites = await handleGetSavedSuites();
          sendResponse({ suites });
        })();
        return true;
      }

      case 'SAVE_SUITE': {
        const payload = message.payload as { suite?: Suite } | undefined;
        const suite = payload?.suite;
        if (!suite || typeof suite.id !== 'string' || typeof suite.name !== 'string' || !Array.isArray(suite.testIds)) {
          sendResponse({ success: false, error: 'Invalid suite: need id, name, testIds' });
          return true;
        }
        (async () => {
          if (!(await getIsPremium())) {
            sendResponse({ success: false, error: 'Suites is a Pro feature. Unlock Pro in Settings.' });
            return;
          }
          try {
            await handleSaveSuite(suite as Suite);
            sendResponse({ success: true });
          } catch (err) {
            sendResponse({ success: false, error: err instanceof Error ? err.message : 'Save suite failed' });
          }
        })();
        return true;
      }

      case 'DELETE_SUITE': {
        const payload = message.payload as { suiteId?: string } | undefined;
        const suiteId = payload?.suiteId;
        if (!suiteId) {
          sendResponse({ success: false, error: 'Missing suiteId' });
          return true;
        }
        (async () => {
          if (!(await getIsPremium())) {
            sendResponse({ success: false, error: 'Suites is a Pro feature.' });
            return;
          }
          try {
            await handleDeleteSuite(suiteId);
            sendResponse({ success: true });
          } catch (err) {
            sendResponse({ success: false, error: err instanceof Error ? err.message : 'Delete failed' });
          }
        })();
        return true;
      }

      case 'UPDATE_SUITE': {
        const payload = message.payload as { suiteId?: string; updates?: Record<string, unknown> } | undefined;
        const suiteId = payload?.suiteId;
        const updates = payload?.updates;
        if (!suiteId || !updates || typeof updates !== 'object') {
          sendResponse({ success: false, error: 'Missing suiteId or updates' });
          return true;
        }
        (async () => {
          if (!(await getIsPremium())) {
            sendResponse({ success: false, error: 'Suites is a Pro feature.' });
            return;
          }
          try {
            await handleUpdateSuite(suiteId, updates as Partial<Pick<Suite, 'name' | 'description' | 'testIds' | 'setupTestId' | 'teardownTestId'>>);
            sendResponse({ success: true });
          } catch (err) {
            sendResponse({ success: false, error: err instanceof Error ? err.message : 'Update failed' });
          }
        })();
        return true;
      }

      case 'RUN_SUITE': {
        const payload = message.payload as { suiteId?: string; tabId?: number; runInNewTab?: boolean } | undefined;
        const suiteId = payload?.suiteId;
        if (!suiteId) {
          sendResponse({ success: false, error: 'Missing suiteId' });
          return true;
        }
        handleRunSuite(suiteId, payload?.tabId, payload?.runInNewTab)
          .then((result) => sendResponse(result))
          .catch((err) => sendResponse({ success: false, error: err instanceof Error ? err.message : String(err) }));
        return true;
      }

      case 'DELETE_SAVED_TEST': {
        const delPayload = message.payload && typeof message.payload === 'object' && 'testId' in message.payload
          ? (message.payload as { testId: string })
          : undefined;
        const testId = typeof delPayload?.testId === 'string' ? delPayload.testId.trim() : '';
        if (!testId) {
          sendResponse({ success: false, error: 'Missing or invalid testId' });
          return true;
        }
        (async () => {
          if (!(await getIsPremium())) {
            sendResponse({ success: false, error: 'Test Suites is a Pro feature. Unlock Pro in Settings.' });
            return;
          }
          await handleDeleteSavedTest(testId);
          sendResponse({ success: true });
        })();
        return true;
      }

      case 'RENAME_SAVED_TEST': {
        const renamePayload = message.payload && typeof message.payload === 'object' && 'testId' in message.payload && 'name' in message.payload
          ? (message.payload as { testId: string; name: string })
          : undefined;
        const testId = typeof renamePayload?.testId === 'string' ? renamePayload.testId.trim() : '';
        const newName = (renamePayload?.name != null ? String(renamePayload.name) : '').trim();
        if (!testId || !newName) {
          sendResponse({ success: false, error: !testId ? 'Missing or invalid testId' : 'Test name cannot be empty.' });
          return true;
        }
        (async () => {
          if (!(await getIsPremium())) {
            sendResponse({ success: false, error: 'Test Suites is a Pro feature. Unlock Pro in Settings.' });
            return;
          }
          try {
            await handleRenameSavedTest(testId, newName);
            sendResponse({ success: true });
          } catch (err) {
            sendResponse({ success: false, error: err instanceof Error ? err.message : 'Rename failed' });
          }
        })();
        return true;
      }

      case 'REORDER_ACTIONS': {
        if (message.payload && typeof message.payload === 'object' && 'fromIndex' in message.payload && 'toIndex' in message.payload) {
          const { fromIndex, toIndex } = message.payload as { fromIndex: number; toIndex: number };
          const from = Number(fromIndex);
          const to = Number(toIndex);
          if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0) {
            sendResponse({ success: false, error: 'Invalid fromIndex or toIndex' });
            return true;
          }
          (async () => {
            if (!(await getIsPremium())) {
              sendResponse({ success: false, error: 'Reorder steps is a Pro feature. Unlock Pro in Settings.' });
              return;
            }
            await handleReorderActions(from, to);
            sendResponse({ success: true });
          })();
        } else {
          sendResponse({ success: false, error: 'Missing fromIndex or toIndex' });
        }
        return true;
      }

      case 'DUPLICATE_ACTION': {
        const dupPayload = message.payload && typeof message.payload === 'object' && 'actionId' in message.payload
          ? (message.payload as { actionId: string })
          : undefined;
        const actionId = typeof dupPayload?.actionId === 'string' ? dupPayload.actionId.trim() : '';
        if (!actionId) {
          sendResponse({ success: false, error: 'Missing or invalid actionId' });
          return true;
        }
        (async () => {
          if (!(await getIsPremium())) {
            sendResponse({ success: false, error: 'Duplicate step is a Pro feature. Unlock Pro in Settings.' });
            return;
          }
          await handleDuplicateAction(actionId);
          sendResponse({ success: true });
        })();
        return true;
      }

      case 'UPDATE_CURRENT_TEST_METADATA': {
        const payload = message.payload as {
          variables?: import('@/types/variables').VariableDecl[];
          dataSource?: import('@/types/variables').DataSource | null;
          exportBlocks?: import('@/types/actions').ExportBlock[];
        } | undefined;
        const hasNewData =
          (payload?.dataSource !== undefined && payload.dataSource != null) ||
          (payload?.variables !== undefined) ||
          (payload?.exportBlocks !== undefined);
        if (!currentTest && hasNewData) {
          currentTest = {
            id: generateId(),
            name: 'Untitled test',
            actions,
            createdAt: Date.now(),
            updatedAt: Date.now()
          };
        }
        if (currentTest) {
          if (payload?.variables !== undefined) currentTest.variables = payload.variables ?? undefined;
          if (payload?.dataSource !== undefined) currentTest.dataSource = payload.dataSource ?? undefined;
          if (payload?.exportBlocks !== undefined) currentTest.exportBlocks = payload.exportBlocks;
          currentTest.updatedAt = Date.now();
          saveActions().then(() => broadcastStateUpdate()).catch(console.error);
        }
        sendResponse({ success: true });
        break;
      }

      default:
        sendResponse({ success: false, error: 'Unknown message type' });
    }
    
    return true; // Keep channel open for async response
  });
}

/**
 * Start recording
 * @param tabId - Target tab (optional)
 * @param preferredTestName - If provided, use this name and append timestamp; otherwise use "Test {timestamp}"
 */
async function handleStartRecording(tabId?: number, preferredTestName?: string): Promise<void> {
  console.log('handleStartRecording called, current state:', recordingState);
  
  if (recordingState.isRecording) {
    console.log('Already recording, ignoring');
    return;
  }
  
  // Get target tab ID
  let targetTab: chrome.tabs.Tab | undefined;
  
  if (!tabId) {
    console.log('No tabId provided, checking for stored target tab');
    
    // First, try to get the stored target tab (set when popup was opened)
    const storage = await chrome.storage.local.get(['targetTabId']);
    if (storage.targetTabId) {
      try {
        targetTab = await chrome.tabs.get(storage.targetTabId);
        if (targetTab && isValidRecordingUrl(targetTab.url)) {
          tabId = targetTab.id;
          console.log('Using stored target tab:', tabId, 'URL:', targetTab.url);
        }
      } catch (error) {
        console.log('Stored target tab no longer exists');
      }
    }
    
    // If no stored tab or invalid, find active normal tab (not popup)
    if (!tabId) {
      console.log('Querying for active normal window tab');
      const allWindows = await chrome.windows.getAll({ populate: true, windowTypes: ['normal'] });
      
      // Find the most recently focused normal window
      const sortedWindows = allWindows.sort((a, b) => {
        const aFocus = a.focused ? 1000000 : (a.id || 0);
        const bFocus = b.focused ? 1000000 : (b.id || 0);
        return bFocus - aFocus;
      });
      
      for (const window of sortedWindows) {
        if (window.tabs) {
          const activeTab = window.tabs.find(tab => tab.active);
          if (activeTab && isValidRecordingUrl(activeTab.url)) {
            targetTab = activeTab;
            tabId = activeTab.id;
            console.log('Found active tab in normal window:', tabId, 'URL:', activeTab.url);
            break;
          }
        }
      }
      
      if (!tabId) {
        throw new Error('No valid webpage found. Please open a website (like https://google.com) in a browser tab and try again.');
      }
    }
  } else {
    // Get tab info to validate URL
    targetTab = await chrome.tabs.get(tabId);
    if (!isValidRecordingUrl(targetTab.url)) {
      if (targetTab.url?.startsWith('chrome-extension://')) {
        throw new Error('Cannot record on extension pages. Please navigate to a webpage (e.g., https://example.com) and try again.');
      }
      throw new Error('Cannot record on this page. Please navigate to a valid webpage (http:// or https://) and try again.');
    }
  }
  
  if (!tabId) {
    console.error('No active tab found');
    throw new Error('No valid webpage found. Please open a website first.');
  }
  
  recordingState = {
    isRecording: true,
    isPaused: false,
    activeTabId: tabId
  };
  
  // Create new test: keep user-entered name and append timestamp; otherwise default "Test {timestamp}"
  const timestamp = new Date().toLocaleString();
  const testName = preferredTestName
    ? `${preferredTestName} (${timestamp})`
    : `Test ${timestamp}`;
  currentTest = {
    id: generateId(),
    name: testName,
    actions: [],
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  
  actions = [];
  
  console.log('Created new test:', currentTest);
  
  // Save state
  await saveState();
  console.log('State saved');
  
  // Load settings (open-source build: all recording features are enabled)
  const storageResult = await chrome.storage.local.get(['extensionSettings']);
  const extensionSettings = storageResult.extensionSettings as {
    recording?: { recordHovers?: boolean; recordKeystrokes?: boolean };
    selectors?: { useXPath?: boolean; xpathType?: 'relative' | 'absolute'; locatorPreferenceOrder?: string[] };
  } | undefined;
  const recordHovers = extensionSettings?.recording?.recordHovers ?? false;
  const useXPath = extensionSettings?.selectors?.useXPath ?? false;
  const xpathType = extensionSettings?.selectors?.xpathType ?? 'relative';
  const locatorPreferenceOrder = extensionSettings?.selectors?.locatorPreferenceOrder ?? ['id', 'xpath', 'css'];
  const recordFullValueOnly = extensionSettings?.recording?.recordKeystrokes !== false;
  const startPayload = {
    type: 'START_RECORDING' as const,
    payload: {
      recordHovers,
      useXPath,
      recordFullValueOnly,
      xpathType,
      locatorPreferenceOrder,
      recordScroll: true,
      recordAssertions: true,
      insertWait: true
    }
  };

  // Inject content script if needed and notify
  try {
    // First try to send message to see if content script is loaded (throw if no receiver so we inject)
    await sendToTab(tabId, startPayload, { throwIfNoReceiver: true });
    console.log('Sent START_RECORDING to content script');
  } catch (error) {
    console.log('Content script not loaded, injecting it now...');
    
    // Inject the content script
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content/content-script.js']
      });
      
      console.log('Content script injected successfully');
      
      // Wait a bit for script to initialize
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Try sending message again (throw if still no receiver so we surface error)
      await sendToTab(tabId, startPayload, { throwIfNoReceiver: true });
      console.log('Sent START_RECORDING after injection');
    } catch (injectError) {
      console.error('Failed to inject content script:', injectError);
      
      // Reset state since we couldn't start recording
      recordingState = { isRecording: false, isPaused: false, activeTabId: undefined };
      await saveState();
      
      throw new Error('Failed to start recording. Please refresh the page and try again.');
    }
  }
  
  // Broadcast state update
  broadcastStateUpdate();
  
  console.log('Recording started on tab:', tabId);
}

/**
 * Stop recording
 */
async function handleStopRecording(): Promise<void> {
  if (!recordingState.isRecording) return;
  
  const tabId = recordingState.activeTabId;
  
  recordingState = {
    isRecording: false,
    isPaused: false,
    activeTabId: undefined
  };
  
  // Update test
  if (currentTest) {
    currentTest.actions = actions;
    currentTest.updatedAt = Date.now();
    
    // Save test to storage
    await saveTest(currentTest);
  }
  
  // Save state
  await saveState();
  
  // Notify content script if tab still exists (ignore if content script not loaded)
  if (tabId) {
    await sendToTab(tabId, { type: 'STOP_RECORDING' }).catch(() => {});
  }
  
  // Broadcast state update
  broadcastStateUpdate();
  
  console.debug('Recording stopped');
}

/**
 * Pause recording
 */
async function handlePauseRecording(): Promise<void> {
  if (!recordingState.isRecording || recordingState.isPaused) return;
  
  recordingState.isPaused = true;
  await saveState();
  
  // Notify content script (ignore if tab refreshed / no content script)
  if (recordingState.activeTabId) {
    await sendToTab(recordingState.activeTabId, { type: 'PAUSE_RECORDING' }).catch(() => {});
  }
  
  broadcastStateUpdate();
}

/**
 * Resume recording
 */
async function handleResumeRecording(): Promise<void> {
  if (!recordingState.isRecording || !recordingState.isPaused) return;
  
  recordingState.isPaused = false;
  await saveState();
  
  // Notify content script (ignore if tab refreshed / no content script)
  if (recordingState.activeTabId) {
    await sendToTab(recordingState.activeTabId, { type: 'RESUME_RECORDING' }).catch(() => {});
  }
  
  broadcastStateUpdate();
}

/**
 * Handle action added from UI (e.g. assertion added manually)
 */
async function handleAddAction(action: Action): Promise<void> {
  actions.push(action);
  if (currentTest) {
    currentTest.actions = actions;
    currentTest.updatedAt = Date.now();
  }
  await saveActions();
  broadcastStateUpdate();
}

/**
 * Handle action recorded from content script
 */
async function handleActionRecorded(payload: { action: Action }): Promise<void> {
  console.log('handleActionRecorded called', { 
    isRecording: recordingState.isRecording, 
    isPaused: recordingState.isPaused,
    action: payload.action 
  });
  
  if (!recordingState.isRecording || recordingState.isPaused) {
    console.log('Ignoring action - not recording or paused');
    return;
  }
  
  const { action } = payload;
  actions.push(action);
  
  console.log('Action added to list. Total actions:', actions.length);
  
  // Update test
  if (currentTest) {
    currentTest.actions = actions;
    currentTest.updatedAt = Date.now();
  }
  
  // Save to storage only if autoSave is on (otherwise save only when stopping)
  const settingsResult = await chrome.storage.local.get(['extensionSettings']);
  const settings = settingsResult.extensionSettings as { recording?: { autoSave?: boolean } } | undefined;
  const autoSave = settings?.recording?.autoSave !== false;
  if (autoSave) {
    await saveActions();
    console.log('Actions saved to storage');
  }
  
  // Notify side panel
  broadcastStateUpdate();
  console.log('State update broadcasted');
  
  console.log('Action recorded successfully:', action.type);
}

/**
 * Clear all actions
 */
async function handleClearActions(): Promise<void> {
  actions = [];
  
  if (currentTest) {
    currentTest.actions = [];
    currentTest.updatedAt = Date.now();
  }
  
  await saveActions();
  broadcastStateUpdate();
}

/**
 * Delete a specific action
 */
async function handleDeleteAction(actionId: string): Promise<void> {
  actions = actions.filter(a => a.id !== actionId);
  
  if (currentTest) {
    currentTest.actions = actions;
    currentTest.updatedAt = Date.now();
  }
  
  await saveActions();
  broadcastStateUpdate();
}

/**
 * Update a specific action
 */
async function handleUpdateAction(actionId: string, updates: Partial<Action>): Promise<void> {
  const actionIndex = actions.findIndex(a => a.id === actionId);
  if (actionIndex !== -1) {
    actions[actionIndex] = { ...actions[actionIndex], ...updates } as Action;
    
    if (currentTest) {
      currentTest.actions = actions;
      currentTest.updatedAt = Date.now();
    }
    
    await saveActions();
    broadcastStateUpdate();
  }
}

/**
 * Handle tab updates (navigation)
 */
function handleTabUpdate(
  tabId: number,
  changeInfo: chrome.tabs.TabChangeInfo,
  tab: chrome.tabs.Tab
): void {
  if (recordingState.isRecording && 
      recordingState.activeTabId === tabId && 
      changeInfo.status === 'complete') {
    console.debug('Tab updated:', tab.url);
  }
}

/**
 * Handle tab activation (pause on blur when user switches tab)
 */
async function handleTabActivated(activeInfo: chrome.tabs.TabActiveInfo): Promise<void> {
  if (!recordingState.isRecording || recordingState.activeTabId === activeInfo.tabId) return;
  const result = await chrome.storage.local.get(['extensionSettings']);
  const settings = result.extensionSettings as { recording?: { pauseOnBlur?: boolean } } | undefined;
  if (settings?.recording?.pauseOnBlur) {
    console.debug('Pause on blur: user switched tab, pausing recording');
    await handlePauseRecording();
  }
}

/**
 * Broadcast state update to all listeners
 */
function broadcastStateUpdate(): void {
  const message = {
    type: 'STATE_UPDATE',
    payload: { state: recordingState, actions, currentTest }
  };
  
  console.log('Broadcasting state update:', {
    actionsCount: actions.length,
    isRecording: recordingState.isRecording
  });
  
  // Send to all extension pages (side panel)
  chrome.runtime.sendMessage(message).then(() => {
    console.log('State update sent successfully');
  }).catch(() => {
    // No listeners, which is fine
    console.log('No listeners for state update (side panel may not be open)');
  });
}

/**
 * Load state from storage
 */
async function loadState(): Promise<void> {
  try {
    const result = await chrome.storage.local.get(['recordingState', 'actions', 'currentTest']);
    
    if (result.recordingState) {
      recordingState = result.recordingState;
    }
    
    if (result.actions) {
      actions = result.actions;
    }
    
    if (result.currentTest) {
      currentTest = result.currentTest;
    }
    
    console.debug('State loaded from storage');
  } catch (error) {
    console.error('Failed to load state:', error);
  }
}

/**
 * Save state to storage
 */
async function saveState(): Promise<void> {
  try {
    await chrome.storage.local.set({ recordingState });
    console.debug('State saved to storage');
  } catch (error) {
    console.error('Failed to save state:', error);
  }
}

/**
 * Save actions to storage
 */
async function saveActions(): Promise<void> {
  try {
    await chrome.storage.local.set({ actions, currentTest });
    console.debug('Actions saved to storage');
  } catch (error) {
    console.error('Failed to save actions:', error);
  }
}

const SAVED_TESTS_KEY = 'savedTests';

/**
 * Save completed test to storage (append to list)
 */
async function saveTest(test: Test): Promise<void> {
  try {
    const result = await chrome.storage.local.get([SAVED_TESTS_KEY]);
    const savedTests: Test[] = result[SAVED_TESTS_KEY] || [];
    savedTests.push(test);
    await chrome.storage.local.set({ [SAVED_TESTS_KEY]: savedTests });
    console.debug('Test saved:', test.name);
  } catch (error) {
    console.error('Failed to save test:', error);
  }
}

/**
 * Get all saved tests
 */
async function handleGetSavedTests(): Promise<Test[]> {
  const result = await chrome.storage.local.get([SAVED_TESTS_KEY]);
  return (result[SAVED_TESTS_KEY] as Test[]) || [];
}

/**
 * Load a saved test by id (set as current test + actions)
 */
async function handleLoadTest(testId: string): Promise<void> {
  const result = await chrome.storage.local.get([SAVED_TESTS_KEY]);
  const savedTests: Test[] = result[SAVED_TESTS_KEY] || [];
  const test = savedTests.find((t) => t.id === testId);
  if (!test) {
    throw new Error('Test not found');
  }
  currentTest = { ...test };
  actions = [...test.actions];
  await saveActions();
  broadcastStateUpdate();
}

/**
 * Import a test from file (Pro): set current test + actions from payload.
 */
function isValidTestShape(obj: unknown): obj is Test {
  if (!obj || typeof obj !== 'object') return false;
  const o = obj as Record<string, unknown>;
  return (
    typeof o.id === 'string' &&
    typeof o.name === 'string' &&
    Array.isArray(o.actions) &&
    typeof o.createdAt === 'number' &&
    typeof o.updatedAt === 'number'
  );
}

async function handleImportTest(test: Test): Promise<void> {
  currentTest = { ...test, updatedAt: Date.now() };
  actions = Array.isArray(test.actions) ? [...test.actions] : [];
  if (currentTest) currentTest.actions = actions;
  await saveActions();
  broadcastStateUpdate();
}

/**
 * Delete a saved test by id
 */
async function handleDeleteSavedTest(testId: string): Promise<void> {
  const result = await chrome.storage.local.get([SAVED_TESTS_KEY]);
  let savedTests: Test[] = result[SAVED_TESTS_KEY] || [];
  savedTests = savedTests.filter((t) => t.id !== testId);
  await chrome.storage.local.set({ [SAVED_TESTS_KEY]: savedTests });
}

/**
 * Rename a saved test by id
 */
async function handleRenameSavedTest(testId: string, name: string): Promise<void> {
  const result = await chrome.storage.local.get([SAVED_TESTS_KEY]);
  const savedTests: Test[] = (result[SAVED_TESTS_KEY] || []) as Test[];
  const index = savedTests.findIndex((t) => t.id === testId);
  if (index === -1) return;
  savedTests[index] = { ...savedTests[index], name, updatedAt: Date.now() };
  await chrome.storage.local.set({ [SAVED_TESTS_KEY]: savedTests });
}

const SAVED_SUITES_KEY = 'savedSuites';

async function handleGetSavedSuites(): Promise<Suite[]> {
  const result = await chrome.storage.local.get([SAVED_SUITES_KEY]);
  return (result[SAVED_SUITES_KEY] as Suite[]) || [];
}

async function handleSaveSuite(suite: Suite): Promise<void> {
  const result = await chrome.storage.local.get([SAVED_SUITES_KEY]);
  const suites: Suite[] = result[SAVED_SUITES_KEY] || [];
  const existing = suites.findIndex((s) => s.id === suite.id);
  const now = Date.now();
  const toSave: Suite = { ...suite, updatedAt: now, createdAt: existing >= 0 ? suites[existing].createdAt : now };
  if (existing >= 0) {
    suites[existing] = toSave;
  } else {
    suites.push(toSave);
  }
  await chrome.storage.local.set({ [SAVED_SUITES_KEY]: suites });
}

async function handleDeleteSuite(suiteId: string): Promise<void> {
  const result = await chrome.storage.local.get([SAVED_SUITES_KEY]);
  let suites: Suite[] = result[SAVED_SUITES_KEY] || [];
  suites = suites.filter((s) => s.id !== suiteId);
  await chrome.storage.local.set({ [SAVED_SUITES_KEY]: suites });
}

async function handleUpdateSuite(suiteId: string, updates: Partial<Pick<Suite, 'name' | 'description' | 'testIds' | 'setupTestId' | 'teardownTestId'>>): Promise<void> {
  const result = await chrome.storage.local.get([SAVED_SUITES_KEY]);
  const suites: Suite[] = (result[SAVED_SUITES_KEY] || []) as Suite[];
  const index = suites.findIndex((s) => s.id === suiteId);
  if (index === -1) return;
  suites[index] = { ...suites[index], ...updates, updatedAt: Date.now() };
  await chrome.storage.local.set({ [SAVED_SUITES_KEY]: suites });
}

async function getTestById(testId: string): Promise<Test | null> {
  const savedTests = await handleGetSavedTests();
  return savedTests.find((t) => t.id === testId) ?? null;
}

/**
 * Run a suite: setup (if set) → tests in order → teardown (if set). Reuses same tab after first run.
 */
async function handleRunSuite(
  suiteId: string,
  tabId?: number,
  runInNewTab?: boolean
): Promise<{ success: boolean; error?: string }> {
  if (!(await getIsPremium())) {
    return { success: false, error: 'Run suite is a Pro feature. Unlock Pro in Settings.' };
  }
  const suites = await handleGetSavedSuites();
  const suite = suites.find((s) => s.id === suiteId);
  if (!suite) {
    return { success: false, error: 'Suite not found.' };
  }
  const hasSetup = !!suite.setupTestId?.trim();
  const hasTests = Array.isArray(suite.testIds) && suite.testIds.length > 0;
  const hasTeardown = !!suite.teardownTestId?.trim();
  if (!hasSetup && !hasTests && !hasTeardown) {
    return { success: false, error: 'Suite has no setup, tests, or teardown. Add at least one.' };
  }
  const savedTests = await handleGetSavedTests();
  let reusedTabId: number | undefined = tabId;
  let isFirstRun = true;
  const runOne = async (testId: string): Promise<{ success: boolean; error?: string; tabId?: number }> => {
    const test = savedTests.find((t) => t.id === testId) ?? (await getTestById(testId));
    if (!test || !test.actions.length) {
      return { success: false, error: `Test "${testId}" not found or has no actions.` };
    }
    const useNewTab = isFirstRun && !!runInNewTab;
    isFirstRun = false;
    return handleRunPlayback(reusedTabId, test.actions, useNewTab);
  };
  if (suite.setupTestId?.trim()) {
    const result = await runOne(suite.setupTestId.trim());
    if (!result.success) return { success: false, error: `Setup failed: ${result.error ?? 'Unknown'}` };
    if (result.tabId != null) reusedTabId = result.tabId;
  }
  for (const testId of suite.testIds) {
    const result = await runOne(testId);
    if (!result.success) return { success: false, error: result.error };
    if (result.tabId != null) reusedTabId = result.tabId;
  }
  if (suite.teardownTestId?.trim()) {
    const result = await runOne(suite.teardownTestId.trim());
    if (!result.success) return { success: false, error: `Teardown failed: ${result.error ?? 'Unknown'}` };
  }
  return { success: true };
}

/**
 * Reorder actions (move from fromIndex to toIndex)
 */
async function handleReorderActions(fromIndex: number, toIndex: number): Promise<void> {
  if (fromIndex < 0 || fromIndex >= actions.length || toIndex < 0 || toIndex >= actions.length) return;
  const [removed] = actions.splice(fromIndex, 1);
  actions.splice(toIndex, 0, removed);
  if (currentTest) {
    currentTest.actions = actions;
    currentTest.updatedAt = Date.now();
  }
  await saveActions();
  broadcastStateUpdate();
}

/**
 * Duplicate an action (clone with new id, insert after original)
 */
async function handleDuplicateAction(actionId: string): Promise<void> {
  const idx = actions.findIndex((a) => a.id === actionId);
  if (idx === -1) return;
  const original = actions[idx];
  const clone: Action = {
    ...JSON.parse(JSON.stringify(original)),
    id: generateId(),
    timestamp: Date.now()
  };
  actions.splice(idx + 1, 0, clone);
  if (currentTest) {
    currentTest.actions = actions;
    currentTest.updatedAt = Date.now();
  }
  await saveActions();
  broadcastStateUpdate();
}

/**
 * Run playback: execute actions in sequence on the target tab.
 * If runInNewTab, opens a new tab with the start URL, focuses it, and runs there so the user can watch.
 * variableValues: optional initial variable context; extract steps will merge extractedValue into it for subsequent steps.
 */
async function handleRunPlayback(
  tabId?: number,
  actionsToRun?: Action[],
  runInNewTab?: boolean,
  fromIndex?: number,
  singleStepIndex?: number,
  initialVariableValues?: VariableValues
): Promise<{ success: boolean; error?: string; tabId?: number }> {
  const list = actionsToRun ?? actions;
  let variableValues: VariableValues = { ...initialVariableValues };
  if (list.length === 0) {
    return { success: false, error: 'No actions to run.' };
  }

  if (!(await getIsPremium())) {
    return { success: false, error: 'Run test is a Pro feature. Unlock Pro in Settings to use playback.' };
  }

  let targetTabId = tabId;

  const runOnlyOneStep = singleStepIndex !== undefined;
  const effectiveRunInNewTab = runOnlyOneStep ? false : runInNewTab;

  let playbackStartIndex =
    singleStepIndex ?? fromIndex ?? (effectiveRunInNewTab && list[0]?.type === 'navigate' ? 1 : 0);
  const totalSteps = runOnlyOneStep ? (singleStepIndex ?? 0) + 1 : list.length;

  if (effectiveRunInNewTab) {
    // Get start URL: first action if navigate, else current test startUrl, else a tab's URL
    let startUrl: string | undefined;
    const first = list[0];
    if (fromIndex == null && first.type === 'navigate' && 'url' in first) {
      startUrl = first.url;
      playbackStartIndex = 1; // skip first action - we opened the tab with this URL already
    }
    if (fromIndex != null && fromIndex > 0) {
      const fromAction = list[fromIndex];
      if (fromAction?.type === 'navigate' && 'url' in fromAction) {
        startUrl = fromAction.url;
      }
    }
    if (!startUrl && currentTest?.startUrl) {
      startUrl = currentTest.startUrl;
    }
    if (!startUrl) {
      const tid = targetTabId ?? (await chrome.storage.local.get(['targetTabId'])).targetTabId;
      if (tid) {
        try {
          const tab = await chrome.tabs.get(tid);
          if (tab?.url && (tab.url.startsWith('http://') || tab.url.startsWith('https://'))) {
            startUrl = tab.url;
          }
        } catch {
          // ignore
        }
      }
    }
    if (!startUrl) {
      startUrl = 'about:blank';
    }
    const newTab = await chrome.tabs.create({ url: startUrl, active: true });
    targetTabId = newTab.id ?? undefined;
    if (targetTabId == null) {
      return { success: false, error: 'Could not create new tab.' };
    }
    // Wait for the new tab to finish loading (so content script can run on a ready page)
    await new Promise<void>((resolve) => {
      const listener = (id: number, info: chrome.tabs.TabChangeInfo) => {
        if (id === targetTabId && info.status === 'complete') {
          chrome.tabs.onUpdated.removeListener(listener);
          resolve();
        }
      };
      chrome.tabs.onUpdated.addListener(listener);
      // If tab already complete (e.g. about:blank), resolve after short delay
      if (targetTabId != null) {
        chrome.tabs.get(targetTabId).then((t) => {
          if (t.status === 'complete') {
            chrome.tabs.onUpdated.removeListener(listener);
            resolve();
          }
        }).catch(() => {});
      }
      setTimeout(() => {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }, 8000);
    });
    // Extra delay so content script is ready and page is stable
    await new Promise((r) => setTimeout(r, 600));
  } else {
    if (targetTabId == null) {
      const storage = await chrome.storage.local.get(['targetTabId']);
      targetTabId = storage.targetTabId;
    }
    if (targetTabId == null) {
      return { success: false, error: 'No target tab. Open the webpage and try again.' };
    }
    // Focus existing tab so user can see playback
    try {
      const tab = await chrome.tabs.get(targetTabId);
      if (tab.windowId) {
        await chrome.windows.update(tab.windowId, { focused: true });
        await chrome.tabs.update(targetTabId, { active: true });
      }
    } catch {
      // ignore
    }
  }

  if (targetTabId == null) {
    return { success: false, error: 'No target tab.' };
  }

  // Inject content script only if not already on the page (avoids "Identifier already declared" from double injection)
  const pingAction: Action = {
    id: 'flowmint-ping',
    type: 'wait',
    timestamp: 0,
    selector: '',
    description: '',
    waitType: 'time',
    duration: 0
  };
  const pingResponse = await sendToTab(targetTabId, {
    type: 'EXECUTE_ACTION',
    payload: { action: pingAction }
  });
  if (pingResponse === undefined) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: targetTabId },
        files: ['content/content-script.js']
      });
      await new Promise((r) => setTimeout(r, 400));
    } catch (injectErr) {
      console.error('FlowMint: Failed to inject content script for playback', injectErr);
      return { success: false, error: 'Could not run on this page. Try refreshing the webpage and run again.' };
    }
  }

  // Focus the tab (and window) so user can watch the test run
  try {
    const tab = await chrome.tabs.get(targetTabId);
    if (tab.windowId) {
      await chrome.windows.update(tab.windowId, { focused: true });
      await chrome.tabs.update(targetTabId, { active: true });
    }
  } catch {
    // ignore
  }

  const stepsToRun = totalSteps;
  for (let i = playbackStartIndex; i < stepsToRun; i++) {
    const rawAction = list[i];
    const action = Object.keys(variableValues).length > 0 ? interpolateAction(rawAction, variableValues) : rawAction;
    // Small delay between steps so user can see and DOM can update
    if (i > playbackStartIndex) {
      await new Promise((r) => setTimeout(r, 400));
    }
    let screenshotDataUrl: string | undefined;
    try {
      // Target the frame the step was recorded in (all_frames content script).
      const frameId = typeof action.frameId === 'number' ? action.frameId : undefined;
      const response = await sendToTab(targetTabId, {
        type: 'EXECUTE_ACTION',
        payload: { action }
      }, frameId !== undefined ? { frameId } : undefined);
      const result = response as { success?: boolean; error?: string; extractedValue?: string | number | boolean } | undefined;
      const success = result?.success ?? false;
      const error = result?.error;
      if (success && rawAction.type === 'extract' && result?.extractedValue !== undefined) {
        const varName = (rawAction as import('@/types/actions').ExtractAction).variableName;
        variableValues = { ...variableValues, [varName]: result.extractedValue };
      }
      // Capture screenshot for HTML report (after action executed)
      try {
        const tab = await chrome.tabs.get(targetTabId);
        if (tab.windowId) {
          screenshotDataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
            format: 'jpeg',
            quality: 85
          });
        }
      } catch {
        // Screenshot optional; continue without it
      }
      try {
        chrome.runtime.sendMessage({
          type: 'PLAYBACK_PROGRESS',
          payload: { index: i, total: totalSteps, actionId: action.id, success, error, screenshot: screenshotDataUrl }
        }).catch(() => {});
      } catch {
        // no listener
      }
      if (!success) {
        return { success: false, error: error ?? `Step ${i + 1} failed` };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      try {
        chrome.runtime.sendMessage({
          type: 'PLAYBACK_PROGRESS',
          payload: { index: i, total: totalSteps, actionId: action.id, success: false, error: msg, screenshot: undefined }
        }).catch(() => {});
      } catch {
        // no listener
      }
      return { success: false, error: `Step ${i + 1}: ${msg}` };
    }
  }
  try {
    chrome.runtime.sendMessage({ type: 'PLAYBACK_COMPLETE', payload: { success: true } }).catch(() => {});
  } catch {
    // no listener
  }
  return { success: true, tabId: targetTabId };
}

/**
 * Generate unique ID
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Check if URL is valid for recording
 */
function isValidRecordingUrl(url: string | undefined): boolean {
  if (!url) return false;
  
  // List of invalid URL patterns
  const invalidPatterns = [
    'chrome://',
    'chrome-extension://',
    'about:',
    'edge://',
    'brave://',
    'file://',
    'view-source:',
    'data:',
    'javascript:',
    'blob:'
  ];
  
  // Check if URL starts with any invalid pattern
  const isInvalid = invalidPatterns.some(pattern => url.startsWith(pattern));
  
  // Must be http or https
  const isValid = url.startsWith('http://') || url.startsWith('https://');
  
  return isValid && !isInvalid;
}

// Initialize service worker
init();
