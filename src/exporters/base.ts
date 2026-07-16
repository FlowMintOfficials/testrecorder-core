/**
 * Base exporter interface and utilities
 * Defines the contract for all language-specific exporters
 */

import type { Action, Test } from '@/types/actions';
import type { LocatorType } from '@/types/settings';

/**
 * Base exporter interface that all exporters must implement
 */
export interface Exporter {
  /**
   * Export a test to code in the target language
   */
  export(test: Test): string;
  
  /**
   * Get the file extension for this language
   */
  getFileExtension(): string;
  
  /**
   * Get the human-readable language name
   */
  getLanguageName(): string;
  
  /**
   * Get a description of the framework/tool used
   */
  getFrameworkName(): string;
}

/**
 * Base exporter class with common utilities
 */
export abstract class BaseExporter implements Exporter {
  abstract export(test: Test): string;
  abstract getFileExtension(): string;
  abstract getLanguageName(): string;
  abstract getFrameworkName(): string;
  
  /**
   * Generate a comment in the target language
   */
  protected abstract generateComment(text: string): string;
  
  /**
   * Escape a string for use in code
   */
  protected escapeString(str: string): string {
    return str
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/'/g, "\\'")
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r')
      .replace(/\t/g, '\\t');
  }
  
  /**
   * Sanitize a selector for use in code
   */
  protected sanitizeSelector(selector: string): string {
    return selector.replace(/"/g, '\\"');
  }

  /**
   * Get the preferred locator for an action: ID, XPath, or CSS (order: id, xpath, css).
   * Used so exported code follows the same locator preference as recording and playback.
   */
  protected getPreferredLocator(
    action: Action,
    order: LocatorType[] = ['id', 'xpath', 'css']
  ): { type: LocatorType; value: string } {
    for (const loc of order) {
      if (loc === 'id' && action.idSelector) {
        return { type: 'id', value: action.idSelector.replace(/^#/, '') };
      }
      if (loc === 'xpath' && action.xpath) {
        return { type: 'xpath', value: action.xpath };
      }
      if (loc === 'css' && action.selector) {
        return { type: 'css', value: action.selector };
      }
    }
    return { type: 'css', value: action.selector || '' };
  }

  /**
   * Get the locator string for Playwright (CSS selector or XPath). ID becomes #id, XPath used as-is.
   */
  protected getPlaywrightLocatorString(action: Action, order: LocatorType[] = ['id', 'xpath', 'css']): string {
    const { type, value } = this.getPreferredLocator(action, order);
    if (type === 'id') return `#${value}`;
    if (type === 'xpath') return value;
    return value;
  }

  /**
   * Get Selenium-style locator arguments for Python: (By.ID, 'x'), (By.XPATH, "..."), (By.CSS_SELECTOR, '...')
   */
  protected getSeleniumLocatorPython(action: Action, order: LocatorType[] = ['id', 'xpath', 'css']): string {
    const { type, value } = this.getPreferredLocator(action, order);
    if (type === 'id') return `By.ID, '${value}'`;
    if (type === 'xpath') return `By.XPATH, "${this.sanitizeSelector(value)}"`;
    return `By.CSS_SELECTOR, '${this.sanitizeSelector(value)}'`;
  }

  /**
   * Get Selenium-style locator for Java: By.id("x"), By.xpath("..."), By.cssSelector("...")
   */
  protected getSeleniumLocatorJava(action: Action, order: LocatorType[] = ['id', 'xpath', 'css']): string {
    const { type, value } = this.getPreferredLocator(action, order);
    if (type === 'id') return `By.id("${value}")`;
    if (type === 'xpath') return `By.xpath("${this.sanitizeSelector(value)}")`;
    return `By.cssSelector("${this.sanitizeSelector(value)}")`;
  }

  /**
   * Get Selenium-style locator for C#: By.Id("x"), By.XPath("..."), By.CssSelector("...")
   */
  protected getSeleniumLocatorCSharp(action: Action, order: LocatorType[] = ['id', 'xpath', 'css']): string {
    const { type, value } = this.getPreferredLocator(action, order);
    if (type === 'id') return `By.Id("${value}")`;
    if (type === 'xpath') return `By.XPath("${this.sanitizeSelector(value)}")`;
    return `By.CssSelector("${this.sanitizeSelector(value)}")`;
  }

  /**
   * Get Selenium-style locator for Ruby: :id, "x" or :xpath, "..." or :css, "..."
   */
  protected getSeleniumLocatorRuby(action: Action, order: LocatorType[] = ['id', 'xpath', 'css']): string {
    const { type, value } = this.getPreferredLocator(action, order);
    if (type === 'id') return `:id, '${value}'`;
    if (type === 'xpath') return `:xpath, '${this.sanitizeSelector(value)}'`;
    return `:css, '${this.sanitizeSelector(value)}'`;
  }
  
  /**
   * Generate a valid variable/identifier name (alphanumeric + underscore, no leading digit).
   * Used for extract action variable names in exported code.
   */
  protected sanitizeVariableName(name: string): string {
    const s = name
      .replace(/[^a-zA-Z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '')
      || 'value';
    return /^\d/.test(s) ? `_${s}` : s;
  }

  /**
   * Generate a valid function/test name from a test name
   */
  protected sanitizeTestName(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      || 'test';
  }
  
  /**
   * When an action targets an element inside an iframe or open shadow DOM,
   * return a human-readable note (frameworks like Selenium need an explicit
   * frame switch / shadow-root traversal). Returns null for light-DOM elements.
   */
  protected frameShadowNote(action: Action): string | null {
    const parts: string[] = [];
    if (action.framePath && action.framePath.length > 0) {
      parts.push(`inside iframe [${action.framePath.join(' >> ')}]`);
    }
    if (action.shadowPath && action.shadowPath.length > 0) {
      parts.push(`inside shadow DOM [${action.shadowPath.join(' >> ')}]`);
    }
    if (parts.length === 0) return null;
    return `TODO ${parts.join(' ')} — switch into the frame / pierce the shadow root before this step`;
  }

  /**
   * Format a timestamp as a comment
   */
  protected formatTimestamp(timestamp: number): string {
    return new Date(timestamp).toLocaleString();
  }
  
  /**
   * Generate file header with metadata
   */
  protected generateHeader(test: Test): string {
    const lines = [
      this.generateComment(`Test: ${test.name}`),
      this.generateComment(`Generated: ${this.formatTimestamp(Date.now())}`),
      this.generateComment(`FlowMint Recorder - https://github.com/flowmint/recorder`),
      ''
    ];
    
    if (test.description) {
      lines.splice(1, 0, this.generateComment(`Description: ${test.description}`));
    }
    
    if (test.startUrl) {
      lines.splice(1, 0, this.generateComment(`Start URL: ${test.startUrl}`));
    }
    
    return lines.join('\n');
  }
}
