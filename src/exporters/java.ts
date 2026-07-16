/**
 * Java (Selenium) exporter
 * Generates Selenium Java test code from recorded actions
 */

import { BaseExporter } from './base';
import type { Action, ExportBlock, KeyPressAction, Test } from '@/types/actions';

const INDENT = '    ';

function indent(level: number, line: string): string {
  return INDENT.repeat(level) + line;
}

const JAVA_KEYS: Record<string, string> = {
  Enter: 'Keys.ENTER',
  Escape: 'Keys.ESCAPE',
  Tab: 'Keys.TAB',
  Backspace: 'Keys.BACK_SPACE',
  Delete: 'Keys.DELETE',
  ArrowUp: 'Keys.ARROW_UP',
  ArrowDown: 'Keys.ARROW_DOWN',
  ArrowLeft: 'Keys.ARROW_LEFT',
  ArrowRight: 'Keys.ARROW_RIGHT',
  Home: 'Keys.HOME',
  End: 'Keys.END',
  PageUp: 'Keys.PAGE_UP',
  PageDown: 'Keys.PAGE_DOWN'
};

const JAVA_MODIFIERS: Record<string, string> = {
  Control: 'Keys.CONTROL',
  Shift: 'Keys.SHIFT',
  Alt: 'Keys.ALT',
  Meta: 'Keys.META'
};

export class JavaExporter extends BaseExporter {
  getFileExtension(): string {
    return 'java';
  }
  
  getLanguageName(): string {
    return 'Java';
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
    lines.push('import org.openqa.selenium.By;');
    lines.push('import org.openqa.selenium.Keys;');
    lines.push('import org.openqa.selenium.WebDriver;');
    lines.push('import org.openqa.selenium.WebElement;');
    lines.push('import org.openqa.selenium.chrome.ChromeDriver;');
    lines.push('import org.openqa.selenium.support.ui.Select;');
    lines.push('import org.openqa.selenium.support.ui.WebDriverWait;');
    lines.push('import org.openqa.selenium.support.ui.ExpectedConditions;');
    lines.push('import org.openqa.selenium.interactions.Actions;');
    lines.push('import org.openqa.selenium.JavascriptExecutor;');
    lines.push('import java.time.Duration;');
    lines.push('');
    lines.push(`public class ${className}Test {`);
    lines.push('    ');
    lines.push('    public static void main(String[] args) {');
    lines.push('        WebDriver driver = new ChromeDriver();');
    lines.push('        WebDriverWait wait = new WebDriverWait(driver, Duration.ofSeconds(10));');
    lines.push('        ');
    lines.push('        try {');
    
    const blocks = test.exportBlocks ?? [];
    let level = 3;
    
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
    
    lines.push('            ');
    lines.push('        } finally {');
    lines.push('            driver.quit();');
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

  private javaKey(key: string): string {
    return JAVA_KEYS[key] ?? `"${this.escapeString(key)}"`;
  }

  private generateKeyPressCode(action: KeyPressAction): string {
    const loc = () => this.getSeleniumLocatorJava(action);
    const keyConst = this.javaKey(action.key);
    const hasLocator = !!(action.idSelector || action.xpath || action.selector);
    const mods = (action.modifiers ?? []).map(m => JAVA_MODIFIERS[m]).filter(Boolean);

    if (mods.length > 0) {
      const downs = mods.map(m => `.keyDown(${m})`).join('');
      const ups = mods.map(m => `.keyUp(${m})`).join('');
      return `new Actions(driver)${downs}.sendKeys(${keyConst})${ups}.perform();`;
    }
    if (hasLocator) {
      return `driver.findElement(${loc()}).sendKeys(${keyConst});`;
    }
    return `new Actions(driver).sendKeys(${keyConst}).perform();`;
  }
  
  private generateActionCode(action: Action): string {
    const loc = () => this.getSeleniumLocatorJava(action);
    switch (action.type) {
      case 'navigate':
        return `driver.get("${this.escapeString(action.url)}");`;
        
      case 'click':
        return `driver.findElement(${loc()}).click();`;
        
      case 'doubleClick':
        return [
          `WebElement element = driver.findElement(${loc()});`,
          `new Actions(driver).doubleClick(element).perform();`
        ].join('\n');
        
      case 'rightClick':
        return [
          `WebElement element = driver.findElement(${loc()});`,
          `new Actions(driver).contextClick(element).perform();`
        ].join('\n');
        
      case 'type':
        return [
          `driver.findElement(${loc()}).clear();`,
          `driver.findElement(${loc()}).sendKeys("${this.escapeString(action.value)}");`
        ].join('\n');

      case 'keypress':
        return this.generateKeyPressCode(action);

      case 'check':
        return [
          `if (driver.findElement(${loc()}).isSelected() != ${action.checked ? 'true' : 'false'}) {`,
          `    driver.findElement(${loc()}).click();`,
          `}`
        ].join('\n');

      case 'upload':
        return [
          `// TODO: replace with absolute path(s) to the file(s) to upload`,
          `driver.findElement(${loc()}).sendKeys("${this.escapeString(action.files.map(f => '/path/to/' + f).join('\\n'))}");`
        ].join('\n');
        
      case 'select':
        return [
          `Select select = new Select(driver.findElement(${loc()}));`,
          `select.selectByValue("${this.escapeString(action.value)}");`
        ].join('\n');
        
      case 'hover':
        return [
          `WebElement element = driver.findElement(${loc()});`,
          `new Actions(driver).moveToElement(element).perform();`
        ].join('\n');
        
      case 'scroll':
        return `((JavascriptExecutor) driver).executeScript("window.scrollTo(${action.scrollX}, ${action.scrollY})");`;
        
      case 'submit':
        return `driver.findElement(${loc()}).submit();`;
        
      case 'assert':
        return this.generateAssertionCode(action);
        
      case 'wait':
        if (action.waitType === 'time' && action.duration) {
          return `Thread.sleep(${action.duration});`;
        } else if (action.waitType === 'element') {
          return `wait.until(ExpectedConditions.presenceOfElementLocated(${loc()}));`;
        }
        return '';

      case 'extract': {
        const ext = action as import('@/types/actions').ExtractAction;
        const varName = this.sanitizeVariableName(ext.variableName);
        if (ext.extractType === 'text') {
          return `String ${varName} = driver.findElement(${loc()}).getText().trim();`;
        }
        if (ext.extractType === 'attribute' && ext.attribute) {
          return `String ${varName} = driver.findElement(${loc()}).getAttribute("${this.escapeString(ext.attribute)}");`;
        }
        if (ext.extractType === 'value') {
          return `String ${varName} = driver.findElement(${loc()}).getAttribute("value");`;
        }
        return `String ${varName} = driver.findElement(${loc()}).getText().trim();`;
      }
    }
    
    // This should never be reached due to exhaustive switch
    const _exhaustiveCheck: never = action;
    return `// Unsupported action: ${(_exhaustiveCheck as Action).type}`;
  }
  
  private generateAssertionCode(action: Action): string {
    if (action.type !== 'assert') return '';
    const loc = this.getSeleniumLocatorJava(action);
    switch (action.assertionType) {
      case 'text':
        if (action.operator === 'contains') {
          return `assert driver.findElement(${loc}).getText().contains("${this.escapeString(String(action.expected))}");`;
        }
        return `assert driver.findElement(${loc}).getText().equals("${this.escapeString(String(action.expected))}");`;
        
      case 'visibility':
        if (action.expected) {
          return `assert driver.findElement(${loc}).isDisplayed();`;
        }
        return `assert !driver.findElement(${loc}).isDisplayed();`;
        
      case 'attribute':
        if (action.attribute) {
          return `assert driver.findElement(${loc}).getAttribute("${action.attribute}").equals("${this.escapeString(String(action.expected))}");`;
        }
        return '';
        
      case 'count':
        return `assert driver.findElements(${loc}).size() == ${action.expected};`;
        
      case 'url':
        if (action.operator === 'contains') {
          return `assert driver.getCurrentUrl().contains("${this.escapeString(String(action.expected))}");`;
        }
        return `assert driver.getCurrentUrl().equals("${this.escapeString(String(action.expected))}");`;
        
      case 'value':
        return `assert driver.findElement(${loc}).getAttribute("value").equals("${this.escapeString(String(action.expected))}");`;
        
      default:
        return `// Unsupported assertion: ${action.assertionType}`;
    }
  }
}
