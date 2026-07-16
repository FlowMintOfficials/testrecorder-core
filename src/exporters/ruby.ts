/**
 * Ruby (Selenium) exporter
 * Generates Selenium Ruby test code from recorded actions
 */

import { BaseExporter } from './base';
import type { Action, ExportBlock, KeyPressAction, Test } from '@/types/actions';

const INDENT = '  ';

function indent(level: number, line: string): string {
  return INDENT.repeat(level) + line;
}

const RB_KEYS: Record<string, string> = {
  Enter: ':enter',
  Escape: ':escape',
  Tab: ':tab',
  Backspace: ':backspace',
  Delete: ':delete',
  ArrowUp: ':arrow_up',
  ArrowDown: ':arrow_down',
  ArrowLeft: ':arrow_left',
  ArrowRight: ':arrow_right',
  Home: ':home',
  End: ':end',
  PageUp: ':page_up',
  PageDown: ':page_down'
};

const RB_MODIFIERS: Record<string, string> = {
  Control: ':control',
  Shift: ':shift',
  Alt: ':alt',
  Meta: ':meta'
};

export class RubyExporter extends BaseExporter {
  getFileExtension(): string {
    return 'rb';
  }
  
  getLanguageName(): string {
    return 'Ruby';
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
    lines.push("require 'selenium-webdriver'");
    lines.push('');
    lines.push('# Setup');
    lines.push('driver = Selenium::WebDriver.for :chrome');
    lines.push('wait = Selenium::WebDriver::Wait.new(timeout: 10)');
    lines.push('');
    lines.push('begin');
    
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
        withNote.split('\n').forEach(line => {
          lines.push(indent(level, line));
        });
      }
      const closers = this.getBlockCloseLines(blocks, i);
      for (const _ of closers) {
        level--;
      }
    }
    
    lines.push('');
    lines.push('ensure');
    lines.push('  # Cleanup');
    lines.push('  driver.quit');
    lines.push('end');
    
    return lines.join('\n');
  }
  
  private getBlockOpenLines(blocks: ExportBlock[], i: number): string[] {
    const out: string[] = [];
    for (const b of blocks) {
      if (b.type === 'if' && b.startIndex === i) out.push(`if ${b.condition}`);
      else if (b.type === 'for' && b.startIndex === i) {
        const stepPart = b.step != null && b.step !== '' ? `.step(${b.step})` : '';
        out.push(`(${b.from}...${b.to})${stepPart}.each do |${b.variable}|`);
      } else if (b.type === 'while' && b.startIndex === i) out.push(`while ${b.condition}`);
      else if (b.type === 'switch') {
        const firstCase = b.cases[0];
        const caseAt = b.cases.find(c => c.startIndex === i);
        if (firstCase && firstCase.startIndex === i) out.push(`case ${b.expression}`);
        if (firstCase && firstCase.startIndex === i) out.push(`when ${firstCase.value}`);
        else if (caseAt) out.push(`when ${caseAt.value}`);
      }
      if (b.type === 'if' && b.elseRange && b.elseRange.startIndex === i) out.push('else');
    }
    return out;
  }
  
  private getBlockCloseLines(blocks: ExportBlock[], i: number): string[] {
    const out: string[] = [];
    for (const b of blocks) {
      if (b.type === 'if') {
        if (b.elseRange && b.elseRange.endIndex === i) out.push('end');
        else if (!b.elseRange && b.endIndex === i) out.push('end');
      } else if (b.type === 'for' && b.endIndex === i) out.push('end');
      else if (b.type === 'while' && b.endIndex === i) out.push('end');
      else if (b.type === 'switch') {
        const caseEnd = b.cases.find(c => c.endIndex === i);
        if (caseEnd) {
          const lastCase = b.cases[b.cases.length - 1];
          if (lastCase && lastCase.endIndex === i) out.push('end');
        }
      }
    }
    return out.reverse();
  }
  
  private rbKey(key: string): string {
    return RB_KEYS[key] ?? `'${this.escapeString(key)}'`;
  }

  private generateKeyPressCode(action: KeyPressAction): string {
    const loc = () => this.getSeleniumLocatorRuby(action);
    const keyConst = this.rbKey(action.key);
    const hasLocator = !!(action.idSelector || action.xpath || action.selector);
    const mods = (action.modifiers ?? []).map(m => RB_MODIFIERS[m]).filter(Boolean);

    if (mods.length > 0) {
      const downs = mods.map(m => `.key_down(${m})`).join('');
      const ups = mods.map(m => `.key_up(${m})`).join('');
      return `driver.action${downs}.send_keys(${keyConst})${ups}.perform`;
    }
    if (hasLocator) {
      return `driver.find_element(${loc()}).send_keys(${keyConst})`;
    }
    return `driver.action.send_keys(${keyConst}).perform`;
  }

  private generateActionCode(action: Action): string {
    const loc = () => this.getSeleniumLocatorRuby(action);
    switch (action.type) {
      case 'navigate':
        return `driver.get '${this.escapeString(action.url)}'`;
        
      case 'click':
        return `driver.find_element(${loc()}).click`;
        
      case 'doubleClick':
        return [
          `element = driver.find_element(${loc()})`,
          `driver.action.double_click(element).perform`
        ].join('\n');
        
      case 'rightClick':
        return [
          `element = driver.find_element(${loc()})`,
          `driver.action.context_click(element).perform`
        ].join('\n');
        
      case 'type': {
        const el = `driver.find_element(${loc()})`;
        return [
          `${el}.clear`,
          `${el}.send_keys '${this.escapeString(action.value)}'`
        ].join('\n');
      }

      case 'keypress':
        return this.generateKeyPressCode(action);

      case 'check': {
        const el = `driver.find_element(${loc()})`;
        return [
          `element = ${el}`,
          `element.click if element.selected? != ${action.checked ? 'true' : 'false'}`
        ].join('\n');
      }

      case 'upload':
        return [
          `# TODO: replace with absolute path(s) to the file(s) to upload`,
          `driver.find_element(${loc()}).send_keys '${this.escapeString(action.files.map(f => '/path/to/' + f).join('\\n'))}'`
        ].join('\n');
        
      case 'select':
        return [
          `select = Selenium::WebDriver::Support::Select.new(driver.find_element(${loc()}))`,
          `select.select_by(:value, '${this.escapeString(action.value)}')`
        ].join('\n');
        
      case 'hover':
        return [
          `element = driver.find_element(${loc()})`,
          `driver.action.move_to(element).perform`
        ].join('\n');
        
      case 'scroll':
        return `driver.execute_script 'window.scrollTo(${action.scrollX}, ${action.scrollY})'`;
        
      case 'submit':
        return `driver.find_element(${loc()}).submit`;
        
      case 'assert':
        return this.generateAssertionCode(action);
        
      case 'wait':
        if (action.waitType === 'time' && action.duration) {
          return `sleep ${action.duration / 1000}`;
        } else if (action.waitType === 'element') {
          return `wait.until { driver.find_element(${loc()}) }`;
        }
        return '';

      case 'extract': {
        const ext = action as import('@/types/actions').ExtractAction;
        const varName = this.sanitizeVariableName(ext.variableName);
        if (ext.extractType === 'text') {
          return `${varName} = driver.find_element(${loc()}).text.to_s.strip`;
        }
        if (ext.extractType === 'attribute' && ext.attribute) {
          return `${varName} = driver.find_element(${loc()}).attribute('${this.escapeString(ext.attribute)}').to_s`;
        }
        if (ext.extractType === 'value') {
          return `${varName} = driver.find_element(${loc()}).attribute('value').to_s`;
        }
        return `${varName} = driver.find_element(${loc()}).text.to_s.strip`;
      }
    }
    
    // This should never be reached due to exhaustive switch
    const _exhaustiveCheck: never = action;
    return `# Unsupported action: ${(_exhaustiveCheck as Action).type}`;
  }
  
  private generateAssertionCode(action: Action): string {
    if (action.type !== 'assert') return '';
    const loc = this.getSeleniumLocatorRuby(action);
    switch (action.assertionType) {
      case 'text':
        if (action.operator === 'contains') {
          return `raise unless driver.find_element(${loc}).text.include? '${this.escapeString(String(action.expected))}'`;
        }
        return `raise unless driver.find_element(${loc}).text == '${this.escapeString(String(action.expected))}'`;
        
      case 'visibility':
        if (action.expected) {
          return `raise unless driver.find_element(${loc}).displayed?`;
        }
        return `raise if driver.find_element(${loc}).displayed?`;
        
      case 'attribute':
        if (action.attribute) {
          return `raise unless driver.find_element(${loc}).attribute('${action.attribute}') == '${this.escapeString(String(action.expected))}'`;
        }
        return '';
        
      case 'count':
        return `raise unless driver.find_elements(${loc}).length == ${action.expected}`;
        
      case 'url':
        if (action.operator === 'contains') {
          return `raise unless driver.current_url.include? '${this.escapeString(String(action.expected))}'`;
        }
        return `raise unless driver.current_url == '${this.escapeString(String(action.expected))}'`;
        
      case 'value':
        return `raise unless driver.find_element(${loc}).attribute('value') == '${this.escapeString(String(action.expected))}'`;
        
      default:
        return `# Unsupported assertion: ${action.assertionType}`;
    }
  }
}
