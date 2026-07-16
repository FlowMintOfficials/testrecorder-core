/**
 * JavaScript (Playwright) exporter
 * Generates Playwright test code from recorded actions
 */

import { BaseExporter } from './base';
import type { Action, ExportBlock, Test } from '@/types/actions';

const INDENT = '  ';

function indent(level: number, line: string): string {
  return INDENT.repeat(level) + line;
}

export class JavaScriptExporter extends BaseExporter {
  getFileExtension(): string {
    return 'js';
  }
  
  getLanguageName(): string {
    return 'JavaScript';
  }
  
  getFrameworkName(): string {
    return 'Playwright';
  }
  
  protected generateComment(text: string): string {
    return `// ${text}`;
  }
  
  export(test: Test): string {
    const lines: string[] = [];
    
    // Header
    lines.push(this.generateHeader(test));
    
    // Imports
    lines.push("const { test, expect } = require('@playwright/test');");
    lines.push('');
    
    // Test function
    lines.push(`test('${this.escapeString(test.name)}', async ({ page }) => {`);
    
    const blocks = test.exportBlocks ?? [];
    let level = 1;
    
    for (let i = 0; i < test.actions.length; i++) {
      // Open blocks that start at this index (inner first: smaller endIndex first)
      const openers = this.getBlockOpenLines(blocks, i);
      for (const line of openers) {
        lines.push(indent(level, line));
        level++;
      }
      
      const actionCode = this.generateActionCode(test.actions[i]);
      if (actionCode) {
        lines.push(indent(level, actionCode));
      }
      
      // Close blocks that end at this index (inner first: larger startIndex first)
      const closers = this.getBlockCloseLines(blocks, i);
      for (const line of closers) {
        level--;
        lines.push(indent(level, line));
      }
    }
    
    lines.push('});');
    
    return lines.join('\n');
  }
  
  /** Open lines for blocks that start at index i (if/for/while/switch open, or else branch) */
  private getBlockOpenLines(blocks: ExportBlock[], i: number): string[] {
    const out: string[] = [];
    for (const b of blocks) {
      if (b.type === 'if' && b.startIndex === i) {
        out.push(`if (${b.condition}) {`);
      } else if (b.type === 'for' && b.startIndex === i) {
        const step = b.step != null && b.step !== '' ? b.step : '1';
        out.push(`for (let ${b.variable} = ${b.from}; ${b.variable} < ${b.to}; ${b.variable} += ${step}) {`);
      } else if (b.type === 'while' && b.startIndex === i) {
        out.push(`while (${b.condition}) {`);
      } else if (b.type === 'switch') {
        const firstCase = b.cases[0];
        const caseAt = b.cases.find(c => c.startIndex === i);
        if (firstCase && firstCase.startIndex === i) {
          out.push(`switch (${b.expression}) {`);
          out.push(`  case ${firstCase.value}:`);
        } else if (caseAt) {
          out.push(`  case ${caseAt.value}:`);
        }
      }
      // if + else: else "open" at elseRange.startIndex
      if (b.type === 'if' && b.elseRange && b.elseRange.startIndex === i) {
        out.push('} else {');
      }
    }
    return out;
  }
  
  /** Close lines for blocks that end at index i (inner block first = larger startIndex first) */
  private getBlockCloseLines(blocks: ExportBlock[], i: number): string[] {
    interface Closer { startIndex: number; lines: string[] }
    const closers: Closer[] = [];
    for (const b of blocks) {
      if (b.type === 'if') {
        if (b.elseRange && b.elseRange.endIndex === i) closers.push({ startIndex: b.elseRange.startIndex, lines: ['}'] });
        else if (!b.elseRange && b.endIndex === i) closers.push({ startIndex: b.startIndex, lines: ['}'] });
      } else if (b.type === 'for' && b.endIndex === i) {
        closers.push({ startIndex: b.startIndex, lines: ['}'] });
      } else if (b.type === 'while' && b.endIndex === i) {
        closers.push({ startIndex: b.startIndex, lines: ['}'] });
      } else if (b.type === 'switch') {
        const caseEnd = b.cases.find(c => c.endIndex === i);
        if (caseEnd) {
          const lastCase = b.cases[b.cases.length - 1];
          const lines = lastCase && lastCase.endIndex === i ? ['    break;', '}'] : ['    break;'];
          closers.push({ startIndex: caseEnd.startIndex, lines });
        }
      }
    }
    closers.sort((a, b) => b.startIndex - a.startIndex); // inner first
    return closers.flatMap(c => c.lines);
  }
  
  private getLocatorStr(action: Action): string {
    return this.sanitizeSelector(this.getPlaywrightLocatorString(action));
  }

  /** Base for the locator: the page, or a frameLocator chain for iframe elements. */
  private pwBase(action: Action): string {
    if (action.framePath && action.framePath.length > 0) {
      return action.framePath.reduce(
        (acc, sel) => `${acc}.frameLocator('${this.sanitizeSelector(sel)}')`,
        'page'
      );
    }
    return 'page';
  }

  /**
   * Build a resilient Playwright locator expression. Handles iframes
   * (frameLocator) and open shadow DOM (chained .locator, which pierces open
   * shadow roots), and prefers role-based locators (getByRole with an
   * accessible name) which survive DOM churn far better than raw CSS/XPath.
   */
  private pwLocator(action: Action): string {
    const base = this.pwBase(action);
    if (action.shadowPath && action.shadowPath.length > 0) {
      return action.shadowPath.reduce(
        (acc, sel) => `${acc}.locator('${this.sanitizeSelector(sel)}')`,
        base
      );
    }
    if (action.role && action.accessibleName) {
      return `${base}.getByRole('${action.role}', { name: '${this.escapeString(action.accessibleName)}' })`;
    }
    return `${base}.locator('${this.getLocatorStr(action)}')`;
  }

  private pwKeyChord(action: import('@/types/actions').KeyPressAction): string {
    const mods = action.modifiers ?? [];
    return [...mods, action.key].join('+');
  }

  /** Protected so the Page Object Model exporter can reuse per-action statements. */
  protected generateActionCode(action: Action): string {
    switch (action.type) {
      case 'navigate':
        return `await page.goto('${this.escapeString(action.url)}');`;
        
      case 'click':
        return `await ${this.pwLocator(action)}.click();`;
        
      case 'doubleClick':
        return `await ${this.pwLocator(action)}.dblclick();`;
        
      case 'rightClick':
        return `await ${this.pwLocator(action)}.click({ button: 'right' });`;
        
      case 'type':
        return `await ${this.pwLocator(action)}.fill('${this.escapeString(action.value)}');`;

      case 'keypress': {
        const chord = this.pwKeyChord(action);
        if (action.selector || action.xpath || action.idSelector || action.role) {
          return `await ${this.pwLocator(action)}.press('${chord}');`;
        }
        return `await page.keyboard.press('${chord}');`;
      }

      case 'check':
        return action.checked
          ? `await ${this.pwLocator(action)}.check();`
          : `await ${this.pwLocator(action)}.uncheck();`;

      case 'upload': {
        const files = action.files.map(f => `'${this.escapeString(f)}'`).join(', ');
        return `// TODO: point these at real file paths before running\n  await ${this.pwLocator(action)}.setInputFiles([${files}]);`;
      }
        
      case 'select':
        return `await ${this.pwLocator(action)}.selectOption('${this.escapeString(action.value)}');`;
        
      case 'hover':
        return `await ${this.pwLocator(action)}.hover();`;
        
      case 'scroll':
        return `await page.evaluate(() => window.scrollTo(${action.scrollX}, ${action.scrollY}));`;
        
      case 'submit':
        return `await ${this.pwLocator(action)}.evaluate(form => form.submit());`;
        
      case 'assert':
        return this.generateAssertionCode(action);
        
      case 'wait':
        if (action.waitType === 'time' && action.duration) {
          return `await page.waitForTimeout(${action.duration});`;
        } else if (action.waitType === 'element') {
          return `await ${this.pwLocator(action)}.waitFor();`;
        } else if (action.waitType === 'navigation') {
          return `await page.waitForLoadState('load');`;
        } else if (action.waitType === 'networkIdle') {
          return `await page.waitForLoadState('networkidle');`;
        }
        return '';

      case 'extract': {
        const ext = action as import('@/types/actions').ExtractAction;
        const varName = this.sanitizeVariableName(ext.variableName);
        const loc = this.pwLocator(action);
        if (ext.extractType === 'text') {
          return `const ${varName} = (await ${loc}.textContent())?.trim() ?? '';`;
        }
        if (ext.extractType === 'attribute' && ext.attribute) {
          return `const ${varName} = await ${loc}.getAttribute('${this.escapeString(ext.attribute)}') ?? '';`;
        }
        if (ext.extractType === 'value') {
          return `const ${varName} = await ${loc}.inputValue();`;
        }
        return `const ${varName} = (await ${loc}.textContent())?.trim() ?? '';`;
      }
    }
    
    // This should never be reached due to exhaustive switch
    const _exhaustiveCheck: never = action;
    return `// Unsupported action: ${(_exhaustiveCheck as Action).type}`;
  }
  
  private generateAssertionCode(action: Action): string {
    if (action.type !== 'assert') return '';
    
    const locator = this.pwLocator(action);
    
    switch (action.assertionType) {
      case 'text':
        if (action.operator === 'contains') {
          return `await expect(${locator}).toContainText('${this.escapeString(String(action.expected))}');`;
        }
        return `await expect(${locator}).toHaveText('${this.escapeString(String(action.expected))}');`;
        
      case 'visibility':
        if (action.expected) {
          return `await expect(${locator}).toBeVisible();`;
        }
        return `await expect(${locator}).toBeHidden();`;
        
      case 'attribute':
        if (action.attribute) {
          return `await expect(${locator}).toHaveAttribute('${action.attribute}', '${this.escapeString(String(action.expected))}');`;
        }
        return '';
        
      case 'count':
        return `await expect(${locator}).toHaveCount(${action.expected});`;
        
      case 'url':
        if (action.operator === 'contains') {
          const re = String(action.expected).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
          return `await expect(page).toHaveURL(/${re}/);`;
        }
        return `await expect(page).toHaveURL('${this.escapeString(String(action.expected))}');`;
        
      case 'value':
        return `await expect(${locator}).toHaveValue('${this.escapeString(String(action.expected))}');`;
        
      default:
        return `// Unsupported assertion: ${action.assertionType}`;
    }
  }
}
