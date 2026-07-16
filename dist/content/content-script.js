(function() {
const TEST_ID_ATTRIBUTES$1 = [
  "data-testid",
  "data-test-id",
  "data-test",
  "data-cy",
  "data-qa",
  "data-qa-id",
  "data-automation-id",
  "data-automationid",
  "data-automation",
  "data-e2e",
  "data-tid"
];
const STABLE_ATTRIBUTES = [
  "name",
  "aria-label",
  "placeholder",
  "title",
  "alt",
  "type",
  "role"
];
const MAX_ATTR_VALUE_LENGTH = 100;
const MAX_TEXT_LENGTH = 80;
const MAX_CLASSES = 8;
const MAX_DEPTH = 12;
function safeQueryAll(selector) {
  try {
    return Array.from(document.querySelectorAll(selector));
  } catch {
    return [];
  }
}
function resolvesTo(selector, element) {
  const matches = safeQueryAll(selector);
  return matches.length === 1 && matches[0] === element;
}
function firstResolving(element, candidates) {
  for (const candidate of candidates) {
    if (candidate && resolvesTo(candidate, element)) return candidate;
  }
  return null;
}
function tagOf$1(element) {
  return (element.localName || element.tagName || "").toLowerCase();
}
function cssEscapeIdent(value) {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/([^\w-])/g, "\\$1");
}
function cssEscapeAttrValue(value) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
function xpathLiteral(value) {
  if (!value.includes('"')) return `"${value}"`;
  if (!value.includes("'")) return `'${value}'`;
  return "concat(" + value.split('"').map((part) => `"${part}"`).join(`,'"',`) + ")";
}
function looksDynamic$1(token) {
  const t = (token || "").trim();
  if (!t) return true;
  if (t.startsWith(":")) return true;
  if (/^\d+$/.test(t)) return true;
  if (/\d{4,}/.test(t)) return true;
  if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(t)) return true;
  if (/^(ember|radix-|react-aria-|headlessui-|reach-|rc-|rc_|mui-|chakra-|mantine-|ant-|cdk-|ng-|svelte-|v-)/i.test(t)) return true;
  if (/^(css|sc|jss|emotion|makeStyles)-?[a-z0-9]/i.test(t) && /\d/.test(t)) return true;
  if (/__[a-z0-9]{4,}$/i.test(t)) return true;
  if (/(^|[-_])[0-9a-f]{6,}([-_]|$)/i.test(t) && /\d/.test(t)) return true;
  if (t.length >= 8 && !/[-_]/.test(t) && /[a-z]/i.test(t) && /\d/.test(t)) {
    const digits = (t.match(/\d/g) || []).length;
    if (digits / t.length >= 0.3) return true;
  }
  return false;
}
function usableClasses(element) {
  return Array.from(element.classList).filter((cls) => cls && !cls.includes(":") && !cls.includes("/") && !looksDynamic$1(cls)).slice(0, MAX_CLASSES);
}
function testIdSelector(element) {
  const tag = tagOf$1(element);
  for (const attr of TEST_ID_ATTRIBUTES$1) {
    const value = element.getAttribute(attr);
    if (value && !looksDynamic$1(value)) {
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
function idSelector(element) {
  const id = element.id;
  if (id && !looksDynamic$1(id)) {
    const selector = `#${cssEscapeIdent(id)}`;
    if (resolvesTo(selector, element)) return selector;
  }
  return null;
}
function stableAttrParts(element) {
  const parts = [];
  for (const attr of STABLE_ATTRIBUTES) {
    const value = element.getAttribute(attr);
    if (value && value.length <= MAX_ATTR_VALUE_LENGTH && !looksDynamic$1(value)) {
      parts.push(`[${attr}="${cssEscapeAttrValue(value)}"]`);
    }
  }
  if (tagOf$1(element) === "a") {
    const href = element.getAttribute("href");
    if (href && href.length <= MAX_ATTR_VALUE_LENGTH && !/[?#]/.test(href) && !looksDynamic$1(href)) {
      parts.push(`[href="${cssEscapeAttrValue(href)}"]`);
    }
  }
  return parts;
}
function attributeSelectors(element) {
  const tag = tagOf$1(element);
  const parts = stableAttrParts(element);
  const out = parts.map((part) => `${tag}${part}`);
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      out.push(`${tag}${parts[i]}${parts[j]}`);
    }
  }
  return out;
}
function classSelectors(element) {
  const tag = tagOf$1(element);
  const classes = usableClasses(element).map(cssEscapeIdent);
  if (classes.length === 0) return [];
  const out = [];
  for (const cls of classes) out.push(`${tag}.${cls}`);
  for (let i = 0; i < classes.length; i++) {
    for (let j = i + 1; j < classes.length; j++) {
      out.push(`${tag}.${classes[i]}.${classes[j]}`);
    }
  }
  out.push(`${tag}.${classes.join(".")}`);
  return out;
}
function leafDescriptors(element) {
  const tag = tagOf$1(element);
  const out = [];
  for (const part of stableAttrParts(element)) out.push(`${tag}${part}`);
  for (const cls of usableClasses(element).map(cssEscapeIdent)) out.push(`${tag}.${cls}`);
  const parent = element.parentElement;
  if (parent) {
    const sameTag = Array.from(parent.children).filter((child) => tagOf$1(child) === tag);
    if (sameTag.length > 1) out.push(`${tag}:nth-of-type(${sameTag.indexOf(element) + 1})`);
  }
  out.push(tag);
  return out;
}
function scopedSelector(element) {
  const leaves = leafDescriptors(element);
  let ancestor = element.parentElement;
  let depth = 0;
  while (ancestor && tagOf$1(ancestor) !== "html" && depth < MAX_DEPTH) {
    const anchor = testIdSelector(ancestor) || idSelector(ancestor);
    if (anchor) {
      for (const leaf of leaves) {
        const candidate = firstResolving(element, [`${anchor} ${leaf}`, `${anchor} > ${leaf}`]);
        if (candidate) return candidate;
      }
      return null;
    }
    ancestor = ancestor.parentElement;
    depth++;
  }
  return null;
}
function localDescriptor(element) {
  const tag = tagOf$1(element);
  const classes = usableClasses(element).map(cssEscapeIdent);
  const parent = element.parentElement;
  if (parent) {
    const sameTag = Array.from(parent.children).filter((child) => tagOf$1(child) === tag);
    if (sameTag.length > 1) {
      return `${tag}:nth-of-type(${sameTag.indexOf(element) + 1})`;
    }
  }
  return classes.length ? `${tag}.${classes[0]}` : tag;
}
function hierarchicalSelector(element) {
  const segments = [];
  let current = element;
  let depth = 0;
  while (current && tagOf$1(current) !== "html" && depth < MAX_DEPTH) {
    const anchor = testIdSelector(current) || idSelector(current);
    if (anchor && current !== element) {
      segments.unshift(anchor);
      return segments.join(" > ");
    }
    segments.unshift(localDescriptor(current));
    const candidate = segments.join(" > ");
    if (resolvesTo(candidate, element)) return candidate;
    if (tagOf$1(current) === "body") break;
    current = current.parentElement;
    depth++;
  }
  return segments.join(" > ") || tagOf$1(element);
}
function generateSelector(element) {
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
function xpathCount(xpath) {
  try {
    return document.evaluate(`count(${xpath})`, document, null, XPathResult.NUMBER_TYPE, null).numberValue;
  } catch {
    return -1;
  }
}
function xpathResolvesTo(xpath, element) {
  try {
    if (xpathCount(xpath) !== 1) return false;
    const node = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
    return node === element;
  } catch {
    return false;
  }
}
function buildPathXPath(element, absolute) {
  const segments = [];
  let current = element;
  while (current && current.nodeType === Node.ELEMENT_NODE) {
    const node = current;
    const tag = tagOf$1(node);
    if (!absolute && node !== element && node.id && !looksDynamic$1(node.id)) {
      segments.unshift(`*[@id=${xpathLiteral(node.id)}]`);
      return `//${segments.join("/")}`;
    }
    const parent = node.parentElement;
    const sameTag = parent ? Array.from(parent.children).filter((child) => tagOf$1(child) === tag) : [node];
    segments.unshift(sameTag.length > 1 ? `${tag}[${sameTag.indexOf(node) + 1}]` : tag);
    current = parent;
  }
  return (absolute ? "/" : "//") + segments.join("/");
}
function generateAbsoluteXPath(element) {
  if (element.id && !looksDynamic$1(element.id)) {
    const xpath = `//*[@id=${xpathLiteral(element.id)}]`;
    if (xpathResolvesTo(xpath, element)) return xpath;
  }
  return buildPathXPath(element, true);
}
function generateRelativeXPath(element) {
  const tag = tagOf$1(element);
  if (element.id && !looksDynamic$1(element.id)) {
    const xpath = `//*[@id=${xpathLiteral(element.id)}]`;
    if (xpathResolvesTo(xpath, element)) return xpath;
  }
  for (const attr of TEST_ID_ATTRIBUTES$1) {
    const value = element.getAttribute(attr);
    if (value && !looksDynamic$1(value)) {
      const xpath = `//*[@${attr}=${xpathLiteral(value)}]`;
      if (xpathResolvesTo(xpath, element)) return xpath;
    }
  }
  for (const attr of STABLE_ATTRIBUTES) {
    const value = element.getAttribute(attr);
    if (value && value.length <= MAX_ATTR_VALUE_LENGTH && !looksDynamic$1(value)) {
      const xpath = `//${tag}[@${attr}=${xpathLiteral(value)}]`;
      if (xpathResolvesTo(xpath, element)) return xpath;
    }
  }
  if (isInteractiveElement(element)) {
    const text = getElementText(element);
    if (text && text.length <= MAX_TEXT_LENGTH) {
      const xpath = `//${tag}[normalize-space()=${xpathLiteral(text)}]`;
      if (xpathResolvesTo(xpath, element)) return xpath;
    }
  }
  return buildPathXPath(element, false);
}
function generateXPath(element, useRelative = true) {
  return useRelative ? generateRelativeXPath(element) : generateAbsoluteXPath(element);
}
function getAllLocators(element, xpathRelative2 = true) {
  return {
    idSelector: idSelector(element),
    xpath: generateXPath(element, xpathRelative2),
    css: generateSelector(element)
  };
}
function isInteractiveElement(element) {
  const tag = tagOf$1(element);
  return ["a", "button", "input", "select", "textarea", "summary", "label", "option"].includes(tag) || element.hasAttribute("onclick") || ["button", "link", "menuitem", "tab", "checkbox", "radio"].includes(element.getAttribute("role") || "");
}
function getElementText(element) {
  var _a;
  const direct = Array.from(element.childNodes).filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => {
    var _a2;
    return (_a2 = node.textContent) == null ? void 0 : _a2.trim();
  }).filter(Boolean).join(" ").trim();
  const text = direct || ((_a = element.textContent) == null ? void 0 : _a.trim()) || "";
  return text.replace(/\s+/g, " ");
}
const IMPLICIT_ROLE_BY_TAG = {
  a: "link",
  // only when it has href (handled below)
  button: "button",
  select: "combobox",
  textarea: "textbox",
  h1: "heading",
  h2: "heading",
  h3: "heading",
  h4: "heading",
  h5: "heading",
  h6: "heading",
  img: "img",
  nav: "navigation",
  main: "main",
  header: "banner",
  footer: "contentinfo",
  ul: "list",
  ol: "list",
  li: "listitem",
  table: "table",
  option: "option",
  progress: "progressbar",
  form: "form"
};
const INPUT_TYPE_ROLE = {
  button: "button",
  submit: "button",
  reset: "button",
  image: "button",
  checkbox: "checkbox",
  radio: "radio",
  range: "slider",
  number: "spinbutton",
  search: "searchbox",
  email: "textbox",
  tel: "textbox",
  url: "textbox",
  text: "textbox"
};
function getElementRole(element) {
  const explicit = element.getAttribute("role");
  if (explicit) return explicit.trim().split(/\s+/)[0] || void 0;
  const tag = (element.localName || element.tagName || "").toLowerCase();
  if (tag === "a") {
    return element.hasAttribute("href") ? "link" : void 0;
  }
  if (tag === "input") {
    const type = (element.type || "text").toLowerCase();
    return INPUT_TYPE_ROLE[type];
  }
  return IMPLICIT_ROLE_BY_TAG[tag];
}
function labelFromAssociatedLabels(element) {
  var _a;
  const el = element;
  const labelledBy = element.getAttribute("aria-labelledby");
  if (labelledBy) {
    const text = labelledBy.split(/\s+/).map((id) => {
      var _a2, _b;
      return ((_b = (_a2 = document.getElementById(id)) == null ? void 0 : _a2.textContent) == null ? void 0 : _b.trim()) || "";
    }).filter(Boolean).join(" ").trim();
    if (text) return text;
  }
  if (typeof ((_a = el.labels) == null ? void 0 : _a.length) === "number" && el.labels.length > 0) {
    const text = Array.from(el.labels).map((l) => {
      var _a2;
      return ((_a2 = l.textContent) == null ? void 0 : _a2.trim()) || "";
    }).filter(Boolean).join(" ").trim();
    if (text) return text;
  }
  return "";
}
function getAccessibleName(element) {
  const ariaLabel = element.getAttribute("aria-label");
  if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();
  const labelText = labelFromAssociatedLabels(element);
  if (labelText) return labelText;
  const tag = (element.localName || element.tagName || "").toLowerCase();
  if (tag === "img") {
    const alt = element.getAttribute("alt");
    if (alt && alt.trim()) return alt.trim();
  }
  if (tag === "input") {
    const input = element;
    const type = (input.type || "text").toLowerCase();
    if (["button", "submit", "reset"].includes(type) && input.value.trim()) {
      return input.value.trim();
    }
  }
  const title = element.getAttribute("title");
  if (title && title.trim()) return title.trim();
  const placeholder = element.getAttribute("placeholder");
  if (placeholder && placeholder.trim()) return placeholder.trim();
  const text = (element.textContent || "").replace(/\s+/g, " ").trim();
  if (text && text.length <= 80) return text;
  return void 0;
}
const TEST_ID_ATTRIBUTES = [
  "data-testid",
  "data-test-id",
  "data-test",
  "data-cy",
  "data-qa",
  "data-qa-id",
  "data-automation-id",
  "data-automation",
  "data-e2e",
  "data-tid"
];
function tagOf(el) {
  return (el.localName || el.tagName || "").toLowerCase();
}
function cssEscape(value) {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(value);
  return value.replace(/([^\w-])/g, "\\$1");
}
function looksDynamic(token) {
  const t = (token || "").trim();
  if (!t) return true;
  if (t.startsWith(":")) return true;
  if (/^\d+$/.test(t)) return true;
  if (/\d{4,}/.test(t)) return true;
  if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(t)) return true;
  return false;
}
function uniqueInRoot(root, selector, el) {
  try {
    const matches = root.querySelectorAll(selector);
    return matches.length === 1 && matches[0] === el;
  } catch {
    return false;
  }
}
function strongSelector(el, root) {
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
function positional(el) {
  const tag = tagOf(el);
  const parent = el.parentElement;
  if (!parent) return tag;
  const sameTag = Array.from(parent.children).filter((c) => tagOf(c) === tag);
  return sameTag.length > 1 ? `${tag}:nth-of-type(${sameTag.indexOf(el) + 1})` : tag;
}
function selectorInRoot(el, root) {
  const parts = [];
  let cur = el;
  while (cur && cur.getRootNode() === root) {
    const strong = strongSelector(cur, root);
    if (strong) {
      parts.unshift(strong);
      const candidate = parts.join(" > ");
      if (uniqueInRoot(root, candidate, el)) return candidate;
      return candidate;
    }
    parts.unshift(positional(cur));
    const parent = cur.parentElement;
    if (!parent || parent.getRootNode() !== root) break;
    cur = parent;
  }
  return parts.join(" > ") || tagOf(el);
}
function computeShadowPath(element) {
  if (!(element.getRootNode() instanceof ShadowRoot)) return void 0;
  const segments = [];
  let node = element;
  for (let guard = 0; guard < 20; guard++) {
    const root = node.getRootNode();
    if (root instanceof ShadowRoot) {
      segments.unshift(selectorInRoot(node, root));
      node = root.host;
    } else {
      segments.unshift(selectorInRoot(node, root));
      break;
    }
  }
  return segments;
}
function queryShadowPath(path) {
  let root = document;
  let el = null;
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
function composedTarget(event) {
  const path = typeof event.composedPath === "function" ? event.composedPath() : [];
  const first = path.find((n) => n instanceof Element);
  return first ?? (event.target ?? null);
}
function computeFramePath() {
  try {
    if (window.top === window.self) return void 0;
  } catch {
    return void 0;
  }
  const path = [];
  let win = window;
  try {
    for (let guard = 0; guard < 20 && win !== win.top; guard++) {
      const fe = win.frameElement;
      if (!fe || !fe.ownerDocument) return void 0;
      path.unshift(selectorInRoot(fe, fe.ownerDocument));
      if (!win.parent || win.parent === win) break;
      win = win.parent;
    }
  } catch {
    return void 0;
  }
  return path.length ? path : void 0;
}
let toolbarEl = null;
let dragOffset = { x: 0, y: 0 };
function createToolbar(onPauseResume, onStop, isPaused2, proOptions) {
  const bar = document.createElement("div");
  bar.id = "flowmint-floating-toolbar";
  bar.setAttribute("data-flowmint-recorder", "true");
  bar.style.cssText = `
    position: fixed;
    bottom: 24px;
    right: 24px;
    z-index: 2147483647;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 6px 8px;
    background: #ffffff;
    border-radius: 10px;
    box-shadow: 0 4px 24px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.08);
    font-family: system-ui, -apple-system, sans-serif;
    user-select: none;
    color: #1e293b;
  `;
  const style = document.createElement("style");
  style.textContent = `
    [data-flowmint-recorder].flowmint-toolbar-dragging { opacity: 0.98; }
    #flowmint-floating-toolbar button {
      border: 1px solid rgba(0,0,0,0.12);
      cursor: pointer;
      padding: 5px;
      border-radius: 6px;
      transition: transform 0.1s, background 0.15s, box-shadow 0.15s;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: inherit;
    }
    #flowmint-floating-toolbar button svg { width: 18px; height: 18px; }
    #flowmint-floating-toolbar button:hover { transform: scale(1.06); box-shadow: 0 1px 4px rgba(0,0,0,0.12); }
    #flowmint-floating-toolbar button:active { transform: scale(0.96); }
    #flowmint-floating-toolbar .flowmint-status {
      color: #475569;
      font-size: 11px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 5px;
      padding-right: 6px;
      border-right: 1px solid #e2e8f0;
      margin-right: 4px;
    }
    #flowmint-floating-toolbar .flowmint-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #ef4444;
      animation: flowmint-pulse 1.5s ease-in-out infinite;
    }
    #flowmint-floating-toolbar .flowmint-dot.paused {
      background: #eab308;
      animation: none;
    }
    @keyframes flowmint-pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.8; transform: scale(1.1); }
    }
  `;
  document.head.appendChild(style);
  const iconPause = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
  const iconPlay = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
  const iconStop = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12"/></svg>';
  const iconWait = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.5-13H11v6l5.2 3.2.8-1.3-4.5-2.7V7z"/></svg>';
  const iconUrl = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z"/></svg>';
  const statusEl = document.createElement("div");
  statusEl.className = "flowmint-status";
  const dotSpan = document.createElement("span");
  dotSpan.className = "flowmint-dot";
  dotSpan.id = "flowmint-toolbar-dot";
  const textSpan = document.createElement("span");
  textSpan.id = "flowmint-toolbar-text";
  textSpan.textContent = "Rec";
  statusEl.appendChild(dotSpan);
  statusEl.appendChild(textSpan);
  const pauseBtn = document.createElement("button");
  pauseBtn.title = "Pause";
  pauseBtn.innerHTML = iconPause;
  pauseBtn.style.background = "#fef3c7";
  pauseBtn.style.color = "#b45309";
  pauseBtn.style.borderColor = "#fcd34d";
  pauseBtn.setAttribute("aria-label", "Pause");
  pauseBtn.addEventListener("click", () => onPauseResume());
  const stopBtn = document.createElement("button");
  stopBtn.title = "Stop";
  stopBtn.innerHTML = iconStop;
  stopBtn.style.background = "#fee2e2";
  stopBtn.style.color = "#b91c1c";
  stopBtn.style.borderColor = "#fecaca";
  stopBtn.setAttribute("aria-label", "Stop");
  stopBtn.addEventListener("click", () => onStop());
  function updatePauseButton() {
    pauseBtn.title = isPaused2() ? "Resume" : "Pause";
    pauseBtn.innerHTML = isPaused2() ? iconPlay : iconPause;
    pauseBtn.setAttribute("aria-label", isPaused2() ? "Resume" : "Pause");
    pauseBtn.style.background = isPaused2() ? "#dcfce7" : "#fef3c7";
    pauseBtn.style.color = isPaused2() ? "#166534" : "#b45309";
    pauseBtn.style.borderColor = isPaused2() ? "#86efac" : "#fcd34d";
    const dot = bar.querySelector("#flowmint-toolbar-dot");
    const text = bar.querySelector("#flowmint-toolbar-text");
    if (dot) dot.classList.toggle("paused", isPaused2());
    if (text) text.textContent = isPaused2() ? "Paused" : "Rec";
  }
  bar.appendChild(statusEl);
  bar.appendChild(pauseBtn);
  bar.appendChild(stopBtn);
  if (proOptions == null ? void 0 : proOptions.onWait) {
    [1, 2, 5].forEach((s) => {
      const btn = document.createElement("button");
      btn.title = `Wait ${s}s`;
      btn.innerHTML = iconWait;
      btn.style.background = "#dbeafe";
      btn.style.color = "#1d4ed8";
      btn.style.borderColor = "#93c5fd";
      btn.setAttribute("aria-label", `Wait ${s}s`);
      btn.addEventListener("click", () => {
        var _a;
        return (_a = proOptions.onWait) == null ? void 0 : _a.call(proOptions, s);
      });
      const badge = document.createElement("span");
      badge.textContent = String(s);
      badge.style.cssText = "position:absolute;top:1px;right:2px;font-size:8px;font-weight:700;line-height:1;";
      btn.style.position = "relative";
      btn.appendChild(badge);
      bar.appendChild(btn);
    });
  }
  if (proOptions == null ? void 0 : proOptions.onAssertUrl) {
    const assertBtn = document.createElement("button");
    assertBtn.title = "Assert URL";
    assertBtn.innerHTML = iconUrl;
    assertBtn.style.background = "#f3e8ff";
    assertBtn.style.color = "#6b21a8";
    assertBtn.style.borderColor = "#c4b5fd";
    assertBtn.setAttribute("aria-label", "Assert URL");
    assertBtn.addEventListener("click", () => {
      var _a;
      return (_a = proOptions.onAssertUrl) == null ? void 0 : _a.call(proOptions);
    });
    bar.appendChild(assertBtn);
  }
  bar.addEventListener("mousedown", (e) => {
    if (e.target.tagName === "BUTTON") return;
    bar.classList.add("flowmint-toolbar-dragging");
    dragOffset = { x: e.clientX - bar.getBoundingClientRect().left, y: e.clientY - bar.getBoundingClientRect().top };
    function move(ev) {
      const x = ev.clientX - dragOffset.x;
      const y = ev.clientY - dragOffset.y;
      bar.style.left = `${Math.max(0, x)}px`;
      bar.style.top = `${Math.max(0, y)}px`;
      bar.style.right = "auto";
      bar.style.bottom = "auto";
    }
    function up() {
      bar.classList.remove("flowmint-toolbar-dragging");
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
    }
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  });
  bar.updatePause = updatePauseButton;
  return bar;
}
function showFloatingToolbar(onPauseResume, onStop, isPaused2, proOptions) {
  if (toolbarEl) return;
  toolbarEl = createToolbar(onPauseResume, onStop, isPaused2, proOptions);
  document.body.appendChild(toolbarEl);
}
function hideFloatingToolbar() {
  if (toolbarEl) {
    toolbarEl.remove();
    toolbarEl = null;
  }
}
function updateFloatingToolbarPauseState() {
  if (toolbarEl && toolbarEl.updatePause) {
    toolbarEl.updatePause();
  }
}
async function sendToBackground(message) {
  try {
    return await chrome.runtime.sendMessage(message);
  } catch (error) {
    console.error("Error sending message to background:", error);
    throw error;
  }
}
function onMessage(callback) {
  chrome.runtime.onMessage.addListener((message) => {
    callback(message);
  });
}
let isRecording = false;
let isPaused = false;
let lastUrl = location.href;
let hoveredElement = null;
let recordHovers = false;
let useXPathInActions = true;
let xpathRelative = true;
let locatorPreferenceOrder = ["id", "xpath", "css"];
let recordFullValueOnly = true;
let recordScrollEnabled = false;
const isTopFrame = (() => {
  try {
    return window.top === window.self;
  } catch {
    return false;
  }
})();
let currentFramePath;
let pendingShadowPath;
function init() {
  console.log("FlowMint Recorder: Content script initialized on", location.href);
  onMessage((message) => {
    console.log("Content script received message:", message.type);
    switch (message.type) {
      case "START_RECORDING": {
        const payload = message.payload;
        startRecording(payload);
        break;
      }
      case "STOP_RECORDING":
        stopRecording();
        break;
      case "PAUSE_RECORDING":
        pauseRecording();
        break;
      case "RESUME_RECORDING":
        resumeRecording();
        break;
    }
  });
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type !== "EXECUTE_ACTION") return false;
    const payload = message.payload;
    const action = payload == null ? void 0 : payload.action;
    if (!action || typeof action !== "object" || typeof action.id !== "string" || typeof action.type !== "string") {
      sendResponse({ success: false, error: "Invalid action: missing id or type" });
      return false;
    }
    executeAction(action).then((result) => sendResponse(result)).catch((err) => sendResponse({ success: false, error: err instanceof Error ? err.message : String(err) }));
    return true;
  });
  chrome.storage.local.get(["recordingState"], (result) => {
    var _a;
    if ((_a = result.recordingState) == null ? void 0 : _a.isRecording) {
      console.log("Found existing recording state, starting recording");
      startRecording();
    }
  });
  monitorUrlChanges();
}
function startRecording(payload) {
  console.log("startRecording called, isRecording:", isRecording);
  if (isRecording) return;
  recordHovers = (payload == null ? void 0 : payload.recordHovers) ?? false;
  useXPathInActions = (payload == null ? void 0 : payload.useXPath) === true;
  xpathRelative = (payload == null ? void 0 : payload.xpathType) !== "absolute";
  locatorPreferenceOrder = (payload == null ? void 0 : payload.locatorPreferenceOrder) ?? ["id", "xpath", "css"];
  recordFullValueOnly = (payload == null ? void 0 : payload.recordFullValueOnly) !== false;
  recordScrollEnabled = (payload == null ? void 0 : payload.recordScroll) === true;
  currentFramePath = computeFramePath();
  isRecording = true;
  isPaused = false;
  lastUrl = location.href;
  attachEventListeners();
  const proOptions = {
    onWait: (seconds) => {
      const action = {
        id: generateId(),
        type: "wait",
        timestamp: Date.now(),
        selector: "",
        description: `Wait ${seconds} second(s)`,
        waitType: "time",
        duration: seconds * 1e3
      };
      sendToBackground({ type: "ADD_ACTION", payload: { action } });
    },
    onAssertUrl: () => {
      const action = {
        id: generateId(),
        type: "assert",
        timestamp: Date.now(),
        selector: "",
        description: `Assert URL is ${location.href}`,
        assertionType: "url",
        expected: location.href
      };
      sendToBackground({ type: "ADD_ACTION", payload: { action } });
    }
  };
  if (isTopFrame) {
    showFloatingToolbar(
      () => {
        if (isPaused) {
          sendToBackground({ type: "RESUME_RECORDING" });
          resumeRecording();
        } else {
          sendToBackground({ type: "PAUSE_RECORDING" });
          pauseRecording();
        }
      },
      () => {
        sendToBackground({ type: "STOP_RECORDING" });
        stopRecording();
      },
      () => isPaused,
      proOptions
    );
    recordNavigation(location.href);
  }
  console.log("FlowMint Recorder: Recording started, recordHovers=", recordHovers, "useXPath=", useXPathInActions);
}
function stopRecording() {
  if (!isRecording) return;
  isRecording = false;
  isPaused = false;
  removeEventListeners();
  hideFloatingToolbar();
  console.debug("FlowMint Recorder: Recording stopped");
}
function pauseRecording() {
  isPaused = true;
  updateFloatingToolbarPauseState();
  console.debug("FlowMint Recorder: Recording paused");
}
function resumeRecording() {
  isPaused = false;
  updateFloatingToolbarPauseState();
  console.debug("FlowMint Recorder: Recording resumed");
}
function attachEventListeners() {
  document.addEventListener("click", handleClick, true);
  document.addEventListener("dblclick", handleDoubleClick, true);
  document.addEventListener("contextmenu", handleRightClick, true);
  if (recordFullValueOnly) {
    document.addEventListener("blur", handleBlurForType, true);
  } else {
    document.addEventListener("input", handleInput, true);
  }
  document.addEventListener("change", handleChange, true);
  document.addEventListener("submit", handleSubmit, true);
  document.addEventListener("keydown", handleKeyDown, true);
  if (recordHovers) {
    document.addEventListener("mouseover", handleMouseOver, true);
  }
  if (recordScrollEnabled) {
    window.addEventListener("scroll", handleScroll, { passive: true });
  }
}
function removeEventListeners() {
  document.removeEventListener("click", handleClick, true);
  document.removeEventListener("dblclick", handleDoubleClick, true);
  document.removeEventListener("contextmenu", handleRightClick, true);
  document.removeEventListener("blur", handleBlurForType, true);
  document.removeEventListener("input", handleInput, true);
  document.removeEventListener("change", handleChange, true);
  document.removeEventListener("submit", handleSubmit, true);
  document.removeEventListener("keydown", handleKeyDown, true);
  document.removeEventListener("mouseover", handleMouseOver, true);
  window.removeEventListener("scroll", handleScroll);
}
const RECORDED_KEYS = /* @__PURE__ */ new Set([
  "Enter",
  "Escape",
  "Tab",
  "Backspace",
  "Delete",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "PageUp",
  "PageDown"
]);
function isCheckableInput(element) {
  if (element.tagName.toLowerCase() !== "input") return false;
  const type = (element.type || "").toLowerCase();
  return type === "checkbox" || type === "radio";
}
function isFileInput(element) {
  return element.tagName.toLowerCase() === "input" && (element.type || "").toLowerCase() === "file";
}
function isContentEditable(element) {
  const el = element;
  return el.isContentEditable === true && el.tagName.toLowerCase() !== "input" && el.tagName.toLowerCase() !== "textarea";
}
function handleClick(event) {
  var _a;
  console.log("Click detected", { isRecording, isPaused });
  if (!isRecording || isPaused) return;
  const target = composedTarget(event);
  if (!target || shouldIgnoreElement(target)) {
    console.log("Click ignored - no target or extension element");
    return;
  }
  if (isCheckableInput(target) || isFileInput(target)) {
    return;
  }
  console.log("Processing click on:", target);
  const locators = getLocatorsForElement(target);
  const action = {
    id: generateId(),
    type: "click",
    timestamp: Date.now(),
    selector: locators.selector,
    xpath: locators.xpath,
    idSelector: locators.idSelector,
    role: locators.role,
    accessibleName: locators.accessibleName,
    description: `Click ${target.tagName.toLowerCase()}${target.textContent ? ` "${target.textContent.trim().substring(0, 30)}"` : ""}`,
    coordinates: {
      x: event.clientX,
      y: event.clientY
    },
    elementText: (_a = target.textContent) == null ? void 0 : _a.trim(),
    tagName: target.tagName.toLowerCase()
  };
  console.log("Recording click action:", action);
  recordAction(action);
}
function handleDoubleClick(event) {
  var _a;
  if (!isRecording || isPaused) return;
  const target = composedTarget(event);
  if (!target || shouldIgnoreElement(target)) return;
  const locators = getLocatorsForElement(target);
  const action = {
    id: generateId(),
    type: "doubleClick",
    timestamp: Date.now(),
    selector: locators.selector,
    xpath: locators.xpath,
    idSelector: locators.idSelector,
    description: `Double click ${target.tagName.toLowerCase()}`,
    coordinates: {
      x: event.clientX,
      y: event.clientY
    },
    elementText: (_a = target.textContent) == null ? void 0 : _a.trim(),
    tagName: target.tagName.toLowerCase()
  };
  recordAction(action);
}
function handleRightClick(event) {
  var _a;
  if (!isRecording || isPaused) return;
  const target = composedTarget(event);
  if (!target || shouldIgnoreElement(target)) return;
  const locators = getLocatorsForElement(target);
  const action = {
    id: generateId(),
    type: "rightClick",
    timestamp: Date.now(),
    selector: locators.selector,
    xpath: locators.xpath,
    idSelector: locators.idSelector,
    description: `Right click ${target.tagName.toLowerCase()}`,
    coordinates: {
      x: event.clientX,
      y: event.clientY
    },
    elementText: (_a = target.textContent) == null ? void 0 : _a.trim(),
    tagName: target.tagName.toLowerCase()
  };
  recordAction(action);
}
function handleBlurForType(event) {
  if (!isRecording || isPaused) return;
  const target = composedTarget(event);
  if (!target || shouldIgnoreElement(target)) return;
  const tag = target.tagName.toLowerCase();
  if (isContentEditable(target)) {
    const value2 = (target.innerText ?? target.textContent ?? "").trim();
    if (value2 === "") return;
    const locators2 = getLocatorsForElement(target);
    const action2 = {
      id: generateId(),
      type: "type",
      timestamp: Date.now(),
      selector: locators2.selector,
      xpath: locators2.xpath,
      idSelector: locators2.idSelector,
      role: locators2.role,
      accessibleName: locators2.accessibleName,
      description: `Type "${value2.length > 30 ? value2.substring(0, 30) + "…" : value2}" in rich-text field`,
      value: value2,
      inputType: "textarea",
      isContentEditable: true
    };
    recordAction(action2);
    return;
  }
  if (tag !== "input" && tag !== "textarea") return;
  const inputEl = target;
  const inputElType = inputEl.type;
  if (["submit", "button", "hidden", "checkbox", "radio", "file"].includes(inputElType)) return;
  const value = inputEl.value;
  if (value === "") return;
  const locators = getLocatorsForElement(target);
  const inputType = tag === "textarea" ? "textarea" : inputElType || "text";
  const action = {
    id: generateId(),
    type: "type",
    timestamp: Date.now(),
    selector: locators.selector,
    xpath: locators.xpath,
    idSelector: locators.idSelector,
    role: locators.role,
    accessibleName: locators.accessibleName,
    description: value ? `Type "${value.length > 30 ? value.substring(0, 30) + "…" : value}" in ${inputType} field` : `Focus ${inputType} field`,
    value,
    inputType,
    placeholder: inputEl.placeholder
  };
  recordAction(action);
}
function handleInput(event) {
  if (!isRecording || isPaused) return;
  const target = composedTarget(event);
  if (!target || shouldIgnoreElement(target)) return;
  const locators = getLocatorsForElement(target);
  const inputType = target.tagName.toLowerCase() === "textarea" ? "textarea" : target.type || "text";
  const action = {
    id: generateId(),
    type: "type",
    timestamp: Date.now(),
    selector: locators.selector,
    xpath: locators.xpath,
    idSelector: locators.idSelector,
    description: `Type "${target.value.substring(0, 30)}" in ${inputType} field`,
    value: target.value,
    inputType,
    placeholder: target.placeholder
  };
  recordAction(action);
}
function handleChange(event) {
  if (!isRecording || isPaused) return;
  const target = composedTarget(event);
  if (!target || shouldIgnoreElement(target)) return;
  const tag = target.tagName.toLowerCase();
  if (tag === "select") {
    const selectElement = target;
    const locators = getLocatorsForElement(target);
    const selectedOption = selectElement.options[selectElement.selectedIndex];
    const action = {
      id: generateId(),
      type: "select",
      timestamp: Date.now(),
      selector: locators.selector,
      xpath: locators.xpath,
      idSelector: locators.idSelector,
      role: locators.role,
      accessibleName: locators.accessibleName,
      description: `Select "${selectedOption.text}"`,
      value: selectElement.value,
      label: selectedOption.text
    };
    recordAction(action);
    return;
  }
  if (isCheckableInput(target)) {
    const input = target;
    const locators = getLocatorsForElement(target);
    const kind = input.type.toLowerCase();
    const action = {
      id: generateId(),
      type: "check",
      timestamp: Date.now(),
      selector: locators.selector,
      xpath: locators.xpath,
      idSelector: locators.idSelector,
      role: locators.role,
      accessibleName: locators.accessibleName,
      description: `${input.checked ? "Check" : "Uncheck"} ${kind}${locators.accessibleName ? ` "${locators.accessibleName}"` : ""}`,
      checked: input.checked,
      inputType: kind,
      value: input.value || void 0
    };
    recordAction(action);
    return;
  }
  if (isFileInput(target)) {
    const input = target;
    const files = Array.from(input.files ?? []).map((f) => f.name);
    if (files.length === 0) return;
    const locators = getLocatorsForElement(target);
    const action = {
      id: generateId(),
      type: "upload",
      timestamp: Date.now(),
      selector: locators.selector,
      xpath: locators.xpath,
      idSelector: locators.idSelector,
      role: locators.role,
      accessibleName: locators.accessibleName,
      description: `Upload ${files.length} file(s): ${files.join(", ").substring(0, 40)}`,
      files
    };
    recordAction(action);
  }
}
function handleKeyDown(event) {
  if (!isRecording || isPaused) return;
  const target = composedTarget(event);
  if (target && shouldIgnoreElement(target)) return;
  const key = event.key;
  const hasChord = event.ctrlKey || event.metaKey || event.altKey;
  const isNamedKey = RECORDED_KEYS.has(key);
  if (!isNamedKey && !(hasChord && key.length === 1)) return;
  if (["Control", "Shift", "Alt", "Meta"].includes(key)) return;
  const modifiers = [];
  if (event.ctrlKey) modifiers.push("Control");
  if (event.metaKey) modifiers.push("Meta");
  if (event.altKey) modifiers.push("Alt");
  if (event.shiftKey && key.length === 1) modifiers.push("Shift");
  const locators = target ? getLocatorsForElement(target) : { selector: "", xpath: "", idSelector: void 0, role: void 0, accessibleName: void 0 };
  const chord = [...modifiers, key].join("+");
  const action = {
    id: generateId(),
    type: "keypress",
    timestamp: Date.now(),
    selector: locators.selector,
    xpath: locators.xpath,
    idSelector: locators.idSelector,
    role: locators.role,
    accessibleName: locators.accessibleName,
    description: `Press ${chord}`,
    key,
    modifiers: modifiers.length ? modifiers : void 0
  };
  recordAction(action);
}
function handleSubmit(event) {
  if (!isRecording || isPaused) return;
  const target = event.target;
  if (!target || shouldIgnoreElement(target)) return;
  const locators = getLocatorsForElement(target);
  const action = {
    id: generateId(),
    type: "submit",
    timestamp: Date.now(),
    selector: locators.selector,
    xpath: locators.xpath,
    idSelector: locators.idSelector,
    description: "Submit form",
    formAction: target.action
  };
  recordAction(action);
}
let scrollThrottleId = null;
function handleScroll() {
  if (!isRecording || isPaused || !recordScrollEnabled) return;
  if (scrollThrottleId != null) return;
  scrollThrottleId = setTimeout(() => {
    scrollThrottleId = null;
    const action = {
      id: generateId(),
      type: "scroll",
      timestamp: Date.now(),
      selector: "",
      description: `Scroll to (${window.scrollX}, ${window.scrollY})`,
      scrollX: window.scrollX,
      scrollY: window.scrollY
    };
    recordAction(action);
  }, 300);
}
function handleMouseOver(event) {
  if (!isRecording || isPaused) return;
  const target = composedTarget(event);
  if (!target || shouldIgnoreElement(target)) return;
  if (hoveredElement && hoveredElement !== target) {
    hoveredElement.style.outline = "";
  }
  target.style.outline = "2px solid #0ea5e9";
  hoveredElement = target;
  setTimeout(() => {
    if (hoveredElement === target) {
      target.style.outline = "";
      hoveredElement = null;
    }
  }, 300);
}
function monitorUrlChanges() {
  if (!isTopFrame) return;
  setInterval(() => {
    if (isRecording && !isPaused && location.href !== lastUrl) {
      recordNavigation(location.href);
      lastUrl = location.href;
    }
  }, 500);
}
function recordNavigation(url) {
  const action = {
    id: generateId(),
    type: "navigate",
    timestamp: Date.now(),
    selector: "",
    description: `Navigate to ${url}`,
    url
  };
  recordAction(action);
}
function getLocatorsForElement(element) {
  const shadowPath = computeShadowPath(element);
  pendingShadowPath = shadowPath;
  if (shadowPath) {
    return {
      selector: shadowPath[shadowPath.length - 1],
      xpath: "",
      idSelector: void 0,
      role: getElementRole(element),
      accessibleName: getAccessibleName(element)
    };
  }
  const { idSelector: idSelector2, xpath, css } = getAllLocators(element, xpathRelative);
  return {
    selector: css,
    xpath: useXPathInActions ? xpath : "",
    idSelector: idSelector2 ?? void 0,
    role: getElementRole(element),
    accessibleName: getAccessibleName(element)
  };
}
function recordAction(action) {
  if (currentFramePath) action.framePath = currentFramePath;
  if (pendingShadowPath) action.shadowPath = pendingShadowPath;
  pendingShadowPath = void 0;
  console.log("FlowMint Recorder: Action recorded", action);
  sendToBackground({
    type: "ACTION_RECORDED",
    payload: { action }
  }).then(() => {
    console.log("Action sent to background successfully");
  }).catch((error) => {
    console.error("Failed to send action to background:", error);
  });
}
function shouldIgnoreElement(element) {
  const isExtensionElement = element.closest("[data-flowmint-recorder]");
  return !!isExtensionElement;
}
function generateId() {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}
function findElement(action) {
  if (action.shadowPath && action.shadowPath.length > 0) {
    const el = queryShadowPath(action.shadowPath);
    if (el) return el;
  }
  for (const loc of locatorPreferenceOrder) {
    if (loc === "id" && action.idSelector) {
      try {
        const el = document.querySelector(action.idSelector);
        if (el) return el;
      } catch {
      }
    }
    if (loc === "xpath" && action.xpath) {
      try {
        const result = document.evaluate(
          action.xpath,
          document,
          null,
          XPathResult.FIRST_ORDERED_NODE_TYPE,
          null
        );
        const el = result.singleNodeValue;
        if (el) return el;
      } catch {
      }
    }
    if (loc === "css" && action.selector) {
      try {
        const el = document.querySelector(action.selector);
        if (el) return el;
      } catch {
      }
    }
  }
  return null;
}
function isElementVisible(el) {
  const he = el;
  if (he.offsetParent !== null) return true;
  const rect = he.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}
async function waitForElement(action, opts = {}) {
  const timeoutMs = opts.timeoutMs ?? 8e3;
  const start = Date.now();
  let el = findElement(action);
  while (Date.now() - start < timeoutMs) {
    el = findElement(action);
    if (el && (!opts.requireVisible || isElementVisible(el))) return el;
    await new Promise((r) => setTimeout(r, 100));
  }
  return el;
}
function notFound(action) {
  return { success: false, error: `Element not found: ${action.selector || action.xpath || action.idSelector}` };
}
async function executeAction(action) {
  var _a, _b, _c, _d, _e;
  try {
    switch (action.type) {
      case "navigate": {
        const url = action.url;
        if (url) window.location.href = url;
        return { success: true };
      }
      case "click": {
        const el = await waitForElement(action, { requireVisible: true });
        if (!el) return notFound(action);
        el.scrollIntoView({ block: "center", inline: "center" });
        el.click();
        return { success: true };
      }
      case "doubleClick": {
        const el = await waitForElement(action, { requireVisible: true });
        if (!el) return notFound(action);
        el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, view: window }));
        return { success: true };
      }
      case "rightClick": {
        const el = await waitForElement(action, { requireVisible: true });
        if (!el) return notFound(action);
        el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, view: window }));
        return { success: true };
      }
      case "type": {
        const typeAction = action;
        const el = await waitForElement(action, { requireVisible: true });
        if (!el) return notFound(action);
        el.focus();
        if (typeAction.isContentEditable) {
          el.innerText = typeAction.value;
          el.dispatchEvent(new InputEvent("input", { bubbles: true }));
        } else {
          const field = el;
          field.value = "";
          field.value = typeAction.value;
          field.dispatchEvent(new Event("input", { bubbles: true }));
          field.dispatchEvent(new Event("change", { bubbles: true }));
        }
        return { success: true };
      }
      case "keypress": {
        const kp = action;
        const hasLocator = !!(action.selector || action.xpath || action.idSelector);
        const el = hasLocator ? await waitForElement(action) : null;
        const targetEl = el || document.activeElement || document.body;
        (_a = targetEl.focus) == null ? void 0 : _a.call(targetEl);
        const mods = kp.modifiers ?? [];
        const initDict = {
          key: kp.key,
          bubbles: true,
          cancelable: true,
          ctrlKey: mods.includes("Control"),
          metaKey: mods.includes("Meta"),
          altKey: mods.includes("Alt"),
          shiftKey: mods.includes("Shift")
        };
        targetEl.dispatchEvent(new KeyboardEvent("keydown", initDict));
        targetEl.dispatchEvent(new KeyboardEvent("keypress", initDict));
        targetEl.dispatchEvent(new KeyboardEvent("keyup", initDict));
        if (kp.key === "Enter" && ((_b = targetEl.tagName) == null ? void 0 : _b.toLowerCase()) !== "textarea") {
          const form = (_c = targetEl.closest) == null ? void 0 : _c.call(targetEl, "form");
          if (form) {
            if (typeof form.requestSubmit === "function") form.requestSubmit();
            else form.submit();
          }
        }
        return { success: true };
      }
      case "check": {
        const chk = action;
        const el = await waitForElement(action, { requireVisible: true });
        if (!el) return notFound(action);
        if (el.checked !== chk.checked) el.click();
        return { success: true };
      }
      case "upload": {
        console.warn("FlowMint: file upload cannot be replayed in-browser; skipping step.");
        return { success: true };
      }
      case "select": {
        const el = await waitForElement(action, { requireVisible: true });
        if (!el) return notFound(action);
        const selectAction = action;
        el.value = selectAction.value;
        el.dispatchEvent(new Event("change", { bubbles: true }));
        return { success: true };
      }
      case "hover": {
        const el = await waitForElement(action, { requireVisible: true });
        if (!el) return notFound(action);
        el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, view: window }));
        return { success: true };
      }
      case "scroll": {
        const scrollAction = action;
        window.scrollTo(scrollAction.scrollX ?? 0, scrollAction.scrollY ?? 0);
        return { success: true };
      }
      case "submit": {
        const el = await waitForElement(action);
        if (!el) return notFound(action);
        el.submit();
        return { success: true };
      }
      case "assert": {
        const assertAction = action;
        const el = await waitForElement(action);
        if (assertAction.assertionType === "url") {
          const expected2 = String(assertAction.expected);
          const pass2 = location.href === expected2 || location.href.endsWith(expected2);
          return pass2 ? { success: true } : { success: false, error: `Expected URL ${expected2}, got ${location.href}` };
        }
        if (!el && assertAction.assertionType !== "count") {
          return { success: false, error: `Element not found: ${action.selector || action.xpath}` };
        }
        let actual;
        switch (assertAction.assertionType) {
          case "text":
            actual = (_d = el == null ? void 0 : el.textContent) == null ? void 0 : _d.trim();
            break;
          case "visibility":
            actual = el ? el.offsetParent != null : false;
            break;
          case "value":
            actual = el == null ? void 0 : el.value;
            break;
          case "attribute":
            actual = assertAction.attribute ? (el == null ? void 0 : el.getAttribute(assertAction.attribute)) ?? void 0 : void 0;
            break;
          default:
            actual = (_e = el == null ? void 0 : el.textContent) == null ? void 0 : _e.trim();
        }
        const expected = assertAction.expected;
        const pass = String(actual) === String(expected);
        return pass ? { success: true } : { success: false, error: `Expected "${expected}", got "${actual}"` };
      }
      case "wait": {
        const waitAction = action;
        const ms = waitAction.duration ?? 1e3;
        await new Promise((r) => setTimeout(r, ms));
        return { success: true };
      }
      case "extract": {
        const extractAction = action;
        const el = await waitForElement(action);
        if (!el) return notFound(action);
        let extracted;
        switch (extractAction.extractType) {
          case "text":
            extracted = (el.textContent ?? "").trim();
            break;
          case "attribute":
            extracted = extractAction.attribute ? el.getAttribute(extractAction.attribute) ?? "" : "";
            break;
          case "value":
            extracted = el.value ?? "";
            break;
          default:
            extracted = (el.textContent ?? "").trim();
        }
        return { success: true, extractedValue: extracted };
      }
      default:
        return { success: false, error: `Unsupported action type: ${action.type}` };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}
init();

})();
