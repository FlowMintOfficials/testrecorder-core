/**
 * Python (Selenium) exporter
 * Generates Selenium Python test code from recorded actions
 */

import { BaseExporter } from './base';
import type { Action, ExportBlock, KeyPressAction, Test } from '@/types/actions';

const INDENT = '    ';

function indent(level: number, line: string): string {
  return INDENT.repeat(level) + line;
}

/** Named-key -> Selenium Python Keys.* constant. */
const PY_KEYS: Record<string, string> = {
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

const PY_MODIFIERS: Record<string, string> = {
  Control: 'Keys.CONTROL',
  Shift: 'Keys.SHIFT',
  Alt: 'Keys.ALT',
  Meta: 'Keys.COMMAND'
};

export class PythonExporter extends BaseExporter {
  getFileExtension(): string {
    return 'py';
  }
  
  getLanguageName(): string {
    return 'Python';
  }
  
  getFrameworkName(): string {
    return 'Selenium';
  }
  
  protected generateComment(text: string): string {
    return `# ${text}`;
  }
  
  export(test: Test): string {
    const lines: string[] = [];
    
    lines.push(this.generateHeader(test));
    lines.push('from selenium import webdriver');
    lines.push('from selenium.webdriver.common.by import By');
    lines.push('from selenium.webdriver.common.keys import Keys');
    lines.push('from selenium.webdriver.support.ui import WebDriverWait');
    lines.push('from selenium.webdriver.support import expected_conditions as EC');
    lines.push('from selenium.webdriver.common.action_chains import ActionChains');
    lines.push('from selenium.webdriver.support.select import Select');
    lines.push('import time');
    lines.push('');
    lines.push('# Setup');
    lines.push('driver = webdriver.Chrome()');
    lines.push('wait = WebDriverWait(driver, 10)');
    lines.push('');
    lines.push('try:');
    
    const blocks = test.exportBlocks ?? [];
    let level = 1;
    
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
        withNote.split('\n').forEach(line => lines.push(indent(level, line)));
      }
      const closers = this.getBlockCloseLines(blocks, i);
      for (const _ of closers) {
        level--;
      }
    }
    
    lines.push('');
    lines.push('finally:');
    lines.push('    # Cleanup');
    lines.push('    driver.quit()');
    
    return lines.join('\n');
  }
  
  private getBlockOpenLines(blocks: ExportBlock[], i: number): string[] {
    const out: string[] = [];
    for (const b of blocks) {
      if (b.type === 'if' && b.startIndex === i) {
        out.push(`if ${b.condition}:`);
      } else if (b.type === 'for' && b.startIndex === i) {
        const stepPart = b.step != null && b.step !== '' ? `, ${b.step}` : '';
        out.push(`for ${b.variable} in range(${b.from}, ${b.to}${stepPart}):`);
      } else if (b.type === 'while' && b.startIndex === i) {
        out.push(`while ${b.condition}:`);
      } else if (b.type === 'switch') {
        const firstCase = b.cases[0];
        const caseAt = b.cases.find(c => c.startIndex === i);
        if (firstCase && firstCase.startIndex === i) {
          out.push(`if ${b.expression} == ${firstCase.value}:`);
        } else if (caseAt) {
          out.push(`elif ${b.expression} == ${caseAt.value}:`);
        }
      }
      if (b.type === 'if' && b.elseRange && b.elseRange.startIndex === i) {
        out.push('else:');
      }
    }
    return out;
  }
  
  private getBlockCloseLines(blocks: ExportBlock[], i: number): string[] {
    const out: string[] = [];
    for (const b of blocks) {
      if (b.type === 'if') {
        if (b.elseRange && b.elseRange.endIndex === i) out.push('');
        else if (!b.elseRange && b.endIndex === i) out.push('');
      } else if (b.type === 'for' && b.endIndex === i) out.push('');
      else if (b.type === 'while' && b.endIndex === i) out.push('');
      else if (b.type === 'switch') {
        const caseEnd = b.cases.find(c => c.endIndex === i);
        if (caseEnd) out.push('');
      }
    }
    return out.reverse();
  }
  
  private getLocator(action: Action): string {
    return this.getSeleniumLocatorPython(action);
  }

  private pyKey(key: string): string {
    return PY_KEYS[key] ?? `'${this.escapeString(key)}'`;
  }

  private generateKeyPressCode(action: KeyPressAction): string {
    const keyConst = this.pyKey(action.key);
    const hasLocator = !!(action.idSelector || action.xpath || action.selector);
    const mods = (action.modifiers ?? []).map(m => PY_MODIFIERS[m]).filter(Boolean);

    if (mods.length > 0) {
      const downs = mods.map(m => `.key_down(${m})`).join('');
      const ups = mods.map(m => `.key_up(${m})`).join('');
      return `ActionChains(driver)${downs}.send_keys(${keyConst})${ups}.perform()`;
    }
    if (hasLocator) {
      return `driver.find_element(${this.getLocator(action)}).send_keys(${keyConst})`;
    }
    return `ActionChains(driver).send_keys(${keyConst}).perform()`;
  }

  private generateActionCode(action: Action): string {
    switch (action.type) {
      case 'navigate':
        return `driver.get('${this.escapeString(action.url)}')`;
        
      case 'click':
        return `driver.find_element(${this.getLocator(action)}).click()`;
        
      case 'doubleClick':
        return [
          `element = driver.find_element(${this.getLocator(action)})`,
          `ActionChains(driver).double_click(element).perform()`
        ].join('\n');
        
      case 'rightClick':
        return [
          `element = driver.find_element(${this.getLocator(action)})`,
          `ActionChains(driver).context_click(element).perform()`
        ].join('\n');
        
      case 'type': {
        const el = `driver.find_element(${this.getLocator(action)})`;
        return [
          `${el}.clear()`,
          `${el}.send_keys('${this.escapeString(action.value)}')`
        ].join('\n');
      }

      case 'keypress':
        return this.generateKeyPressCode(action);

      case 'check': {
        const el = `driver.find_element(${this.getLocator(action)})`;
        return [
          `checkbox = ${el}`,
          `if checkbox.is_selected() != ${action.checked ? 'True' : 'False'}:`,
          `    checkbox.click()`
        ].join('\n');
      }

      case 'upload': {
        const paths = action.files.map(f => `/path/to/${f}`).join('\\n');
        return [
          `# TODO: replace with absolute path(s) to the file(s) to upload`,
          `driver.find_element(${this.getLocator(action)}).send_keys('${this.escapeString(paths)}')`
        ].join('\n');
      }
        
      case 'select':
        return [
          `select = Select(driver.find_element(${this.getLocator(action)}))`,
          `select.select_by_value('${this.escapeString(action.value)}')`
        ].join('\n');
        
      case 'hover':
        return [
          `element = driver.find_element(${this.getLocator(action)})`,
          `ActionChains(driver).move_to_element(element).perform()`
        ].join('\n');
        
      case 'scroll':
        return `driver.execute_script('window.scrollTo(${action.scrollX}, ${action.scrollY})')`;
        
      case 'submit':
        return `driver.find_element(${this.getLocator(action)}).submit()`;
        
      case 'assert':
        return this.generateAssertionCode(action);
        
      case 'wait':
        if (action.waitType === 'time' && action.duration) {
          return `time.sleep(${action.duration / 1000})`;
        } else if (action.waitType === 'element') {
          return `wait.until(EC.presence_of_element_located((${this.getLocator(action)})))`;
        }
        return '';

      case 'extract': {
        const ext = action as import('@/types/actions').ExtractAction;
        const loc = this.getLocator(action);
        const varName = this.sanitizeVariableName(ext.variableName);
        const el = `driver.find_element(${loc})`;
        if (ext.extractType === 'text') {
          return `${varName} = (${el}.text or '').strip()`;
        }
        if (ext.extractType === 'attribute' && ext.attribute) {
          return `${varName} = (${el}.get_attribute('${this.escapeString(ext.attribute)}') or '')`;
        }
        if (ext.extractType === 'value') {
          return `${varName} = (${el}.get_attribute('value') or '')`;
        }
        return `${varName} = (${el}.text or '').strip()`;
      }
    }
    
    // This should never be reached due to exhaustive switch
    const _exhaustiveCheck: never = action;
    return `# Unsupported action: ${(_exhaustiveCheck as Action).type}`;
  }
  
  private generateAssertionCode(action: Action): string {
    if (action.type !== 'assert') return '';
    
    const loc = this.getLocator(action);
    
    switch (action.assertionType) {
      case 'text':
        if (action.operator === 'contains') {
          return `assert '${this.escapeString(String(action.expected))}' in driver.find_element(${loc}).text`;
        }
        return `assert driver.find_element(${loc}).text == '${this.escapeString(String(action.expected))}'`;
        
      case 'visibility':
        if (action.expected) {
          return `assert driver.find_element(${loc}).is_displayed()`;
        }
        return `assert not driver.find_element(${loc}).is_displayed()`;
        
      case 'attribute':
        if (action.attribute) {
          return `assert driver.find_element(${loc}).get_attribute('${action.attribute}') == '${this.escapeString(String(action.expected))}'`;
        }
        return '';
        
      case 'count':
        return `assert len(driver.find_elements(${loc})) == ${action.expected}`;
        
      case 'url':
        if (action.operator === 'contains') {
          return `assert '${this.escapeString(String(action.expected))}' in driver.current_url`;
        }
        return `assert driver.current_url == '${this.escapeString(String(action.expected))}'`;
        
      case 'value':
        return `assert driver.find_element(${loc}).get_attribute('value') == '${this.escapeString(String(action.expected))}'`;
        
      default:
        return `# Unsupported assertion: ${action.assertionType}`;
    }
  }
}
