/**
 * Smart CSS selector and XPath generation
 *
 * Goal: produce short, unique and *resilient* locators.
 *  - Prefer stable, semantic hooks (test ids, name, aria-label, role, text…).
 *  - Actively avoid auto-generated ids/classes (hashes, CSS-in-JS, framework ids).
 *  - Always validate that a candidate resolves to exactly the target element.
 *  - Escape values so special characters (`:`, `/`, `.`, quotes…) never break the selector.
 */

/** Attributes that intentionally mark elements for automation – highest priority. */
const TEST_ID_ATTRIBUTES = [
  'data-testid',
  'data-test-id',
  'data-test',
  'data-cy',
  'data-qa',
  'data-qa-id',
  'data-automation-id',
  'data-automationid',
  'data-automation',
  'data-e2e',
  'data-tid'
];

/** Attributes that tend to be stable and meaningful for locating an element. */
const STABLE_ATTRIBUTES = [
  'name',
  'aria-label',
  'placeholder',
  'title',
  'alt',
  'type',
  'role'
];

const MAX_ATTR_VALUE_LENGTH = 100;
const MAX_TEXT_LENGTH = 80;
const MAX_CLASSES = 8;
const MAX_DEPTH = 12;

/* ------------------------------------------------------------------ */
/* Query helpers                                                       */
/* ------------------------------------------------------------------ */

function safeQueryAll(selector: string): Element[] {
  try {
    return Array.from(document.querySelectorAll(selector));
  } catch {
    return [];
  }
}

/** A candidate is only accepted if it resolves to exactly the target element. */
function resolvesTo(selector: string, element: Element): boolean {
  const matches = safeQueryAll(selector);
  return matches.length === 1 && matches[0] === element;
}

function firstResolving(element: Element, candidates: Array<string | null | undefined>): string | null {
  for (const candidate of candidates) {
    if (candidate && resolvesTo(candidate, element)) return candidate;
  }
  return null;
}

function tagOf(element: Element): string {
  return (element.localName || element.tagName || '').toLowerCase();
}

/* ------------------------------------------------------------------ */
/* Escaping                                                            */
/* ------------------------------------------------------------------ */

function cssEscapeIdent(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/([^\w-])/g, '\\$1');
}

function cssEscapeAttrValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/** Build an XPath string literal that safely embeds any quotes. */
function xpathLiteral(value: string): string {
  if (!value.includes('"')) return `"${value}"`;
  if (!value.includes("'")) return `'${value}'`;
  return 'concat(' + value.split('"').map(part => `"${part}"`).join(`,'"',`) + ')';
}

/* ------------------------------------------------------------------ */
/* Dynamic-token detection                                             */
/* ------------------------------------------------------------------ */

/**
 * Heuristic: does this id/class/attribute value look auto-generated (hashed,
 * random, framework-injected) and therefore unstable across reloads/builds?
 */
function looksDynamic(token: string): boolean {
  const t = (token || '').trim();
  if (!t) return true;

  // React useId (":r0:", ":R2m:") / other colon-prefixed generated ids.
  if (t.startsWith(':')) return true;
  // Pure numbers.
  if (/^\d+$/.test(t)) return true;
  // Long digit runs, e.g. "row12345" or "nav-2024".
  if (/\d{4,}/.test(t)) return true;
  // UUIDs.
  if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(t)) return true;
  // Framework-generated prefixes.
  if (/^(ember|radix-|react-aria-|headlessui-|reach-|rc-|rc_|mui-|chakra-|mantine-|ant-|cdk-|ng-|svelte-|v-)/i.test(t)) return true;
  // CSS-in-JS class names: css-1a2b3c, sc-bdfBwQ, jss123, emotion.
  if (/^(css|sc|jss|emotion|makeStyles)-?[a-z0-9]/i.test(t) && /\d/.test(t)) return true;
  // CSS-modules: Component_part__aB3xY.
  if (/__[a-z0-9]{4,}$/i.test(t)) return true;
  // Long hex hash as a whole token or a separated segment.
  if (/(^|[-_])[0-9a-f]{6,}([-_]|$)/i.test(t) && /\d/.test(t)) return true;
  // High-entropy alphanumeric blob (letters + digits, no separators, len >= 8).
  if (t.length >= 8 && !/[-_]/.test(t) && /[a-z]/i.test(t) && /\d/.test(t)) {
    const digits = (t.match(/\d/g) || []).length;
    if (digits / t.length >= 0.3) return true;
  }
  return false;
}

function usableClasses(element: Element): string[] {
  return Array.from(element.classList)
    // Drop Tailwind/utility variants (contain ":" or "/") and generated/hashed classes.
    .filter(cls => cls && !cls.includes(':') && !cls.includes('/') && !looksDynamic(cls))
    .slice(0, MAX_CLASSES);
}

/* ------------------------------------------------------------------ */
/* CSS candidate builders                                              */
/* ------------------------------------------------------------------ */

function testIdSelector(element: Element): string | null {
  const tag = tagOf(element);
  for (const attr of TEST_ID_ATTRIBUTES) {
    const value = element.getAttribute(attr);
    if (value && !looksDynamic(value)) {
      const escaped = cssEscapeAttrValue(value);
      const candidate = firstResolving(element, [
        `[${attr}="${escaped}"]`,
        `${tag}[${attr}="${escaped}"]`
      ]);
      if (candidate) return candidate;
    }
  }
  return null;
}

function idSelector(element: Element): string | null {
  const id = element.id;
  if (id && !looksDynamic(id)) {
    const selector = `#${cssEscapeIdent(id)}`;
    if (resolvesTo(selector, element)) return selector;
  }
  return null;
}

function stableAttrParts(element: Element): string[] {
  const parts: string[] = [];
  for (const attr of STABLE_ATTRIBUTES) {
    const value = element.getAttribute(attr);
    if (value && value.length <= MAX_ATTR_VALUE_LENGTH && !looksDynamic(value)) {
      parts.push(`[${attr}="${cssEscapeAttrValue(value)}"]`);
    }
  }
  // Links: exact href when it isn't volatile (no query/hash).
  if (tagOf(element) === 'a') {
    const href = element.getAttribute('href');
    if (href && href.length <= MAX_ATTR_VALUE_LENGTH && !/[?#]/.test(href) && !looksDynamic(href)) {
      parts.push(`[href="${cssEscapeAttrValue(href)}"]`);
    }
  }
  return parts;
}

function attributeSelectors(element: Element): string[] {
  const tag = tagOf(element);
  const parts = stableAttrParts(element);
  const out: string[] = parts.map(part => `${tag}${part}`);
  // Pairs of stable attributes (e.g. input[type="text"][name="email"]).
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      out.push(`${tag}${parts[i]}${parts[j]}`);
    }
  }
  return out;
}

function classSelectors(element: Element): string[] {
  const tag = tagOf(element);
  const classes = usableClasses(element).map(cssEscapeIdent);
  if (classes.length === 0) return [];
  const out: string[] = [];
  // Single classes first (most resilient), then pairs, then the full combo.
  for (const cls of classes) out.push(`${tag}.${cls}`);
  for (let i = 0; i < classes.length; i++) {
    for (let j = i + 1; j < classes.length; j++) {
      out.push(`${tag}.${classes[i]}.${classes[j]}`);
    }
  }
  out.push(`${tag}.${classes.join('.')}`);
  return out;
}

/** Short local descriptors used when scoping an element under a strong ancestor. */
function leafDescriptors(element: Element): string[] {
  const tag = tagOf(element);
  const out: string[] = [];
  for (const part of stableAttrParts(element)) out.push(`${tag}${part}`);
  for (const cls of usableClasses(element).map(cssEscapeIdent)) out.push(`${tag}.${cls}`);
  const parent = element.parentElement;
  if (parent) {
    const sameTag = Array.from(parent.children).filter(child => tagOf(child) === tag);
    if (sameTag.length > 1) out.push(`${tag}:nth-of-type(${sameTag.indexOf(element) + 1})`);
  }
  out.push(tag);
  return out;
}

/** Try to anchor under the nearest ancestor that has a strong, unique selector. */
function scopedSelector(element: Element): string | null {
  const leaves = leafDescriptors(element);
  let ancestor = element.parentElement;
  let depth = 0;
  while (ancestor && tagOf(ancestor) !== 'html' && depth < MAX_DEPTH) {
    const anchor = testIdSelector(ancestor) || idSelector(ancestor);
    if (anchor) {
      for (const leaf of leaves) {
        const candidate = firstResolving(element, [`${anchor} ${leaf}`, `${anchor} > ${leaf}`]);
        if (candidate) return candidate;
      }
      return null; // Anchor found but not disambiguable with a simple leaf.
    }
    ancestor = ancestor.parentElement;
    depth++;
  }
  return null;
}

function localDescriptor(element: Element): string {
  const tag = tagOf(element);
  const classes = usableClasses(element).map(cssEscapeIdent);
  const parent = element.parentElement;
  if (parent) {
    const sameTag = Array.from(parent.children).filter(child => tagOf(child) === tag);
    if (sameTag.length > 1) {
      return `${tag}:nth-of-type(${sameTag.indexOf(element) + 1})`;
    }
  }
  return classes.length ? `${tag}.${classes[0]}` : tag;
}

/** Last resort: build a child-combinator path, anchoring at a stable ancestor id if found. */
function hierarchicalSelector(element: Element): string {
  const segments: string[] = [];
  let current: Element | null = element;
  let depth = 0;
  while (current && tagOf(current) !== 'html' && depth < MAX_DEPTH) {
    const anchor = testIdSelector(current) || idSelector(current);
    if (anchor && current !== element) {
      segments.unshift(anchor);
      return segments.join(' > ');
    }
    segments.unshift(localDescriptor(current));
    const candidate = segments.join(' > ');
    if (resolvesTo(candidate, element)) return candidate;
    if (tagOf(current) === 'body') break;
    current = current.parentElement;
    depth++;
  }
  return segments.join(' > ') || tagOf(element);
}

/**
 * Generate a unique, resilient CSS selector for an element.
 */
export function generateSelector(element: Element): string {
  const direct = firstResolving(element, [
    testIdSelector(element),
    idSelector(element),
    ...attributeSelectors(element),
    ...classSelectors(element)
  ]);
  if (direct) return direct;

  const scoped = scopedSelector(element);
  if (scoped) return scoped;

  return hierarchicalSelector(element);
}

/* ------------------------------------------------------------------ */
/* XPath                                                               */
/* ------------------------------------------------------------------ */

function xpathCount(xpath: string): number {
  try {
    return document.evaluate(`count(${xpath})`, document, null, XPathResult.NUMBER_TYPE, null).numberValue;
  } catch {
    return -1;
  }
}

function xpathResolvesTo(xpath: string, element: Element): boolean {
  try {
    if (xpathCount(xpath) !== 1) return false;
    const node = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
    return node === element;
  } catch {
    return false;
  }
}

/** Build a positional path. Anchors at a stable ancestor id when not absolute. */
function buildPathXPath(element: Element, absolute: boolean): string {
  const segments: string[] = [];
  let current: Element | null = element;
  while (current && current.nodeType === Node.ELEMENT_NODE) {
    const node: Element = current;
    const tag = tagOf(node);
    if (!absolute && node !== element && node.id && !looksDynamic(node.id)) {
      segments.unshift(`*[@id=${xpathLiteral(node.id)}]`);
      return `//${segments.join('/')}`;
    }
    const parent: Element | null = node.parentElement;
    const sameTag: Element[] = parent
      ? Array.from(parent.children).filter((child: Element) => tagOf(child) === tag)
      : [node];
    // Only add an index when siblings of the same tag exist (fixes ambiguous paths).
    segments.unshift(sameTag.length > 1 ? `${tag}[${sameTag.indexOf(node) + 1}]` : tag);
    current = parent;
  }
  return (absolute ? '/' : '//') + segments.join('/');
}

/**
 * Absolute XPath from the document root (with a stable-id shortcut when possible).
 */
export function generateAbsoluteXPath(element: Element): string {
  if (element.id && !looksDynamic(element.id)) {
    const xpath = `//*[@id=${xpathLiteral(element.id)}]`;
    if (xpathResolvesTo(xpath, element)) return xpath;
  }
  return buildPathXPath(element, true);
}

/**
 * Relative XPath, preferring stable hooks (id, test ids, attributes, text)
 * before falling back to an ancestor-anchored positional path.
 */
export function generateRelativeXPath(element: Element): string {
  const tag = tagOf(element);

  if (element.id && !looksDynamic(element.id)) {
    const xpath = `//*[@id=${xpathLiteral(element.id)}]`;
    if (xpathResolvesTo(xpath, element)) return xpath;
  }

  for (const attr of TEST_ID_ATTRIBUTES) {
    const value = element.getAttribute(attr);
    if (value && !looksDynamic(value)) {
      const xpath = `//*[@${attr}=${xpathLiteral(value)}]`;
      if (xpathResolvesTo(xpath, element)) return xpath;
    }
  }

  for (const attr of STABLE_ATTRIBUTES) {
    const value = element.getAttribute(attr);
    if (value && value.length <= MAX_ATTR_VALUE_LENGTH && !looksDynamic(value)) {
      const xpath = `//${tag}[@${attr}=${xpathLiteral(value)}]`;
      if (xpathResolvesTo(xpath, element)) return xpath;
    }
  }

  // Text match for interactive elements (buttons, links, etc.).
  if (isInteractiveElement(element)) {
    const text = getElementText(element);
    if (text && text.length <= MAX_TEXT_LENGTH) {
      const xpath = `//${tag}[normalize-space()=${xpathLiteral(text)}]`;
      if (xpathResolvesTo(xpath, element)) return xpath;
    }
  }

  return buildPathXPath(element, false);
}

/**
 * Generate XPath (relative by default for stability; absolute when requested).
 */
export function generateXPath(element: Element, useRelative: boolean = true): string {
  return useRelative ? generateRelativeXPath(element) : generateAbsoluteXPath(element);
}

/**
 * Validate a CSS selector resolves to exactly one element.
 */
export function validateSelector(selector: string): boolean {
  return safeQueryAll(selector).length === 1;
}

/**
 * Get all locators in preference order: ID, XPath, CSS.
 * The id is only returned when it is stable (non-generated) and unique.
 */
export function getAllLocators(
  element: Element,
  xpathRelative: boolean = true
): { idSelector: string | null; xpath: string; css: string } {
  return {
    idSelector: idSelector(element),
    xpath: generateXPath(element, xpathRelative),
    css: generateSelector(element)
  };
}

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function isInteractiveElement(element: Element): boolean {
  const tag = tagOf(element);
  return (
    ['a', 'button', 'input', 'select', 'textarea', 'summary', 'label', 'option'].includes(tag) ||
    element.hasAttribute('onclick') ||
    ['button', 'link', 'menuitem', 'tab', 'checkbox', 'radio'].includes(element.getAttribute('role') || '')
  );
}

function getElementText(element: Element): string {
  // Prefer direct text nodes, then fall back to the full text content.
  const direct = Array.from(element.childNodes)
    .filter(node => node.nodeType === Node.TEXT_NODE)
    .map(node => node.textContent?.trim())
    .filter(Boolean)
    .join(' ')
    .trim();

  const text = direct || element.textContent?.trim() || '';
  return text.replace(/\s+/g, ' ');
}
