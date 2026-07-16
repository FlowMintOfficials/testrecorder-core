import { describe, it, expect, beforeEach } from 'vitest';
import { computeShadowPath, queryShadowPath } from './deepLocator';

describe('shadow DOM deep locators', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('returns undefined for light-DOM elements', () => {
    document.body.innerHTML = `<button id="plain">x</button>`;
    const el = document.getElementById('plain')!;
    expect(computeShadowPath(el)).toBeUndefined();
  });

  it('builds and resolves a path through an open shadow root', () => {
    const host = document.createElement('div');
    host.id = 'widget';
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const btn = document.createElement('button');
    btn.setAttribute('data-testid', 'ok');
    btn.textContent = 'OK';
    shadow.appendChild(btn);

    const path = computeShadowPath(btn);
    expect(path).toBeDefined();
    expect(path!.length).toBe(2);
    expect(queryShadowPath(path!)).toBe(btn);
  });

  it('resolves nested shadow roots', () => {
    const outer = document.createElement('div');
    outer.id = 'outer';
    document.body.appendChild(outer);
    const s1 = outer.attachShadow({ mode: 'open' });
    const inner = document.createElement('div');
    inner.id = 'inner';
    s1.appendChild(inner);
    const s2 = inner.attachShadow({ mode: 'open' });
    const target = document.createElement('a');
    target.setAttribute('data-testid', 'deep-link');
    s2.appendChild(target);

    const path = computeShadowPath(target);
    expect(path!.length).toBe(3);
    expect(queryShadowPath(path!)).toBe(target);
  });
});
