/**
 * Content script for recording user actions
 * Captures DOM events and sends them to the background service worker
 */

import type {
  Action,
  ClickAction,
  TypeAction,
  NavigateAction,
  SelectAction,
  ExtractAction,
  KeyPressAction,
  CheckAction,
  UploadAction
} from '@/types/actions';
import { getAllLocators } from './selectorGenerator';
import { getElementRole, getAccessibleName } from './accessibility';
import { composedTarget, computeShadowPath, computeFramePath, queryShadowPath } from './deepLocator';
import { showFloatingToolbar, hideFloatingToolbar, updateFloatingToolbarPauseState } from './floatingToolbar';

// Inline messaging utilities to avoid module imports
async function sendToBackground(message: { type: string; payload?: unknown }): Promise<unknown> {
  try {
    return await chrome.runtime.sendMessage(message);
  } catch (error) {
    console.error('Error sending message to background:', error);
    throw error;
  }
}

function onMessage(
  callback: (message: { type: string; payload?: unknown }) => void
): void {
  chrome.runtime.onMessage.addListener((message) => {
    callback(message);
  });
}

let isRecording = false;
let isPaused = false;
let lastUrl = location.href;
let hoveredElement: HTMLElement | null = null;
let recordHovers = false;
let useXPathInActions = true;
let xpathRelative = true;
let locatorPreferenceOrder: string[] = ['id', 'xpath', 'css'];
/** When true, record one "type" action per field on blur (full value); when false, record every input/keystroke */
let recordFullValueOnly = true;
/** Pro: record scroll position */
let recordScrollEnabled = false;
/** True only in the top frame – used to avoid duplicate toolbars/navigation from sub-frames. */
const isTopFrame = (() => { try { return window.top === window.self; } catch { return false; } })();
/** CSS selector chain to this iframe from the top document (same-origin only); undefined in the top frame. */
let currentFramePath: string[] | undefined;
/** Shadow-DOM path for the element of the action currently being recorded (consumed by recordAction). */
let pendingShadowPath: string[] | undefined;

/**
 * Initialize the recorder
 */
function init(): void {
  console.log('FlowMint Recorder: Content script initialized on', location.href);
  
  // Listen for messages from background
  onMessage((message) => {
    console.log('Content script received message:', message.type);
    switch (message.type) {
      case 'START_RECORDING': {
        const payload = message.payload as {
          recordHovers?: boolean;
          useXPath?: boolean;
          recordFullValueOnly?: boolean;
          xpathType?: 'relative' | 'absolute';
          locatorPreferenceOrder?: string[];
          recordScroll?: boolean;
          recordAssertions?: boolean;
          insertWait?: boolean;
        } | undefined;
        startRecording(payload);
        break;
      }
      case 'STOP_RECORDING':
        stopRecording();
        break;
      case 'PAUSE_RECORDING':
        pauseRecording();
        break;
      case 'RESUME_RECORDING':
        resumeRecording();
        break;
    }
  });

  // Playback: execute a single action and respond (async response)
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type !== 'EXECUTE_ACTION') return false;
    const payload = message.payload as { action: Action } | undefined;
    const action = payload?.action;
    if (!action || typeof action !== 'object' || typeof action.id !== 'string' || typeof action.type !== 'string') {
      sendResponse({ success: false, error: 'Invalid action: missing id or type' });
      return false;
    }
    executeAction(action)
      .then((result) => sendResponse(result))
      .catch((err) => sendResponse({ success: false, error: err instanceof Error ? err.message : String(err) }));
    return true; // keep channel open for async sendResponse
  });

  // Check if already recording
  chrome.storage.local.get(['recordingState'], (result) => {
    if (result.recordingState?.isRecording) {
      console.log('Found existing recording state, starting recording');
      startRecording();
    }
  });

  // Monitor URL changes for single-page apps
  monitorUrlChanges();
}

/**
 * Start recording user actions
 */
function startRecording(payload?: {
  recordHovers?: boolean;
  useXPath?: boolean;
  recordFullValueOnly?: boolean;
  xpathType?: 'relative' | 'absolute';
  locatorPreferenceOrder?: string[];
  recordScroll?: boolean;
  recordAssertions?: boolean;
  insertWait?: boolean;
}): void {
  console.log('startRecording called, isRecording:', isRecording);
  if (isRecording) return;

  recordHovers = payload?.recordHovers ?? false;
  useXPathInActions = payload?.useXPath === true;
  xpathRelative = payload?.xpathType !== 'absolute';
  locatorPreferenceOrder = payload?.locatorPreferenceOrder ?? ['id', 'xpath', 'css'];
  recordFullValueOnly = payload?.recordFullValueOnly !== false;
  recordScrollEnabled = payload?.recordScroll === true;
  currentFramePath = computeFramePath();

  isRecording = true;
  isPaused = false;
  lastUrl = location.href;

  attachEventListeners();
  addVisualFeedback();

  const proOptions: { onWait: (seconds: number) => void; onAssertUrl: () => void } = {
    onWait: (seconds: number) => {
      const action = {
        id: generateId(),
        type: 'wait' as const,
        timestamp: Date.now(),
        selector: '',
        description: `Wait ${seconds} second(s)`,
        waitType: 'time' as const,
        duration: seconds * 1000
      };
      sendToBackground({ type: 'ADD_ACTION', payload: { action } });
    },
    onAssertUrl: () => {
      const action = {
        id: generateId(),
        type: 'assert' as const,
        timestamp: Date.now(),
        selector: '',
        description: `Assert URL is ${location.href}`,
        assertionType: 'url' as const,
        expected: location.href
      };
      sendToBackground({ type: 'ADD_ACTION', payload: { action } });
    }
  };

  // Only the top frame shows the toolbar and records page navigation, so
  // sub-frames (all_frames) don't create duplicate toolbars/navigate steps.
  if (isTopFrame) {
    showFloatingToolbar(
      () => {
        if (isPaused) {
          sendToBackground({ type: 'RESUME_RECORDING' });
          resumeRecording();
        } else {
          sendToBackground({ type: 'PAUSE_RECORDING' });
          pauseRecording();
        }
      },
      () => {
        sendToBackground({ type: 'STOP_RECORDING' });
        stopRecording();
      },
      () => isPaused,
      proOptions
    );

    recordNavigation(location.href);
  }

  console.log('FlowMint Recorder: Recording started, recordHovers=', recordHovers, 'useXPath=', useXPathInActions);
}

/**
 * Stop recording
 */
function stopRecording(): void {
  if (!isRecording) return;
  
  isRecording = false;
  isPaused = false;
  
  removeEventListeners();
  removeVisualFeedback();
  hideFloatingToolbar();
  
  console.debug('FlowMint Recorder: Recording stopped');
}

/**
 * Pause recording
 */
function pauseRecording(): void {
  isPaused = true;
  updateFloatingToolbarPauseState();
  console.debug('FlowMint Recorder: Recording paused');
}

/**
 * Resume recording
 */
function resumeRecording(): void {
  isPaused = false;
  updateFloatingToolbarPauseState();
  console.debug('FlowMint Recorder: Recording resumed');
}

/**
 * Attach event listeners for recording
 */
function attachEventListeners(): void {
  document.addEventListener('click', handleClick, true);
  document.addEventListener('dblclick', handleDoubleClick, true);
  document.addEventListener('contextmenu', handleRightClick, true);
  if (recordFullValueOnly) {
    document.addEventListener('blur', handleBlurForType, true);
  } else {
    document.addEventListener('input', handleInput, true);
  }
  document.addEventListener('change', handleChange, true);
  document.addEventListener('submit', handleSubmit, true);
  document.addEventListener('keydown', handleKeyDown, true);
  if (recordHovers) {
    document.addEventListener('mouseover', handleMouseOver, true);
  }
  if (recordScrollEnabled) {
    window.addEventListener('scroll', handleScroll, { passive: true });
  }
}

/**
 * Remove event listeners
 */
function removeEventListeners(): void {
  document.removeEventListener('click', handleClick, true);
  document.removeEventListener('dblclick', handleDoubleClick, true);
  document.removeEventListener('contextmenu', handleRightClick, true);
  document.removeEventListener('blur', handleBlurForType, true);
  document.removeEventListener('input', handleInput, true);
  document.removeEventListener('change', handleChange, true);
  document.removeEventListener('submit', handleSubmit, true);
  document.removeEventListener('keydown', handleKeyDown, true);
  document.removeEventListener('mouseover', handleMouseOver, true);
  window.removeEventListener('scroll', handleScroll);
}

/** Named keys worth recording (printable chars come through the "type" handler). */
const RECORDED_KEYS = new Set<string>([
  'Enter', 'Escape', 'Tab', 'Backspace', 'Delete',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Home', 'End', 'PageUp', 'PageDown'
]);

function isCheckableInput(element: Element): boolean {
  if (element.tagName.toLowerCase() !== 'input') return false;
  const type = ((element as HTMLInputElement).type || '').toLowerCase();
  return type === 'checkbox' || type === 'radio';
}

function isFileInput(element: Element): boolean {
  return element.tagName.toLowerCase() === 'input' && ((element as HTMLInputElement).type || '').toLowerCase() === 'file';
}

function isContentEditable(element: Element): boolean {
  const el = element as HTMLElement;
  return el.isContentEditable === true && el.tagName.toLowerCase() !== 'input' && el.tagName.toLowerCase() !== 'textarea';
}

/**
 * Handle click events
 */
function handleClick(event: MouseEvent): void {
  console.log('Click detected', { isRecording, isPaused });
  
  if (!isRecording || isPaused) return;
  
  const target = composedTarget(event) as HTMLElement;
  if (!target || shouldIgnoreElement(target)) {
    console.log('Click ignored - no target or extension element');
    return;
  }

  // Checkbox/radio/file inputs are recorded via the "change" handler as
  // richer check/upload actions – skip the raw click to avoid duplicates.
  if (isCheckableInput(target) || isFileInput(target)) {
    return;
  }
  
  console.log('Processing click on:', target);
  
  const locators = getLocatorsForElement(target);
  const action: ClickAction = {
    id: generateId(),
    type: 'click',
    timestamp: Date.now(),
    selector: locators.selector,
    xpath: locators.xpath,
    idSelector: locators.idSelector,
    role: locators.role,
    accessibleName: locators.accessibleName,
    description: `Click ${target.tagName.toLowerCase()}${target.textContent ? ` "${target.textContent.trim().substring(0, 30)}"` : ''}`,
    coordinates: {
      x: event.clientX,
      y: event.clientY
    },
    elementText: target.textContent?.trim(),
    tagName: target.tagName.toLowerCase()
  };
  
  console.log('Recording click action:', action);
  recordAction(action);
}

/**
 * Handle double click events
 */
function handleDoubleClick(event: MouseEvent): void {
  if (!isRecording || isPaused) return;
  
  const target = composedTarget(event) as HTMLElement;
  if (!target || shouldIgnoreElement(target)) return;
  
  // Remove the last click action if it was just recorded
  // (double click will trigger click first)
  
  const locators = getLocatorsForElement(target);
  const action: Action = {
    id: generateId(),
    type: 'doubleClick',
    timestamp: Date.now(),
    selector: locators.selector,
    xpath: locators.xpath,
    idSelector: locators.idSelector,
    description: `Double click ${target.tagName.toLowerCase()}`,
    coordinates: {
      x: event.clientX,
      y: event.clientY
    },
    elementText: target.textContent?.trim(),
    tagName: target.tagName.toLowerCase()
  };
  
  recordAction(action);
}

/**
 * Handle right click events
 */
function handleRightClick(event: MouseEvent): void {
  if (!isRecording || isPaused) return;
  
  const target = composedTarget(event) as HTMLElement;
  if (!target || shouldIgnoreElement(target)) return;
  
  const locators = getLocatorsForElement(target);
  const action: Action = {
    id: generateId(),
    type: 'rightClick',
    timestamp: Date.now(),
    selector: locators.selector,
    xpath: locators.xpath,
    idSelector: locators.idSelector,
    description: `Right click ${target.tagName.toLowerCase()}`,
    coordinates: {
      x: event.clientX,
      y: event.clientY
    },
    elementText: target.textContent?.trim(),
    tagName: target.tagName.toLowerCase()
  };
  
  recordAction(action);
}

/**
 * Handle blur on input/textarea: record one "type" action with full value (when recordFullValueOnly)
 */
function handleBlurForType(event: FocusEvent): void {
  if (!isRecording || isPaused) return;
  
  const target = composedTarget(event) as HTMLElement;
  if (!target || shouldIgnoreElement(target)) return;
  const tag = target.tagName.toLowerCase();

  // Contenteditable rich-text editors (no .value; use text content).
  if (isContentEditable(target)) {
    const value = (target.innerText ?? target.textContent ?? '').trim();
    if (value === '') return;
    const locators = getLocatorsForElement(target);
    const action: TypeAction = {
      id: generateId(),
      type: 'type',
      timestamp: Date.now(),
      selector: locators.selector,
      xpath: locators.xpath,
      idSelector: locators.idSelector,
      role: locators.role,
      accessibleName: locators.accessibleName,
      description: `Type "${value.length > 30 ? value.substring(0, 30) + '…' : value}" in rich-text field`,
      value,
      inputType: 'textarea',
      isContentEditable: true
    };
    recordAction(action);
    return;
  }

  if (tag !== 'input' && tag !== 'textarea') return;
  const inputEl = target as HTMLInputElement | HTMLTextAreaElement;
  const inputElType = (inputEl as HTMLInputElement).type;
  // Non-text inputs are handled elsewhere (checkbox/radio -> change, file -> change).
  if (['submit', 'button', 'hidden', 'checkbox', 'radio', 'file'].includes(inputElType)) return;
  
  const value = inputEl.value;
  if (value === '') return; // Skip empty; only record when user typed something
  
  const locators = getLocatorsForElement(target);
  const inputType = tag === 'textarea' ? 'textarea' : inputElType || 'text';
  const action: TypeAction = {
    id: generateId(),
    type: 'type',
    timestamp: Date.now(),
    selector: locators.selector,
    xpath: locators.xpath,
    idSelector: locators.idSelector,
    role: locators.role,
    accessibleName: locators.accessibleName,
    description: value ? `Type "${value.length > 30 ? value.substring(0, 30) + '…' : value}" in ${inputType} field` : `Focus ${inputType} field`,
    value,
    inputType: inputType as TypeAction['inputType'],
    placeholder: (inputEl as HTMLInputElement).placeholder
  };
  
  recordAction(action);
}

/**
 * Handle input events (typing) - only when recordFullValueOnly is false (record each keystroke)
 */
function handleInput(event: Event): void {
  if (!isRecording || isPaused) return;
  
  const target = composedTarget(event) as HTMLInputElement | HTMLTextAreaElement;
  if (!target || shouldIgnoreElement(target)) return;
  
  const locators = getLocatorsForElement(target);
  const inputType = target.tagName.toLowerCase() === 'textarea' ? 'textarea' :
                    (target as HTMLInputElement).type || 'text';
  const action: TypeAction = {
    id: generateId(),
    type: 'type',
    timestamp: Date.now(),
    selector: locators.selector,
    xpath: locators.xpath,
    idSelector: locators.idSelector,
    description: `Type "${target.value.substring(0, 30)}" in ${inputType} field`,
    value: target.value,
    inputType: inputType as TypeAction['inputType'],
    placeholder: target.placeholder
  };
  
  recordAction(action);
}

/**
 * Handle change events (select, checkbox, radio)
 */
function handleChange(event: Event): void {
  if (!isRecording || isPaused) return;
  
  const target = composedTarget(event) as HTMLSelectElement | HTMLInputElement;
  if (!target || shouldIgnoreElement(target)) return;

  const tag = target.tagName.toLowerCase();

  if (tag === 'select') {
    const selectElement = target as HTMLSelectElement;
    const locators = getLocatorsForElement(target);
    const selectedOption = selectElement.options[selectElement.selectedIndex];
    const action: SelectAction = {
      id: generateId(),
      type: 'select',
      timestamp: Date.now(),
      selector: locators.selector,
      xpath: locators.xpath,
      idSelector: locators.idSelector,
      role: locators.role,
      accessibleName: locators.accessibleName,
      description: `Select "${selectedOption.text}"`,
      value: selectElement.value,
      label: selectedOption.text
    };
    recordAction(action);
    return;
  }

  // Checkbox / radio -> check action with resulting state.
  if (isCheckableInput(target)) {
    const input = target as HTMLInputElement;
    const locators = getLocatorsForElement(target);
    const kind = input.type.toLowerCase() as 'checkbox' | 'radio';
    const action: CheckAction = {
      id: generateId(),
      type: 'check',
      timestamp: Date.now(),
      selector: locators.selector,
      xpath: locators.xpath,
      idSelector: locators.idSelector,
      role: locators.role,
      accessibleName: locators.accessibleName,
      description: `${input.checked ? 'Check' : 'Uncheck'} ${kind}${locators.accessibleName ? ` "${locators.accessibleName}"` : ''}`,
      checked: input.checked,
      inputType: kind,
      value: input.value || undefined
    };
    recordAction(action);
    return;
  }

  // File input -> upload action with chosen file names.
  if (isFileInput(target)) {
    const input = target as HTMLInputElement;
    const files = Array.from(input.files ?? []).map(f => f.name);
    if (files.length === 0) return;
    const locators = getLocatorsForElement(target);
    const action: UploadAction = {
      id: generateId(),
      type: 'upload',
      timestamp: Date.now(),
      selector: locators.selector,
      xpath: locators.xpath,
      idSelector: locators.idSelector,
      role: locators.role,
      accessibleName: locators.accessibleName,
      description: `Upload ${files.length} file(s): ${files.join(', ').substring(0, 40)}`,
      files
    };
    recordAction(action);
  }
}

/**
 * Handle keydown for named keys / shortcuts (Enter, Escape, Tab, arrows, chords).
 * Printable single characters are captured by the "type" handler, so they are ignored here.
 */
function handleKeyDown(event: KeyboardEvent): void {
  if (!isRecording || isPaused) return;

  const target = composedTarget(event) as HTMLElement | null;
  if (target && shouldIgnoreElement(target)) return;

  const key = event.key;
  const hasChord = event.ctrlKey || event.metaKey || event.altKey;
  const isNamedKey = RECORDED_KEYS.has(key);

  // Skip plain printable characters (handled by type-on-blur) unless a chord is held.
  if (!isNamedKey && !(hasChord && key.length === 1)) return;
  // Skip lone modifier presses.
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(key)) return;

  const modifiers: string[] = [];
  if (event.ctrlKey) modifiers.push('Control');
  if (event.metaKey) modifiers.push('Meta');
  if (event.altKey) modifiers.push('Alt');
  if (event.shiftKey && key.length === 1) modifiers.push('Shift');

  const locators = target ? getLocatorsForElement(target) : { selector: '', xpath: '', idSelector: undefined, role: undefined, accessibleName: undefined };
  const chord = [...modifiers, key].join('+');
  const action: KeyPressAction = {
    id: generateId(),
    type: 'keypress',
    timestamp: Date.now(),
    selector: locators.selector,
    xpath: locators.xpath,
    idSelector: locators.idSelector,
    role: locators.role,
    accessibleName: locators.accessibleName,
    description: `Press ${chord}`,
    key,
    modifiers: modifiers.length ? modifiers : undefined
  };
  recordAction(action);
}

/**
 * Handle form submit events
 */
function handleSubmit(event: Event): void {
  if (!isRecording || isPaused) return;
  
  const target = event.target as HTMLFormElement;
  if (!target || shouldIgnoreElement(target)) return;
  
  const locators = getLocatorsForElement(target);
  const action: Action = {
    id: generateId(),
    type: 'submit',
    timestamp: Date.now(),
    selector: locators.selector,
    xpath: locators.xpath,
    idSelector: locators.idSelector,
    description: 'Submit form',
    formAction: target.action
  };
  
  recordAction(action);
}

/**
 * Handle scroll (Pro): record scroll position, throttled
 */
let scrollThrottleId: ReturnType<typeof setTimeout> | null = null;
function handleScroll(): void {
  if (!isRecording || isPaused || !recordScrollEnabled) return;
  if (scrollThrottleId != null) return;
  scrollThrottleId = setTimeout(() => {
    scrollThrottleId = null;
    const action: Action = {
      id: generateId(),
      type: 'scroll',
      timestamp: Date.now(),
      selector: '',
      description: `Scroll to (${window.scrollX}, ${window.scrollY})`,
      scrollX: window.scrollX,
      scrollY: window.scrollY
    };
    recordAction(action);
  }, 300);
}

/**
 * Handle mouse over for visual feedback
 */
function handleMouseOver(event: MouseEvent): void {
  if (!isRecording || isPaused) return;
  
  const target = composedTarget(event) as HTMLElement;
  if (!target || shouldIgnoreElement(target)) return;
  
  // Remove highlight from previous element
  if (hoveredElement && hoveredElement !== target) {
    hoveredElement.style.outline = '';
  }
  
  // Highlight current element
  target.style.outline = '2px solid #0ea5e9';
  hoveredElement = target;
  
  // Remove highlight after a delay
  setTimeout(() => {
    if (hoveredElement === target) {
      target.style.outline = '';
      hoveredElement = null;
    }
  }, 300);
}

/**
 * Monitor URL changes for SPAs
 */
function monitorUrlChanges(): void {
  if (!isTopFrame) return; // navigation is recorded once, from the top frame
  setInterval(() => {
    if (isRecording && !isPaused && location.href !== lastUrl) {
      recordNavigation(location.href);
      lastUrl = location.href;
    }
  }, 500);
}

/**
 * Record navigation action
 */
function recordNavigation(url: string): void {
  const action: NavigateAction = {
    id: generateId(),
    type: 'navigate',
    timestamp: Date.now(),
    selector: '',
    description: `Navigate to ${url}`,
    url
  };
  
  recordAction(action);
}

/**
 * Get locators for an element: ID, XPath (relative when setting), CSS, plus
 * accessibility metadata (role + accessible name) for role-based locators.
 * Used for recording and locator preference order.
 */
function getLocatorsForElement(element: Element): {
  selector: string;
  xpath: string;
  idSelector?: string;
  role?: string;
  accessibleName?: string;
} {
  const shadowPath = computeShadowPath(element);
  // Stash the shadow path so recordAction can attach it without every action
  // builder needing to know about shadow DOM.
  pendingShadowPath = shadowPath;

  if (shadowPath) {
    // Element lives inside shadow DOM; document-scoped CSS/XPath won't resolve
    // it, so use the shadow-piercing leaf selector and skip XPath.
    return {
      selector: shadowPath[shadowPath.length - 1],
      xpath: '',
      idSelector: undefined,
      role: getElementRole(element),
      accessibleName: getAccessibleName(element)
    };
  }

  const { idSelector, xpath, css } = getAllLocators(element, xpathRelative);
  return {
    selector: css,
    xpath: useXPathInActions ? xpath : '',
    idSelector: idSelector ?? undefined,
    role: getElementRole(element),
    accessibleName: getAccessibleName(element)
  };
}

/**
 * Record an action and send to background
 */
function recordAction(action: Action): void {
  // Attach frame + shadow context centrally (consumed once per action).
  if (currentFramePath) action.framePath = currentFramePath;
  if (pendingShadowPath) action.shadowPath = pendingShadowPath;
  pendingShadowPath = undefined;

  console.log('FlowMint Recorder: Action recorded', action);
  
  sendToBackground({
    type: 'ACTION_RECORDED',
    payload: { action }
  }).then(() => {
    console.log('Action sent to background successfully');
  }).catch(error => {
    console.error('Failed to send action to background:', error);
  });
}

/**
 * Check if element should be ignored
 */
function shouldIgnoreElement(element: Element): boolean {
  // Ignore if element is part of the extension UI
  const isExtensionElement = element.closest('[data-flowmint-recorder]');
  return !!isExtensionElement;
}

/**
 * Add visual feedback (minimal; floating toolbar is the main UI)
 */
function addVisualFeedback(): void {
  // Toolbar already shows recording state; no extra indicator needed
}

/**
 * Remove visual feedback
 */
function removeVisualFeedback(): void {
  // Toolbar is removed in stopRecording via hideFloatingToolbar
}

/**
 * Generate unique ID
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Find element by locator preference: ID, XPath, CSS
 */
function findElement(action: Action): Element | null {
  // Elements inside open shadow DOM are resolved by walking shadow roots,
  // since document.querySelector / XPath cannot pierce shadow boundaries.
  if (action.shadowPath && action.shadowPath.length > 0) {
    const el = queryShadowPath(action.shadowPath);
    if (el) return el;
  }

  // Use configured locator preference order
  for (const loc of locatorPreferenceOrder) {
    if (loc === 'id' && action.idSelector) {
      try {
        const el = document.querySelector(action.idSelector);
        if (el) return el;
      } catch {
        // invalid
      }
    }
    if (loc === 'xpath' && action.xpath) {
      try {
        const result = document.evaluate(
          action.xpath,
          document,
          null,
          XPathResult.FIRST_ORDERED_NODE_TYPE,
          null
        );
        const el = result.singleNodeValue as Element | null;
        if (el) return el;
      } catch {
        // invalid
      }
    }
    if (loc === 'css' && action.selector) {
      try {
        const el = document.querySelector(action.selector);
        if (el) return el;
      } catch {
        // invalid
      }
    }
  }
  return null;
}

/** Whether an element is visible enough to interact with. */
function isElementVisible(el: Element): boolean {
  const he = el as HTMLElement;
  if (he.offsetParent !== null) return true;
  const rect = he.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

/**
 * Auto-wait: poll for the element (locator preference order) until found — and,
 * when requested, until it is visible — or the timeout elapses. This makes
 * playback resilient to async rendering instead of failing on the first miss.
 */
async function waitForElement(
  action: Action,
  opts: { timeoutMs?: number; requireVisible?: boolean } = {}
): Promise<Element | null> {
  const timeoutMs = opts.timeoutMs ?? 8000;
  const start = Date.now();
  let el = findElement(action);
  while (Date.now() - start < timeoutMs) {
    el = findElement(action);
    if (el && (!opts.requireVisible || isElementVisible(el))) return el;
    await new Promise((r) => setTimeout(r, 100));
  }
  return el;
}

function notFound(action: Action): { success: false; error: string } {
  return { success: false, error: `Element not found: ${action.selector || action.xpath || action.idSelector}` };
}

/**
 * Execute a single action (playback) - returns result for sendResponse.
 * For extract actions, returns extractedValue for the background to store in variable context.
 */
async function executeAction(
  action: Action
): Promise<{ success: boolean; error?: string; extractedValue?: string | number | boolean }> {
  try {
    switch (action.type) {
      case 'navigate': {
        const url = (action as NavigateAction).url;
        if (url) window.location.href = url;
        return { success: true };
      }
      case 'click': {
        const el = await waitForElement(action, { requireVisible: true }) as HTMLElement | null;
        if (!el) return notFound(action);
        el.scrollIntoView({ block: 'center', inline: 'center' });
        el.click();
        return { success: true };
      }
      case 'doubleClick': {
        const el = await waitForElement(action, { requireVisible: true }) as HTMLElement | null;
        if (!el) return notFound(action);
        el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window }));
        return { success: true };
      }
      case 'rightClick': {
        const el = await waitForElement(action, { requireVisible: true }) as HTMLElement | null;
        if (!el) return notFound(action);
        el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window }));
        return { success: true };
      }
      case 'type': {
        const typeAction = action as TypeAction;
        const el = await waitForElement(action, { requireVisible: true }) as HTMLElement | null;
        if (!el) return notFound(action);
        (el as HTMLElement).focus();
        if (typeAction.isContentEditable) {
          (el as HTMLElement).innerText = typeAction.value;
          el.dispatchEvent(new InputEvent('input', { bubbles: true }));
        } else {
          const field = el as HTMLInputElement | HTMLTextAreaElement;
          field.value = '';
          field.value = typeAction.value;
          field.dispatchEvent(new Event('input', { bubbles: true }));
          field.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return { success: true };
      }
      case 'keypress': {
        const kp = action as KeyPressAction;
        const hasLocator = !!(action.selector || action.xpath || action.idSelector);
        const el = hasLocator ? (await waitForElement(action)) as HTMLElement | null : null;
        const targetEl = el || (document.activeElement as HTMLElement | null) || document.body;
        targetEl.focus?.();
        const mods = kp.modifiers ?? [];
        const initDict: KeyboardEventInit = {
          key: kp.key,
          bubbles: true,
          cancelable: true,
          ctrlKey: mods.includes('Control'),
          metaKey: mods.includes('Meta'),
          altKey: mods.includes('Alt'),
          shiftKey: mods.includes('Shift')
        };
        targetEl.dispatchEvent(new KeyboardEvent('keydown', initDict));
        targetEl.dispatchEvent(new KeyboardEvent('keypress', initDict));
        targetEl.dispatchEvent(new KeyboardEvent('keyup', initDict));
        // Enter in a single-line field submits the enclosing form (common UX).
        if (kp.key === 'Enter' && targetEl.tagName?.toLowerCase() !== 'textarea') {
          const form = targetEl.closest?.('form') as HTMLFormElement | null;
          if (form) {
            if (typeof form.requestSubmit === 'function') form.requestSubmit();
            else form.submit();
          }
        }
        return { success: true };
      }
      case 'check': {
        const chk = action as CheckAction;
        const el = await waitForElement(action, { requireVisible: true }) as HTMLInputElement | null;
        if (!el) return notFound(action);
        if (el.checked !== chk.checked) el.click();
        return { success: true };
      }
      case 'upload': {
        // Browsers block programmatic file selection for security, so real
        // uploads cannot be replayed from an extension. Treat as a soft pass
        // so the rest of the flow keeps running (the exported code CAN upload).
        console.warn('FlowMint: file upload cannot be replayed in-browser; skipping step.');
        return { success: true };
      }
      case 'select': {
        const el = await waitForElement(action, { requireVisible: true }) as HTMLSelectElement | null;
        if (!el) return notFound(action);
        const selectAction = action as SelectAction;
        el.value = selectAction.value;
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return { success: true };
      }
      case 'hover': {
        const el = await waitForElement(action, { requireVisible: true }) as HTMLElement | null;
        if (!el) return notFound(action);
        el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, view: window }));
        return { success: true };
      }
      case 'scroll': {
        const scrollAction = action as { scrollX: number; scrollY: number };
        window.scrollTo(scrollAction.scrollX ?? 0, scrollAction.scrollY ?? 0);
        return { success: true };
      }
      case 'submit': {
        const el = await waitForElement(action) as HTMLFormElement | null;
        if (!el) return notFound(action);
        el.submit();
        return { success: true };
      }
      case 'assert': {
        const assertAction = action as import('@/types/actions').AssertAction;
        const el = await waitForElement(action) as HTMLElement | null;
        if (assertAction.assertionType === 'url') {
          const expected = String(assertAction.expected);
          const pass = location.href === expected || location.href.endsWith(expected);
          return pass ? { success: true } : { success: false, error: `Expected URL ${expected}, got ${location.href}` };
        }
        if (!el && assertAction.assertionType !== 'count') {
          return { success: false, error: `Element not found: ${action.selector || action.xpath}` };
        }
        let actual: string | number | boolean | undefined;
        switch (assertAction.assertionType) {
          case 'text':
            actual = el?.textContent?.trim();
            break;
          case 'visibility':
            actual = el ? (el as HTMLElement).offsetParent != null : false;
            break;
          case 'value':
            actual = (el as HTMLInputElement)?.value;
            break;
          case 'attribute':
            actual = assertAction.attribute ? el?.getAttribute(assertAction.attribute) ?? undefined : undefined;
            break;
          default:
            actual = el?.textContent?.trim();
        }
        const expected = assertAction.expected;
        const pass = String(actual) === String(expected);
        return pass ? { success: true } : { success: false, error: `Expected "${expected}", got "${actual}"` };
      }
      case 'wait': {
        const waitAction = action as import('@/types/actions').WaitAction;
        const ms = waitAction.duration ?? 1000;
        await new Promise((r) => setTimeout(r, ms));
        return { success: true };
      }
      case 'extract': {
        const extractAction = action as ExtractAction;
        const el = await waitForElement(action) as HTMLElement | null;
        if (!el) return notFound(action);
        let extracted: string | number | boolean;
        switch (extractAction.extractType) {
          case 'text':
            extracted = (el.textContent ?? '').trim();
            break;
          case 'attribute':
            extracted = extractAction.attribute ? (el.getAttribute(extractAction.attribute) ?? '') : '';
            break;
          case 'value':
            extracted = (el as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value ?? '';
            break;
          default:
            extracted = (el.textContent ?? '').trim();
        }
        return { success: true, extractedValue: extracted };
      }
      default:
        return { success: false, error: `Unsupported action type: ${(action as Action).type}` };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

// Initialize when script loads
init();
