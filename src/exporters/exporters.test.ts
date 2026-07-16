import { describe, it, expect } from 'vitest';
import { getExporter, getAvailableExporters } from './index';
import type { Test } from '@/types/actions';

const sample: Test = {
  id: 't1',
  name: 'Login flow',
  createdAt: 0,
  updatedAt: 0,
  actions: [
    { id: '1', type: 'navigate', timestamp: 0, selector: '', description: '', url: 'https://example.com/login' },
    { id: '2', type: 'type', timestamp: 0, selector: '#email', description: '', value: 'a@b.com', inputType: 'email', role: 'textbox', accessibleName: 'Email' },
    { id: '3', type: 'type', timestamp: 0, selector: '#pw', description: '', value: 'secret', inputType: 'password' },
    { id: '4', type: 'check', timestamp: 0, selector: '#remember', description: '', checked: true, inputType: 'checkbox', role: 'checkbox', accessibleName: 'Remember me' },
    { id: '5', type: 'keypress', timestamp: 0, selector: '#pw', description: '', key: 'Enter' },
    { id: '6', type: 'click', timestamp: 0, selector: 'button.login', description: '', coordinates: { x: 0, y: 0 }, tagName: 'button', role: 'button', accessibleName: 'Log in' },
    { id: '7', type: 'upload', timestamp: 0, selector: '#file', description: '', files: ['resume.pdf'] },
    { id: '8', type: 'assert', timestamp: 0, selector: '', description: '', assertionType: 'url', expected: 'https://example.com/dashboard', operator: 'contains' }
  ]
};

describe('exporter registry', () => {
  it('exposes all targets and can instantiate each', () => {
    const ids = getAvailableExporters().map(e => e.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'javascript', 'playwright-pom', 'python', 'java', 'csharp', 'ruby', 'cypress', 'webdriverio', 'robot'
      ])
    );
    for (const id of ids) {
      expect(() => getExporter(id).export(sample)).not.toThrow();
    }
  });

  it('throws for an unknown language', () => {
    expect(() => getExporter('cobol')).toThrow();
  });
});

describe('Playwright exporter (modern API)', () => {
  const code = getExporter('javascript').export(sample);

  it('uses role-based and locator APIs, not legacy string API', () => {
    expect(code).toContain("page.getByRole('textbox', { name: 'Email' })");
    expect(code).toContain("page.getByRole('button', { name: 'Log in' }).click()");
    expect(code).toContain(".fill('a@b.com')");
    expect(code).not.toContain('await page.click(');
    expect(code).not.toContain('waitForNavigation');
  });

  it('supports check, keypress and file upload', () => {
    expect(code).toContain('.check()');
    expect(code).toContain(".press('Enter')");
    expect(code).toContain('setInputFiles');
  });

  it('escapes regex specials in a URL-contains assertion', () => {
    expect(code).toContain('toHaveURL(/https:\\/\\/example\\.com\\/dashboard/)');
  });
});

describe('Python (Selenium) exporter', () => {
  const code = getExporter('python').export(sample);

  it('imports Keys and clears fields before typing', () => {
    expect(code).toContain('from selenium.webdriver.common.keys import Keys');
    expect(code).toContain('.clear()');
    expect(code).toContain(".send_keys('a@b.com')");
  });

  it('emits key press, checkbox and url-contains assertion', () => {
    expect(code).toContain('send_keys(Keys.ENTER)');
    expect(code).toContain('is_selected()');
    expect(code).toContain("in driver.current_url");
  });
});

describe('additional targets', () => {
  it('Cypress emits cy commands', () => {
    const code = getExporter('cypress').export(sample);
    expect(code).toContain("cy.visit('https://example.com/login')");
    expect(code).toContain(".clear().type('a@b.com')");
    expect(code).toContain("type('{enter}')");
    expect(code).toContain("cy.url().should('include'");
  });

  it('WebdriverIO emits async browser/element calls', () => {
    const code = getExporter('webdriverio').export(sample);
    expect(code).toContain("await browser.url('https://example.com/login')");
    expect(code).toContain(".setValue('a@b.com')");
    expect(code).toContain("browser.keys(['Enter'])");
  });

  it('Robot Framework emits SeleniumLibrary keywords', () => {
    const code = getExporter('robot').export(sample);
    expect(code).toContain('Library    SeleniumLibrary');
    expect(code).toContain('Open Browser');
    expect(code).toContain('Input Text');
    expect(code).toContain('Press Keys');
  });

  it('Playwright POM emits a page-object class and a spec', () => {
    const code = getExporter('playwright-pom').export(sample);
    expect(code).toMatch(/class \w*Page/);
    expect(code).toContain('async run()');
    expect(code).toContain('module.exports');
    expect(code).toContain("require('@playwright/test')");
  });
});

describe('shadow/iframe annotations', () => {
  it('adds a TODO note for shadow-DOM actions in Selenium output', () => {
    const shadowTest: Test = {
      ...sample,
      actions: [
        { id: 's', type: 'click', timestamp: 0, selector: 'button', description: '', coordinates: { x: 0, y: 0 }, tagName: 'button', shadowPath: ['my-widget', 'button.ok'] }
      ]
    };
    const code = getExporter('python').export(shadowTest);
    expect(code).toContain('shadow DOM');
  });

  it('wraps iframe actions in frameLocator for Playwright', () => {
    const frameTest: Test = {
      ...sample,
      actions: [
        { id: 'f', type: 'click', timestamp: 0, selector: 'button', description: '', coordinates: { x: 0, y: 0 }, tagName: 'button', framePath: ['iframe#checkout'] }
      ]
    };
    const code = getExporter('javascript').export(frameTest);
    expect(code).toContain("frameLocator('iframe#checkout')");
  });
});
