/**
 * Cypress exporter
 * Generates a Cypress e2e spec from recorded actions.
 */

import { BaseExporter } from './base';
import type { Action, KeyPressAction, Test } from '@/types/actions';

const INDENT = '  ';

/** Named key -> Cypress .type() token (https://docs.cypress.io/api/commands/type). */
const CY_KEYS: Record<string, string> = {
  Enter: '{enter}',
  Escape: '{esc}',
  Tab: '{tab}',
  Backspace: '{backspace}',
  Delete: '{del}',
  ArrowUp: '{uparrow}',
  ArrowDown: '{downarrow}',
  ArrowLeft: '{leftarrow}',
  ArrowRight: '{rightarrow}',
  Home: '{home}',
  End: '{end}',
  PageUp: '{pageup}',
  PageDown: '{pagedown}'
};

export class CypressExporter extends BaseExporter {
  getFileExtension(): string {
    return 'cy.js';
  }

  getLanguageName(): string {
    return 'JavaScript';
  }

  getFrameworkName(): string {
    return 'Cypress';
  }

  protected generateComment(text: string): string {
    return `// ${text}`;
  }

  export(test: Test): string {
    const lines: string[] = [];
    lines.push(this.generateHeader(test));
    lines.push(`describe('${this.escapeString(test.name)}', () => {`);
    lines.push(`${INDENT}it('runs the recorded flow', () => {`);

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

  private loc(action: Action): string {
    return this.sanitizeSelector(this.getPlaywrightLocatorString(action));
  }

  private generateActionCode(action: Action): string {
    switch (action.type) {
      case 'navigate':
        return `cy.visit('${this.escapeString(action.url)}');`;
      case 'click':
        return `cy.get('${this.loc(action)}').click();`;
      case 'doubleClick':
        return `cy.get('${this.loc(action)}').dblclick();`;
      case 'rightClick':
        return `cy.get('${this.loc(action)}').rightclick();`;
      case 'type':
        return `cy.get('${this.loc(action)}').clear().type('${this.escapeString(action.value)}');`;
      case 'keypress': {
        const token = this.cyKey(action);
        return `cy.get('${this.loc(action)}').type('${token}');`;
      }
      case 'check':
        return action.checked
          ? `cy.get('${this.loc(action)}').check();`
          : `cy.get('${this.loc(action)}').uncheck();`;
      case 'upload':
        return `// TODO: set a real file path\n cy.get('${this.loc(action)}').selectFile('${this.escapeString(action.files[0] ?? 'file')}');`;
      case 'select':
        return `cy.get('${this.loc(action)}').select('${this.escapeString(action.value)}');`;
      case 'hover':
        return `cy.get('${this.loc(action)}').trigger('mouseover');`;
      case 'scroll':
        return `cy.scrollTo(${action.scrollX}, ${action.scrollY});`;
      case 'submit':
        return `cy.get('${this.loc(action)}').submit();`;
      case 'assert':
        return this.generateAssertionCode(action);
      case 'wait':
        if (action.waitType === 'time' && action.duration) return `cy.wait(${action.duration});`;
        if (action.waitType === 'element') return `cy.get('${this.loc(action)}').should('exist');`;
        return '';
      case 'extract': {
        const varName = this.sanitizeVariableName(action.variableName);
        if (action.extractType === 'attribute' && action.attribute) {
          return `cy.get('${this.loc(action)}').invoke('attr', '${this.escapeString(action.attribute)}').as('${varName}');`;
        }
        if (action.extractType === 'value') {
          return `cy.get('${this.loc(action)}').invoke('val').as('${varName}');`;
        }
        return `cy.get('${this.loc(action)}').invoke('text').as('${varName}');`;
      }
    }
    const _exhaustive: never = action;
    return `// Unsupported action: ${(_exhaustive as Action).type}`;
  }

  private cyKey(action: KeyPressAction): string {
    return CY_KEYS[action.key] ?? this.escapeString(action.key);
  }

  private generateAssertionCode(action: Action): string {
    if (action.type !== 'assert') return '';
    const loc = `cy.get('${this.loc(action)}')`;
    const expected = this.escapeString(String(action.expected));
    switch (action.assertionType) {
      case 'text':
        return action.operator === 'contains'
          ? `${loc}.should('contain.text', '${expected}');`
          : `${loc}.should('have.text', '${expected}');`;
      case 'visibility':
        return action.expected ? `${loc}.should('be.visible');` : `${loc}.should('not.be.visible');`;
      case 'attribute':
        return action.attribute
          ? `${loc}.should('have.attr', '${action.attribute}', '${expected}');`
          : '';
      case 'count':
        return `${loc}.should('have.length', ${action.expected});`;
      case 'url':
        return action.operator === 'contains'
          ? `cy.url().should('include', '${expected}');`
          : `cy.url().should('eq', '${expected}');`;
      case 'value':
        return `${loc}.should('have.value', '${expected}');`;
      default:
        return `// Unsupported assertion: ${action.assertionType}`;
    }
  }
}
