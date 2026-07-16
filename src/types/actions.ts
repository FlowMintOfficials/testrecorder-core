/**
 * Action type definitions for the FlowMint Recorder
 * These types represent all possible user actions that can be recorded
 */

import type { VariableDecl, DataSource } from '@/types/variables';

export type ActionType = 
  | 'navigate'
  | 'click'
  | 'doubleClick'
  | 'rightClick'
  | 'type'
  | 'keypress'
  | 'check'
  | 'upload'
  | 'select'
  | 'hover'
  | 'scroll'
  | 'submit'
  | 'assert'
  | 'wait'
  | 'extract';

export interface BaseAction {
  /** Unique identifier for the action */
  id: string;
  /** Type of action performed */
  type: ActionType;
  /** Timestamp when action was recorded */
  timestamp: number;
  /** CSS selector for the target element */
  selector: string;
  /** XPath alternative (relative when setting xpathType is relative) */
  xpath?: string;
  /** ID selector when element has id (e.g. "#email"). Used with locator preference ID first. */
  idSelector?: string;
  /** Human-readable description of the action */
  description: string;
  /** ARIA role (explicit or implicit) of the target – enables role-based locators (getByRole). */
  role?: string;
  /** Accessible name (aria-label, associated <label>, visible text, or placeholder). */
  accessibleName?: string;
  /** For elements inside iframes: ordered CSS selectors of the iframe chain from the top document. */
  framePath?: string[];
  /**
   * For elements inside open shadow DOM: CSS selectors piercing each shadow
   * boundary, outermost host → … → target element. Playback walks shadowRoots.
   */
  shadowPath?: string[];
  /** Frame id the action was recorded in (stamped by the background). Used to target the right frame on playback. */
  frameId?: number;
}

export interface NavigateAction extends BaseAction {
  type: 'navigate';
  /** Target URL */
  url: string;
}

export interface ClickAction extends BaseAction {
  type: 'click';
  /** Click coordinates relative to element */
  coordinates: { x: number; y: number };
  /** Element text content if available */
  elementText?: string;
  /** Element tag name */
  tagName: string;
}

export interface DoubleClickAction extends BaseAction {
  type: 'doubleClick';
  coordinates: { x: number; y: number };
  elementText?: string;
  tagName: string;
}

export interface RightClickAction extends BaseAction {
  type: 'rightClick';
  coordinates: { x: number; y: number };
  elementText?: string;
  tagName: string;
}

export interface TypeAction extends BaseAction {
  type: 'type';
  /** Text value entered */
  value: string;
  /** Input field type */
  inputType: 'text' | 'password' | 'email' | 'number' | 'tel' | 'url' | 'search' | 'textarea';
  /** Placeholder text if available */
  placeholder?: string;
  /** True when the target is a contenteditable element (rich-text editor) rather than input/textarea. */
  isContentEditable?: boolean;
}

/** A named key or shortcut press (e.g. Enter, Escape, Tab, ArrowDown, Control+A). */
export interface KeyPressAction extends BaseAction {
  type: 'keypress';
  /** Key value from KeyboardEvent.key (e.g. "Enter", "Escape", "ArrowDown"). */
  key: string;
  /** Optional modifier chord (e.g. "Control", "Shift", "Alt", "Meta") in press order. */
  modifiers?: string[];
}

/** Toggle a checkbox or radio to a specific checked state. */
export interface CheckAction extends BaseAction {
  type: 'check';
  /** Desired checked state after the action. */
  checked: boolean;
  /** The input kind being toggled. */
  inputType: 'checkbox' | 'radio';
  /** The input's value attribute (useful for radios/groups). */
  value?: string;
}

/** Select one or more files for an <input type="file">. */
export interface UploadAction extends BaseAction {
  type: 'upload';
  /** File names chosen (browsers hide the real path for security; used as placeholders). */
  files: string[];
}

export interface SelectAction extends BaseAction {
  type: 'select';
  /** Selected value */
  value: string;
  /** Selected option text */
  label: string;
}

export interface HoverAction extends BaseAction {
  type: 'hover';
  coordinates: { x: number; y: number };
}

export interface ScrollAction extends BaseAction {
  type: 'scroll';
  /** Scroll position */
  scrollX: number;
  scrollY: number;
}

export interface SubmitAction extends BaseAction {
  type: 'submit';
  /** Form action URL if available */
  formAction?: string;
}

export type AssertionType = 'text' | 'visibility' | 'attribute' | 'count' | 'url' | 'value';

export interface AssertAction extends BaseAction {
  type: 'assert';
  /** Type of assertion */
  assertionType: AssertionType;
  /** Expected value */
  expected: string | number | boolean;
  /** Attribute name for attribute assertions */
  attribute?: string;
  /** Comparison operator */
  operator?: 'equals' | 'contains' | 'greaterThan' | 'lessThan' | 'exists';
}

export interface WaitAction extends BaseAction {
  type: 'wait';
  /** Wait condition */
  waitType: 'time' | 'element' | 'navigation' | 'networkIdle';
  /** Duration in milliseconds for time-based waits */
  duration?: number;
}

/** Extract type: text content, attribute value, or input value */
export type ExtractType = 'text' | 'attribute' | 'value';

export interface ExtractAction extends BaseAction {
  type: 'extract';
  /** Variable name to store the extracted value */
  variableName: string;
  /** What to extract: text, attribute, or value (for inputs) */
  extractType: ExtractType;
  /** Attribute name when extractType is 'attribute' */
  attribute?: string;
}

/** Union type of all possible actions */
export type Action = 
  | NavigateAction
  | ClickAction
  | DoubleClickAction
  | RightClickAction
  | TypeAction
  | KeyPressAction
  | CheckAction
  | UploadAction
  | SelectAction
  | HoverAction
  | ScrollAction
  | SubmitAction
  | AssertAction
  | WaitAction
  | ExtractAction;

/** Conditional logic for export: wrap a range of steps in if/for/while/switch (export-only) */

export interface ExportBlockIf {
  id: string;
  type: 'if';
  /** 0-based start step index (inclusive) */
  startIndex: number;
  /** 0-based end step index (inclusive) */
  endIndex: number;
  /** Condition expression (e.g. "await page.locator('.count').textContent() > 5") */
  condition: string;
  /** Optional else branch range */
  elseRange?: { startIndex: number; endIndex: number };
}

export interface ExportBlockFor {
  id: string;
  type: 'for';
  startIndex: number;
  endIndex: number;
  /** Loop variable name */
  variable: string;
  /** Start value (e.g. "0") */
  from: string;
  /** End value (e.g. "10") */
  to: string;
  /** Step (e.g. "1"); optional */
  step?: string;
}

export interface ExportBlockWhile {
  id: string;
  type: 'while';
  startIndex: number;
  endIndex: number;
  condition: string;
}

export interface ExportBlockSwitchCase {
  /** Case value (e.g. "1" or "'admin'") */
  value: string;
  startIndex: number;
  endIndex: number;
}

export interface ExportBlockSwitch {
  id: string;
  type: 'switch';
  /** Expression (e.g. "role" or "await page.locator(...).textContent()") */
  expression: string;
  cases: ExportBlockSwitchCase[];
}

export type ExportBlock = ExportBlockIf | ExportBlockFor | ExportBlockWhile | ExportBlockSwitch;

/** Represents a recorded test with metadata */
export interface Test {
  /** Unique identifier */
  id: string;
  /** Test name */
  name: string;
  /** Test description */
  description?: string;
  /** Recorded actions */
  actions: Action[];
  /** Creation timestamp */
  createdAt: number;
  /** Last modified timestamp */
  updatedAt: number;
  /** Starting URL */
  startUrl?: string;
  /** Declared variables (for data-driven and extract) */
  variables?: VariableDecl[];
  /** Optional data source for data-driven runs (CSV or JSON) */
  dataSource?: DataSource;
  /** Export-only: wrap step ranges in if/for/while/switch */
  exportBlocks?: ExportBlock[];
}

/** Recording state */
export interface RecordingState {
  /** Whether recording is active */
  isRecording: boolean;
  /** Whether recording is paused */
  isPaused: boolean;
  /** Currently active tab ID */
  activeTabId?: number;
}
