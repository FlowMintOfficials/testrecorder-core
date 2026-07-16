/**
 * Message passing utilities for communication between extension components
 * Uses Chrome Extension messaging API with type safety
 */

import type { Action, RecordingState, Test } from '@/types/actions';

export type MessageType =
  | 'START_RECORDING'
  | 'STOP_RECORDING'
  | 'PAUSE_RECORDING'
  | 'RESUME_RECORDING'
  | 'ACTION_RECORDED'
  | 'ADD_ACTION'
  | 'GET_STATE'
  | 'STATE_UPDATE'
  | 'GET_ACTIONS'
  | 'CLEAR_ACTIONS'
  | 'DELETE_ACTION'
  | 'UPDATE_ACTION'
  | 'RUN_PLAYBACK'
  | 'RUN_PLAYBACK_WITH_DATA'
  | 'EXECUTE_ACTION'
  | 'PLAYBACK_STEP_RESULT'
  | 'PLAYBACK_PROGRESS'
  | 'PLAYBACK_COMPLETE'
  | 'PLAYBACK_DATA_ITERATION'
  | 'PLAYBACK_DATA_COMPLETE'
  | 'GET_SAVED_TESTS'
  | 'LOAD_TEST'
  | 'DELETE_SAVED_TEST'
  | 'RENAME_SAVED_TEST'
  | 'REORDER_ACTIONS'
  | 'DUPLICATE_ACTION'
  | 'UPDATE_CURRENT_TEST_METADATA'
  | 'IMPORT_TEST'
  | 'GET_SAVED_SUITES'
  | 'SAVE_SUITE'
  | 'DELETE_SUITE'
  | 'UPDATE_SUITE'
  | 'RUN_SUITE';

export interface Message<T = unknown> {
  type: MessageType;
  payload?: T;
}

export interface ActionRecordedPayload {
  action: Action;
  tabId: number;
}

export interface StateUpdatePayload {
  state: RecordingState;
}

export interface DeleteActionPayload {
  actionId: string;
}

export interface UpdateActionPayload {
  actionId: string;
  updates: Partial<Action>;
}

export interface RunPlaybackPayload {
  tabId?: number;
  actions?: Action[];
  runInNewTab?: boolean;
  fromIndex?: number;
  singleStepIndex?: number;
  /** Initial variable values for interpolation (e.g. from data-driven row) */
  variableValues?: Record<string, string | number | boolean>;
}

export interface RunPlaybackWithDataPayload {
  dataSource: import('@/types/variables').DataSource;
  tabId?: number;
  runInNewTab?: boolean;
}

export interface ExecuteActionPayload {
  action: Action;
}

export interface PlaybackStepResultPayload {
  actionId: string;
  success: boolean;
  error?: string;
  screenshot?: string;
}

export interface PlaybackProgressPayload {
  index: number;
  total: number;
  actionId: string;
  success: boolean;
  error?: string;
  screenshot?: string;
}

export interface ReorderActionsPayload {
  fromIndex: number;
  toIndex: number;
}

export interface DuplicateActionPayload {
  actionId: string;
}

export interface ImportTestPayload {
  test: Test;
}

export interface SaveSuitePayload {
  suite: import('@/types/suite').Suite;
}

export interface DeleteSuitePayload {
  suiteId: string;
}

export interface UpdateSuitePayload {
  suiteId: string;
  updates: Partial<Pick<import('@/types/suite').Suite, 'name' | 'description' | 'testIds' | 'setupTestId' | 'teardownTestId'>>;
}

export interface RunSuitePayload {
  suiteId: string;
  tabId?: number;
  runInNewTab?: boolean;
}

/**
 * Send a message to the background service worker
 */
export async function sendToBackground<T = unknown>(
  message: Message
): Promise<T> {
  try {
    return await chrome.runtime.sendMessage(message);
  } catch (error) {
    console.error('Error sending message to background:', error);
    throw error;
  }
}

/**
 * Send a message to a specific tab's content script.
 * By default does not throw when the content script is missing (e.g. tab refreshed).
 * Set throwIfNoReceiver: true when the caller needs to inject and retry (e.g. START_RECORDING).
 */
export async function sendToTab<T = unknown>(
  tabId: number,
  message: Message,
  options?: { throwIfNoReceiver?: boolean; frameId?: number }
): Promise<T | undefined> {
  try {
    return await chrome.tabs.sendMessage(
      tabId,
      message,
      typeof options?.frameId === 'number' ? { frameId: options.frameId } : {}
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const isNoReceiver =
      msg.includes('Receiving end does not exist') ||
      msg.includes('Could not establish connection') ||
      msg.includes('Extension context invalidated');
    if (isNoReceiver) {
      console.debug(`FlowMint: Tab ${tabId} has no content script (page may have been refreshed).`);
      if (options?.throwIfNoReceiver) {
        throw error;
      }
      return undefined;
    }
    console.error(`Error sending message to tab ${tabId}:`, error);
    throw error;
  }
}

/**
 * Send a message to all tabs
 */
export async function broadcastToAllTabs(message: Message): Promise<void> {
  try {
    const tabs = await chrome.tabs.query({});
    await Promise.all(
      tabs.map(tab => {
        if (tab.id) {
          return sendToTab(tab.id, message).catch(() => {
            // Ignore errors for tabs that don't have content script
          });
        }
      })
    );
  } catch (error) {
    console.error('Error broadcasting to tabs:', error);
  }
}

/**
 * Set up a message listener with type safety
 */
export function onMessage<T = unknown>(
  callback: (
    message: Message,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: T) => void
  ) => void | boolean | Promise<void>
) {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const result = callback(message, sender, sendResponse);
    // If callback returns a promise, keep the message channel open
    if (result instanceof Promise) {
      result.then(() => {}).catch(console.error);
      return true;
    }
    return result;
  });
}
