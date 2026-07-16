/**
 * Lightweight ARIA role + accessible-name computation.
 *
 * This is intentionally a pragmatic subset of the full WAI-ARIA "accessible name"
 * algorithm — enough to emit resilient role-based locators (Playwright getByRole,
 * Cypress cy.findByRole, etc.) without pulling in a heavy dependency.
 */

/** Map of tag (optionally with a type/attr guard) -> implicit ARIA role. */
const IMPLICIT_ROLE_BY_TAG: Record<string, string> = {
  a: 'link', // only when it has href (handled below)
  button: 'button',
  select: 'combobox',
  textarea: 'textbox',
  h1: 'heading',
  h2: 'heading',
  h3: 'heading',
  h4: 'heading',
  h5: 'heading',
  h6: 'heading',
  img: 'img',
  nav: 'navigation',
  main: 'main',
  header: 'banner',
  footer: 'contentinfo',
  ul: 'list',
  ol: 'list',
  li: 'listitem',
  table: 'table',
  option: 'option',
  progress: 'progressbar',
  form: 'form'
};

/** Implicit role for the many <input type="…"> variants. */
const INPUT_TYPE_ROLE: Record<string, string> = {
  button: 'button',
  submit: 'button',
  reset: 'button',
  image: 'button',
  checkbox: 'checkbox',
  radio: 'radio',
  range: 'slider',
  number: 'spinbutton',
  search: 'searchbox',
  email: 'textbox',
  tel: 'textbox',
  url: 'textbox',
  text: 'textbox'
};

/** Get the ARIA role (explicit `role` attribute wins, else the implicit role). */
export function getElementRole(element: Element): string | undefined {
  const explicit = element.getAttribute('role');
  if (explicit) return explicit.trim().split(/\s+/)[0] || undefined;

  const tag = (element.localName || element.tagName || '').toLowerCase();

  if (tag === 'a') {
    return element.hasAttribute('href') ? 'link' : undefined;
  }
  if (tag === 'input') {
    const type = ((element as HTMLInputElement).type || 'text').toLowerCase();
    return INPUT_TYPE_ROLE[type];
  }
  return IMPLICIT_ROLE_BY_TAG[tag];
}

function labelFromAssociatedLabels(element: Element): string {
  const el = element as HTMLInputElement;

  // aria-labelledby wins.
  const labelledBy = element.getAttribute('aria-labelledby');
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map(id => document.getElementById(id)?.textContent?.trim() || '')
      .filter(Boolean)
      .join(' ')
      .trim();
    if (text) return text;
  }

  // Explicit <label for> / wrapping <label>.
  if (typeof el.labels?.length === 'number' && el.labels.length > 0) {
    const text = Array.from(el.labels)
      .map(l => l.textContent?.trim() || '')
      .filter(Boolean)
      .join(' ')
      .trim();
    if (text) return text;
  }
  return '';
}

/**
 * Compute a best-effort accessible name.
 * Priority: aria-label → aria-labelledby/label → alt → value(button) → title →
 * placeholder → trimmed visible text.
 */
export function getAccessibleName(element: Element): string | undefined {
  const ariaLabel = element.getAttribute('aria-label');
  if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();

  const labelText = labelFromAssociatedLabels(element);
  if (labelText) return labelText;

  const tag = (element.localName || element.tagName || '').toLowerCase();

  if (tag === 'img') {
    const alt = element.getAttribute('alt');
    if (alt && alt.trim()) return alt.trim();
  }

  if (tag === 'input') {
    const input = element as HTMLInputElement;
    const type = (input.type || 'text').toLowerCase();
    if (['button', 'submit', 'reset'].includes(type) && input.value.trim()) {
      return input.value.trim();
    }
  }

  const title = element.getAttribute('title');
  if (title && title.trim()) return title.trim();

  const placeholder = element.getAttribute('placeholder');
  if (placeholder && placeholder.trim()) return placeholder.trim();

  // Visible text for interactive/heading-like elements.
  const text = (element.textContent || '').replace(/\s+/g, ' ').trim();
  if (text && text.length <= 80) return text;

  return undefined;
}
