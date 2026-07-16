/**
 * Playwright Page Object Model exporter.
 *
 * Emits two files in one output: a page-object class (one method per recorded
 * step, locators encapsulated) and a spec that drives it. This is the structure
 * most teams adopt for maintainable suites.
 */

import { JavaScriptExporter } from './javascript';
import type { Action, Test } from '@/types/actions';

export class PlaywrightPomExporter extends JavaScriptExporter {
  getFileExtension(): string {
    return 'pom.js';
  }

  getLanguageName(): string {
    return 'JavaScript';
  }

  getFrameworkName(): string {
    return 'Playwright (Page Object Model)';
  }

  export(test: Test): string {
    const className = `${this.capitalize(this.sanitizeTestName(test.name))}Page` || 'RecordedPage';
    const specName = this.sanitizeTestName(test.name) || 'recorded';

    const methodNames = test.actions.map((a, i) => this.methodName(a, i));

    const methods = test.actions
      .map((action, i) => {
        const note = this.frameShadowNote(action);
        const body = this.generateActionCode(action);
        const noteLine = note ? `    ${this.generateComment(note)}\n` : '';
        const bodyLines = body
          .split('\n')
          .map(l => `    ${l}`)
          .join('\n');
        return `  async ${methodNames[i]}() {\n    const page = this.page;\n${noteLine}${bodyLines}\n  }`;
      })
      .join('\n\n');

    const runCalls = methodNames.map(n => `    await this.${n}();`).join('\n');

    const pageObject = [
      this.generateComment('Page object — file: ' + className + '.js'),
      "const { expect } = require('@playwright/test');",
      '',
      `class ${className} {`,
      '  constructor(page) {',
      '    this.page = page;',
      '  }',
      '',
      methods,
      '',
      '  async run() {',
      runCalls,
      '  }',
      '}',
      '',
      `module.exports = { ${className} };`
    ].join('\n');

    const spec = [
      this.generateComment(`Spec — file: ${specName}.spec.js`),
      "const { test } = require('@playwright/test');",
      `const { ${className} } = require('./${className}');`,
      '',
      `test('${this.escapeString(test.name)}', async ({ page }) => {`,
      `  const ${this.lowerFirst(className)} = new ${className}(page);`,
      `  await ${this.lowerFirst(className)}.run();`,
      '});'
    ].join('\n');

    return [
      this.generateHeader(test),
      pageObject,
      '',
      this.generateComment('─'.repeat(60)),
      '',
      spec
    ].join('\n');
  }

  private methodName(action: Action, index: number): string {
    const raw = (action.description || action.type)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .split(/\s+/)
      .slice(0, 4)
      .join('_');
    const base = raw || action.type;
    return `step${index + 1}_${base}`.replace(/_+$/g, '');
  }

  private capitalize(s: string): string {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  private lowerFirst(s: string): string {
    return s.charAt(0).toLowerCase() + s.slice(1);
  }
}
