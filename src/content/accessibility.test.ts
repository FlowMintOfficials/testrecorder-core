import { describe, it, expect, beforeEach } from 'vitest';
import { getElementRole, getAccessibleName } from './accessibility';

describe('accessibility metadata', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('derives implicit roles', () => {
    document.body.innerHTML = `
      <button>Go</button>
      <a href="/x">Home</a>
      <input type="checkbox" />
      <input type="text" />`;
    expect(getElementRole(document.querySelector('button')!)).toBe('button');
    expect(getElementRole(document.querySelector('a')!)).toBe('link');
    expect(getElementRole(document.querySelector('input[type=checkbox]')!)).toBe('checkbox');
    expect(getElementRole(document.querySelector('input[type=text]')!)).toBe('textbox');
  });

  it('prefers an explicit role attribute', () => {
    document.body.innerHTML = `<div role="tab">Tab 1</div>`;
    expect(getElementRole(document.querySelector('div')!)).toBe('tab');
  });

  it('computes accessible name from aria-label, then label, then text', () => {
    document.body.innerHTML = `
      <button aria-label="Close dialog">x</button>
      <label for="email">Email address</label><input id="email" />
      <button>Submit</button>`;
    expect(getAccessibleName(document.querySelector('button[aria-label]')!)).toBe('Close dialog');
    expect(getAccessibleName(document.getElementById('email')!)).toBe('Email address');
    expect(getAccessibleName(document.querySelectorAll('button')[1])).toBe('Submit');
  });

  it('an anchor without href has no link role', () => {
    document.body.innerHTML = `<a>no href</a>`;
    expect(getElementRole(document.querySelector('a')!)).toBeUndefined();
  });
});
