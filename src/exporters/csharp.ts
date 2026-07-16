/**
 * C# (Selenium) exporter
 * Generates Selenium C# test code from recorded actions
 */

import { BaseExporter } from './base';
import type { Action, ExportBlock, KeyPressAction, Test } from '@/types/actions';

const INDENT = '    ';

function indent(level: number, line: string): string {
  return INDENT.repeat(level) + line;
}

const CS_KEYS: Record<string, string> = {
  Enter: 'Keys.Enter',
  Escape: 'Keys.Escape',
  Tab: 'Keys.Tab',
  Backspace: 'Keys.Backspace',
  Delete: 'Keys.Delete',
  ArrowUp: 'Keys.Up',
  ArrowDown: 'Keys.Down',
  ArrowLeft: 'Keys.Left',
  ArrowRight: 'Keys.Right',
  Home: 'Keys.Home',
  End: 'Keys.End',
  PageUp: 'Keys.PageUp',
  PageDown: 'Keys.PageDown'
};

const CS_MODIFIERS: Record<string, string> = {
  Control: 'Keys.Control',
  Shift: 'Keys.Shift',
  Alt: 'Keys.Alt',
  Meta: 'Keys.Meta'
};

export class CSharpExporter extends BaseExporter {
  getFileExtension(): string {
    return 'cs';
  }
  
  getLanguageName(): string {
    return 'C#';
  }
  
  getFrameworkName(): string {
    return 'Selenium';
  }
  
  protected generateComment(text: string): string {
    return `// ${text}`;
  }
  
  export(test: Test): string {
    const lines: string[] = [];
    const className = this.capitalizeTestName(this.sanitizeTestName(test.name));
    
    lines.push(this.generateHeader(test));
    lines.push('using OpenQA.Selenium;');
    lines.push('using OpenQA.Selenium.Chrome;');
    lines.push('using OpenQA.Selenium.Support.UI;');
    lines.push('using OpenQA.Selenium.Interactions;');
    lines.push('using System;');
    lines.push('using System.Threading;');
    lines.push('');
    lines.push('namespace FlowMintTests');
    lines.push('{');
    lines.push(`    public class ${className}Test`);
    lines.push('    {');
    lines.push('        public static void Main(string[] args)');
    lines.push('        {');
    lines.push('            IWebDriver driver = new ChromeDriver();');
    lines.push('            WebDriverWait wait = new WebDriverWait(driver, TimeSpan.FromSeconds(10));');
    lines.push('            ');
    lines.push('            try');
    lines.push('            {');
    
    const blocks = test.exportBlocks ?? [];
    let level = 4;
    
    for (let i = 0; i < test.actions.length; i++) {
      const openers = this.getBlockOpenLines(blocks, i);
      for (const line of openers) {
        lines.push(indent(level, line));
        level++;
      }
      const note = this.frameShadowNote(test.actions[i]);
      const actionCode = this.generateActionCode(test.actions[i]);
      if (actionCode) {
        const withNote = note ? `${this.generateComment(note)}\n${actionCode}` : actionCode;
        withNote.split('\n').forEach(line => {
          lines.push(indent(level, line));
        });
      }
      const closers = this.getBlockCloseLines(blocks, i);
      for (const _ of closers) {
        level--;
      }
    }
    
    lines.push('            }');
    lines.push('            finally');
    lines.push('            {');
    lines.push('                driver.Quit();');
    lines.push('            }');
    lines.push('        }');
    lines.push('    }');
    lines.push('}');
    
    return lines.join('\n');
  }
  
  private getBlockOpenLines(blocks: ExportBlock[], i: number): string[] {
    const out: string[] = [];
    for (const b of blocks) {
      if (b.type === 'if' && b.startIndex === i) out.push(`if (${b.condition}) {`);
      else if (b.type === 'for' && b.startIndex === i) {
        const step = b.step != null && b.step !== '' ? b.step : '1';
        out.push(`for (int ${b.variable} = ${b.from}; ${b.variable} < ${b.to}; ${b.variable} += ${step}) {`);
      } else if (b.type === 'while' && b.startIndex === i) out.push(`while (${b.condition}) {`);
      else if (b.type === 'switch') {
        const firstCase = b.cases[0];
        const caseAt = b.cases.find(c => c.startIndex === i);
        if (firstCase && firstCase.startIndex === i) {
          out.push(`switch (${b.expression}) {`);
          out.push(`case ${firstCase.value}:`);
        } else if (caseAt) out.push(`case ${caseAt.value}:`);
      }
      if (b.type === 'if' && b.elseRange && b.elseRange.startIndex === i) out.push('} else {');
    }
    return out;
  }
  
  private getBlockCloseLines(blocks: ExportBlock[], i: number): string[] {
    const out: string[] = [];
    for (const b of blocks) {
      if (b.type === 'if') {
        if (b.elseRange && b.elseRange.endIndex === i) out.push('}');
        else if (!b.elseRange && b.endIndex === i) out.push('}');
      } else if (b.type === 'for' && b.endIndex === i) out.push('}');
      else if (b.type === 'while' && b.endIndex === i) out.push('}');
      else if (b.type === 'switch') {
        const caseEnd = b.cases.find(c => c.endIndex === i);
        if (caseEnd) {
          out.push('break;');
          const lastCase = b.cases[b.cases.length - 1];
          if (lastCase && lastCase.endIndex === i) out.push('}');
        }
      }
    }
    return out.reverse();
  }
  
  private capitalizeTestName(name: string): string {
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  private csKey(key: string): string {
    return CS_KEYS[key] ?? `"${this.escapeString(key)}"`;
  }

  private generateKeyPressCode(action: KeyPressAction): string {
    const loc = () => this.getSeleniumLocatorCSharp(action);
    const keyConst = this.csKey(action.key);
    const hasLocator = !!(action.idSelector || action.xpath || action.selector);
    const mods = (action.modifiers ?? []).map(m => CS_MODIFIERS[m]).filter(Boolean);

    if (mods.length > 0) {
      const downs = mods.map(m => `.KeyDown(${m})`).join('');
      const ups = mods.map(m => `.KeyUp(${m})`).join('');
      return `new Actions(driver)${downs}.SendKeys(${keyConst})${ups}.Perform();`;
    }
    if (hasLocator) {
      return `driver.FindElement(${loc()}).SendKeys(${keyConst});`;
    }
    return `new Actions(driver).SendKeys(${keyConst}).Perform();`;
  }
  
  private generateActionCode(action: Action): string {
    const loc = () => this.getSeleniumLocatorCSharp(action);
    switch (action.type) {
      case 'navigate':
        return `driver.Navigate().GoToUrl("${this.escapeString(action.url)}");`;
        
      case 'click':
        return `driver.FindElement(${loc()}).Click();`;
        
      case 'doubleClick':
        return [
          `var element = driver.FindElement(${loc()});`,
          `new Actions(driver).DoubleClick(element).Perform();`
        ].join('\n');
        
      case 'rightClick':
        return [
          `var element = driver.FindElement(${loc()});`,
          `new Actions(driver).ContextClick(element).Perform();`
        ].join('\n');
        
      case 'type':
        return [
          `driver.FindElement(${loc()}).Clear();`,
          `driver.FindElement(${loc()}).SendKeys("${this.escapeString(action.value)}");`
        ].join('\n');

      case 'keypress':
        return this.generateKeyPressCode(action);

      case 'check':
        return [
          `if (driver.FindElement(${loc()}).Selected != ${action.checked ? 'true' : 'false'})`,
          `{`,
          `    driver.FindElement(${loc()}).Click();`,
          `}`
        ].join('\n');

      case 'upload':
        return [
          `// TODO: replace with absolute path(s) to the file(s) to upload`,
          `driver.FindElement(${loc()}).SendKeys("${this.escapeString(action.files.map(f => '/path/to/' + f).join('\\n'))}");`
        ].join('\n');
        
      case 'select':
        return [
          `var select = new SelectElement(driver.FindElement(${loc()}));`,
          `select.SelectByValue("${this.escapeString(action.value)}");`
        ].join('\n');
        
      case 'hover':
        return [
          `var element = driver.FindElement(${loc()});`,
          `new Actions(driver).MoveToElement(element).Perform();`
        ].join('\n');
        
      case 'scroll':
        return `((IJavaScriptExecutor)driver).ExecuteScript("window.scrollTo(${action.scrollX}, ${action.scrollY})");`;
        
      case 'submit':
        return `driver.FindElement(${loc()}).Submit();`;
        
      case 'assert':
        return this.generateAssertionCode(action);
        
      case 'wait':
        if (action.waitType === 'time' && action.duration) {
          return `Thread.Sleep(${action.duration});`;
        } else if (action.waitType === 'element') {
          return `wait.Until(SeleniumExtras.WaitHelpers.ExpectedConditions.ElementExists(${loc()}));`;
        }
        return '';

      case 'extract': {
        const ext = action as import('@/types/actions').ExtractAction;
        const varName = this.sanitizeVariableName(ext.variableName);
        if (ext.extractType === 'text') {
          return `var ${varName} = driver.FindElement(${loc()}).Text.Trim();`;
        }
        if (ext.extractType === 'attribute' && ext.attribute) {
          return `var ${varName} = driver.FindElement(${loc()}).GetAttribute("${this.escapeString(ext.attribute)}");`;
        }
        if (ext.extractType === 'value') {
          return `var ${varName} = driver.FindElement(${loc()}).GetAttribute("value");`;
        }
        return `var ${varName} = driver.FindElement(${loc()}).Text.Trim();`;
      }
    }
    
    // This should never be reached due to exhaustive switch
    const _exhaustiveCheck: never = action;
    return `// Unsupported action: ${(_exhaustiveCheck as Action).type}`;
  }
  
  private generateAssertionCode(action: Action): string {
    if (action.type !== 'assert') return '';
    const loc = this.getSeleniumLocatorCSharp(action);
    switch (action.assertionType) {
      case 'text':
        if (action.operator === 'contains') {
          return `System.Diagnostics.Debug.Assert(driver.FindElement(${loc}).Text.Contains("${this.escapeString(String(action.expected))}"));`;
        }
        return `System.Diagnostics.Debug.Assert(driver.FindElement(${loc}).Text == "${this.escapeString(String(action.expected))}");`;
        
      case 'visibility':
        if (action.expected) {
          return `System.Diagnostics.Debug.Assert(driver.FindElement(${loc}).Displayed);`;
        }
        return `System.Diagnostics.Debug.Assert(!driver.FindElement(${loc}).Displayed);`;
        
      case 'attribute':
        if (action.attribute) {
          return `System.Diagnostics.Debug.Assert(driver.FindElement(${loc}).GetAttribute("${action.attribute}") == "${this.escapeString(String(action.expected))}");`;
        }
        return '';
        
      case 'count':
        return `System.Diagnostics.Debug.Assert(driver.FindElements(${loc}).Count == ${action.expected});`;
        
      case 'url':
        if (action.operator === 'contains') {
          return `System.Diagnostics.Debug.Assert(driver.Url.Contains("${this.escapeString(String(action.expected))}"));`;
        }
        return `System.Diagnostics.Debug.Assert(driver.Url == "${this.escapeString(String(action.expected))}");`;
        
      case 'value':
        return `System.Diagnostics.Debug.Assert(driver.FindElement(${loc}).GetAttribute("value") == "${this.escapeString(String(action.expected))}");`;
        
      default:
        return `// Unsupported assertion: ${action.assertionType}`;
    }
  }
}
