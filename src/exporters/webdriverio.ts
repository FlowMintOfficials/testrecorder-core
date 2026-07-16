/**
 * WebdriverIO exporter
 * Generates a WebdriverIO (Mocha-style) spec from recorded actions.
 */

import { BaseExporter } from './base';
import type { Action, KeyPressAction, Test } from '@/types/actions';

const INDENT = '  ';

/** Named key -> WebdriverIO browser.keys() value (Unicode/WebDriver names). */
const WDIO_KEYS: Record<string, string> = {
  Enter: 'Enter',
  Escape: 'Escape',
  Tab: 'Tab',
  Backspace: 'Backspace',
  Delete: 'Delete',
  ArrowUp: 'ArrowUp',
  ArrowDown: 'ArrowDown',
  ArrowLeft: 'ArrowLeft',
  ArrowRight: 'ArrowRight',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown'
};

export class WebdriverIOExporter extends BaseExporter {
  getFileExtension(): string {
    return 'e2e.js';
  }

  getLanguageName(): string {
    return 'JavaScript';
  }

  getFrameworkName(): string {
    return 'WebdriverIO';
  }

  protected generateComment(text: string): string {
    return `// ${text}`;
  }

  export(test: Test): string {
    const lines: string[] = [];
    lines.push(this.generateHeader(test));
    lines.push(`describe('${this.escapeString(test.name)}', () => {`);
    lines.push(`${INDENT}it('runs the recorded flow', async () => {`);

    for (const action of test.actions) {
      const note = this.frameShadowNote(action);
      if (note) lines.push(`${INDENT}${INDENT}${this.generateComment(note)}`);
      const code = this.generateActionCode(action);
      if (code) code.split('\n').forEach(l => lines.push(`${INDENT}${INDENT}${l}`));
    }

    lines.push(`${INDENT}});`);
    lines.push('});');
    return lines.join('\n');
  }

  /** WebdriverIO selector: XPath used as-is; otherwise CSS. */
  private sel(action: Action): string {
    const pref = this.getPreferredLocator(action);
    if (pref.type === 'id') return this.sanitizeSelector(`#${pref.value}`);
    return this.sanitizeSelector(pref.value);
  }

  private el(action: Action): string {
    return `$('${this.sel(action)}')`;
  }

  private generateActionCode(action: Action): string {
    switch (action.type) {
      case 'navigate':
        return `await browser.url('${this.escapeString(action.url)}');`;
      case 'click':
        return `await ${this.el(action)}.click();`;
      case 'doubleClick':
        return `await ${this.el(action)}.doubleClick();`;
      case 'rightClick':
        return `await ${this.el(action)}.click({ button: 'right' });`;
      case 'type':
        return `await ${this.el(action)}.setValue('${this.escapeString(action.value)}');`;
      case 'keypress':
        return `await browser.keys(['${this.wdioKey(action)}']);`;
      case 'check':
        return [
          `if ((await ${this.el(action)}.isSelected()) !== ${action.checked ? 'true' : 'false'}) {`,
          `  await ${this.el(action)}.click();`,
          `}`
        ].join('\n');
      case 'upload':
        return [
          `// TODO: set a real file path`,
          `const uploadPath = await browser.uploadFile('${this.escapeString(action.files[0] ?? 'file')}');`,
          `await ${this.el(action)}.setValue(uploadPath);`
        ].join('\n');
      case 'select':
        return `await ${this.el(action)}.selectByAttribute('value', '${this.escapeString(action.value)}');`;
      case 'hover':
        return `await ${this.el(action)}.moveTo();`;
      case 'scroll':
        return `await browser.execute((x, y) => window.scrollTo(x, y), ${action.scrollX}, ${action.scrollY});`;
      case 'submit':
        return `await ${this.el(action)}.click();`;
      case 'assert':
        return this.generateAssertionCode(action);
      case 'wait':
        if (action.waitType === 'time' && action.duration) return `await browser.pause(${action.duration});`;
        if (action.waitType === 'element') return `await ${this.el(action)}.waitForExist();`;
        return '';
      case 'extract': {
        const varName = this.sanitizeVariableName(action.variableName);
        if (action.extractType === 'attribute' && action.attribute) {
          return `const ${varName} = await ${this.el(action)}.getAttribute('${this.escapeString(action.attribute)}');`;
        }
        if (action.extractType === 'value') {
          return `const ${varName} = await ${this.el(action)}.getValue();`;
        }
        return `const ${varName} = await ${this.el(action)}.getText();`;
      }
    }
    const _exhaustive: never = action;
    return `// Unsupported action: ${(_exhaustive as Action).type}`;
  }

  private wdioKey(action: KeyPressAction): string {
    return WDIO_KEYS[action.key] ?? this.escapeString(action.key);
  }

  private generateAssertionCode(action: Action): string {
    if (action.type !== 'assert') return '';
    const el = this.el(action);
    const expected = this.escapeString(String(action.expected));
    switch (action.assertionType) {
      case 'text':
        return action.operator === 'contains'
          ? `await expect(${el}).toHaveText(expect.stringContaining('${expected}'));`
          : `await expect(${el}).toHaveText('${expected}');`;
      case 'visibility':
        return action.expected ? `await expect(${el}).toBeDisplayed();` : `await expect(${el}).not.toBeDisplayed();`;
      case 'attribute':
        return action.attribute
          ? `await expect(${el}).toHaveAttribute('${action.attribute}', '${expected}');`
          : '';
      case 'count':
        return `await expect(await $$('${this.sel(action)}')).toBeElementsArrayOfSize(${action.expected});`;
      case 'url':
        return action.operator === 'contains'
          ? `await expect(browser).toHaveUrl(expect.stringContaining('${expected}'));`
          : `await expect(browser).toHaveUrl('${expected}');`;
      case 'value':
        return `await expect(${el}).toHaveValue('${expected}');`;
      default:
        return `// Unsupported assertion: ${action.assertionType}`;
    }
  }
}
