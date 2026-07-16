import { describe, it, expect, beforeEach } from 'vitest';
import { generateSelector, getAllLocators, validateSelector } from './selectorGenerator';

describe('generateSelector', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('prefers a test id when present', () => {
    document.body.innerHTML = `<button data-testid="save-btn">Save</button>`;
    const el = document.querySelector('[data-testid="save-btn"]')!;
    const sel = generateSelector(el);
    expect(sel).toContain('[data-testid="save-btn"]');
    expect(validateSelector(sel)).toBe(true);
  });

  it('uses a stable id', () => {
    document.body.innerHTML = `<input id="email" />`;
    const el = document.getElementById('email')!;
    expect(getAllLocators(el).idSelector).toBe('#email');
  });

  it('avoids obviously dynamic ids', () => {
    document.body.innerHTML = `<div id="a1b2c3d4e5"></div>`;
    const el = document.querySelector('div')!;
    expect(getAllLocators(el).idSelector).toBeNull();
  });

  it('produces a unique selector for repeated siblings', () => {
    document.body.innerHTML = `
      <ul><li class="row">a</li><li class="row">b</li><li class="row">c</li></ul>`;
    const items = Array.from(document.querySelectorAll('li.row'));
    for (const item of items) {
      const sel = generateSelector(item);
      const matches = document.querySelectorAll(sel);
      expect(matches.length).toBe(1);
      expect(matches[0]).toBe(item);
    }
  });
});
