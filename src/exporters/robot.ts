/**
 * Robot Framework exporter (SeleniumLibrary)
 * Generates a .robot suite from recorded actions.
 */

import { BaseExporter } from './base';
import type { Action, KeyPressAction, Test } from '@/types/actions';

/** Robot uses whitespace-separated cells; 4 spaces is the conventional separator. */
const SEP = '    ';

/** Named key -> Selenium Keys name used by SeleniumLibrary's "Press Keys". */
const RF_KEYS: Record<string, string> = {
  Enter: 'RETURN',
  Escape: 'ESCAPE',
  Tab: 'TAB',
  Backspace: 'BACKSPACE',
  Delete: 'DELETE',
  ArrowUp: 'ARROW_UP',
  ArrowDown: 'ARROW_DOWN',
  ArrowLeft: 'ARROW_LEFT',
  ArrowRight: 'ARROW_RIGHT',
  Home: 'HOME',
  End: 'END',
  PageUp: 'PAGE_UP',
  PageDown: 'PAGE_DOWN'
};

export class RobotFrameworkExporter extends BaseExporter {
  getFileExtension(): string {
    return 'robot';
  }

  getLanguageName(): string {
    return 'Robot Framework';
  }

  getFrameworkName(): string {
    return 'SeleniumLibrary';
  }

  protected generateComment(text: string): string {
    return `# ${text}`;
  }

  export(test: Test): string {
    const lines: string[] = [];
    lines.push('*** Settings ***');
    lines.push(`Library${SEP}SeleniumLibrary`);
    lines.push('');
    lines.push('*** Test Cases ***');
    lines.push(this.sanitizeTestName(test.name) || 'Recorded Test');

    const firstNav = test.actions.find(a => a.type === 'navigate');
    const startUrl = firstNav && firstNav.type === 'navigate' ? firstNav.url : 'about:blank';
    lines.push(`${SEP}Open Browser${SEP}${this.escape(startUrl)}${SEP}chrome`);

    let skippedFirstNav = false;
    for (const action of test.actions) {
      if (action.type === 'navigate' && !skippedFirstNav) {
        skippedFirstNav = true;
        continue; // already opened above
      }
      const note = this.frameShadowNote(action);
      if (note) lines.push(`${SEP}${this.generateComment(note)}`);
      const code = this.generateActionCode(action);
      if (code) code.split('\n').forEach(l => lines.push(`${SEP}${l}`));
    }

    lines.push(`${SEP}[Teardown]${SEP}Close Browser`);
    return lines.join('\n');
  }

  private escape(value: string): string {
    // Collapse cell-separator runs so a value can't be split into extra cells.
    return value.replace(/\t/g, ' ').replace(/ {2,}/g, ' ');
  }

  private loc(action: Action): string {
    const pref = this.getPreferredLocator(action);
    if (pref.type === 'id') return `id:${pref.value}`;
    if (pref.type === 'xpath') return `xpath:${pref.value}`;
    return `css:${pref.value}`;
  }

  private generateActionCode(action: Action): string {
    switch (action.type) {
      case 'navigate':
        return `Go To${SEP}${this.escape(action.url)}`;
      case 'click':
        return `Click Element${SEP}${this.loc(action)}`;
      case 'doubleClick':
        return `Double Click Element${SEP}${this.loc(action)}`;
      case 'rightClick':
        return `Open Context Menu${SEP}${this.loc(action)}`;
      case 'type':
        return `Input Text${SEP}${this.loc(action)}${SEP}${this.escape(action.value)}`;
      case 'keypress':
        return `Press Keys${SEP}${this.loc(action)}${SEP}${this.rfKey(action)}`;
      case 'check':
        return action.checked
          ? `Select Checkbox${SEP}${this.loc(action)}`
          : `Unselect Checkbox${SEP}${this.loc(action)}`;
      case 'upload':
        return `# TODO: set a real file path\nChoose File${SEP}${this.loc(action)}${SEP}/path/to/${this.escape(action.files[0] ?? 'file')}`;
      case 'select':
        return `Select From List By Value${SEP}${this.loc(action)}${SEP}${this.escape(action.value)}`;
      case 'hover':
        return `Mouse Over${SEP}${this.loc(action)}`;
      case 'scroll':
        return `Execute JavaScript${SEP}window.scrollTo(${action.scrollX}, ${action.scrollY})`;
      case 'submit':
        return `Submit Form${SEP}${this.loc(action)}`;
      case 'assert':
        return this.generateAssertionCode(action);
      case 'wait':
        if (action.waitType === 'time' && action.duration) return `Sleep${SEP}${action.duration / 1000}s`;
        if (action.waitType === 'element') return `Wait Until Element Is Visible${SEP}${this.loc(action)}`;
        return '';
      case 'extract': {
        const varName = `\${${this.sanitizeVariableName(action.variableName)}}`;
        if (action.extractType === 'attribute' && action.attribute) {
          return `${varName}=${SEP}Get Element Attribute${SEP}${this.loc(action)}${SEP}${action.attribute}`;
        }
        if (action.extractType === 'value') {
          return `${varName}=${SEP}Get Element Attribute${SEP}${this.loc(action)}${SEP}value`;
        }
        return `${varName}=${SEP}Get Text${SEP}${this.loc(action)}`;
      }
    }
    const _exhaustive: never = action;
    return `# Unsupported action: ${(_exhaustive as Action).type}`;
  }

  private rfKey(action: KeyPressAction): string {
    return RF_KEYS[action.key] ?? this.escape(action.key);
  }

  private generateAssertionCode(action: Action): string {
    if (action.type !== 'assert') return '';
    const loc = this.loc(action);
    const expected = this.escape(String(action.expected));
    switch (action.assertionType) {
      case 'text':
        return action.operator === 'contains'
          ? `Element Should Contain${SEP}${loc}${SEP}${expected}`
          : `Element Text Should Be${SEP}${loc}${SEP}${expected}`;
      case 'visibility':
        return action.expected
          ? `Element Should Be Visible${SEP}${loc}`
          : `Element Should Not Be Visible${SEP}${loc}`;
      case 'attribute':
        return action.attribute
          ? `Element Attribute Value Should Be${SEP}${loc}${SEP}${action.attribute}${SEP}${expected}`
          : '';
      case 'count':
        return `Page Should Contain Element${SEP}${loc}${SEP}limit=${action.expected}`;
      case 'url':
        return action.operator === 'contains'
          ? `Location Should Contain${SEP}${expected}`
          : `Location Should Be${SEP}${expected}`;
      case 'value':
        return `Element Attribute Value Should Be${SEP}${loc}${SEP}value${SEP}${expected}`;
      default:
        return `# Unsupported assertion: ${action.assertionType}`;
    }
  }
}
