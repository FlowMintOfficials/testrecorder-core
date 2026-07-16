/**
 * Deep locators: pierce open Shadow DOM (and compute an iframe path for codegen).
 *
 * The main selectorGenerator works within a single document scope. Web
 * components put elements inside shadow roots that a plain CSS selector cannot
 * reach, so we build an ordered chain of per-root selectors and resolve it by
 * descending each element's `shadowRoot` at playback time.
 */

const TEST_ID_ATTRIBUTES = [
  'data-testid', 'data-test-id', 'data-test', 'data-cy', 'data-qa',
  'data-qa-id', 'data-automation-id', 'data-automation', 'data-e2e', 'data-tid'
];

function tagOf(el: Element): string {
  return (el.localName || el.tagName || '').toLowerCase();
}

function cssEscape(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(value);
  return value.replace(/([^\w-])/g, '\\$1');
}

/** Loose "auto-generated id/class" heuristic (mirrors selectorGenerator). */
function looksDynamic(token: string): boolean {
  const t = (token || '').trim();
  if (!t) return true;
  if (t.startsWith(':')) return true;
  if (/^\d+$/.test(t)) return true;
  if (/\d{4,}/.test(t)) return true;
  if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(t)) return true;
  return false;
}

function uniqueInRoot(root: Document | ShadowRoot, selector: string, el: Element): boolean {
  try {
    const matches = root.querySelectorAll(selector);
    return matches.length === 1 && matches[0] === el;
  } catch {
    return false;
  }
}

/** A strong, root-unique selector (id or test id) for an element, or null. */
function strongSelector(el: Element, root: Document | ShadowRoot): string | null {
  const tag = tagOf(el);
  if (el.id && !looksDynamic(el.id)) {
    const sel = `#${cssEscape(el.id)}`;
    if (uniqueInRoot(root, sel, el)) return sel;
  }
  for (const attr of TEST_ID_ATTRIBUTES) {
    const value = el.getAttribute(attr);
    if (value && !looksDynamic(value)) {
      const sel = `${tag}[${attr}="${value.replace(/"/g, '\\"')}"]`;
      if (uniqueInRoot(root, sel, el)) return sel;
    }
  }
  return null;
}

/** Positional descriptor within the element's parent (tag or tag:nth-of-type). */
function positional(el: Element): string {
  const tag = tagOf(el);
  const parent = el.parentElement;
  if (!parent) return tag;
  const sameTag = Array.from(parent.children).filter(c => tagOf(c) === tag);
  return sameTag.length > 1 ? `${tag}:nth-of-type(${sameTag.indexOf(el) + 1})` : tag;
}

/** Build a CSS selector for `el` scoped to a single root (document or shadow root). */
function selectorInRoot(el: Element, root: Document | ShadowRoot): string {
  const parts: string[] = [];
  let cur: Element | null = el;
  while (cur && cur.getRootNode() === root) {
    const strong = strongSelector(cur, root);
    if (strong) {
      parts.unshift(strong);
      const candidate = parts.join(' > ');
      if (uniqueInRoot(root, candidate, el)) return candidate;
      return candidate; // best effort even if not verified unique
    }
    parts.unshift(positional(cur));
    const parent: Element | null = cur.parentElement;
    if (!parent || parent.getRootNode() !== root) break;
    cur = parent;
  }
  return parts.join(' > ') || tagOf(el);
}

/**
 * If `element` lives inside one or more open shadow roots, return the ordered
 * chain of per-root selectors (outermost host → … → element). Returns undefined
 * for light-DOM elements (use the normal selector generator instead).
 */
export function computeShadowPath(element: Element): string[] | undefined {
  if (!(element.getRootNode() instanceof ShadowRoot)) return undefined;

  const segments: string[] = [];
  let node: Element = element;
  // Bound the walk to avoid pathological deep nesting.
  for (let guard = 0; guard < 20; guard++) {
    const root = node.getRootNode();
    if (root instanceof ShadowRoot) {
      segments.unshift(selectorInRoot(node, root));
      node = root.host;
    } else {
      segments.unshift(selectorInRoot(node, root as Document));
      break;
    }
  }
  return segments;
}

/** Resolve a shadow-piercing path produced by computeShadowPath. */
export function queryShadowPath(path: string[]): Element | null {
  let root: Document | ShadowRoot = document;
  let el: Element | null = null;
  for (let i = 0; i < path.length; i++) {
    try {
      el = root.querySelector(path[i]);
    } catch {
      return null;
    }
    if (!el) return null;
    if (i < path.length - 1) {
      if (!el.shadowRoot) return null;
      root = el.shadowRoot;
    }
  }
  return el;
}

/** Retarget an event through open shadow DOM to the real inner element. */
export function composedTarget(event: Event): Element | null {
  const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
  const first = path.find(n => n instanceof Element) as Element | undefined;
  return first ?? ((event.target as Element) ?? null);
}

/**
 * Compute the chain of iframe selectors from the top document down to this
 * frame (same-origin only). Used purely for codegen (Playwright frameLocator /
 * Selenium switchTo.frame). Returns undefined for the top frame or when a
 * cross-origin boundary blocks access.
 */
export function computeFramePath(): string[] | undefined {
  try {
    if (window.top === window.self) return undefined;
  } catch {
    return undefined;
  }
  const path: string[] = [];
  let win: Window = window;
  try {
    for (let guard = 0; guard < 20 && win !== win.top; guard++) {
      const fe = win.frameElement as Element | null; // throws on cross-origin
      if (!fe || !fe.ownerDocument) return undefined;
      path.unshift(selectorInRoot(fe, fe.ownerDocument));
      if (!win.parent || win.parent === win) break;
      win = win.parent;
    }
  } catch {
    return undefined;
  }
  return path.length ? path : undefined;
}
