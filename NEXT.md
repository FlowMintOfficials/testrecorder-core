# What’s Next — FlowMint Recorder

One place for **all** possible next steps: features, UX, tech, and docs.  
Use this to pick the next thing to build or improve.

---

## Done (shipped)

- **Variables & data-driven tests**: Extract values to variables; CSV/JSON data source; import file; run test once per row; variable interpolation; Data-driven tab.
- **Test Suites**: Save tests, Suites tab, run from step, reorder/duplicate (Pro).
- **Rename test**: Rename saved tests from Suites panel.
- **Floating toolbar**: Assertions, wait, assert URL on page (icon-only with tooltips).
- **Centralized config**: `public/extension-config.json` for branding and defaults (see [CONFIG.md](CONFIG.md)).
- **Test naming**: User-entered test name preserved when stopping recording.
- **Conditional logic (export only)**: If/else, for, while, switch: wrap step ranges in the Export tab; applied in generated code for JS, Python, Java, C#, Ruby.
- **Dark mode**: Theme toggle in Settings → Appearance (Light / Dark / System); respects OS preference; dark: styles across panels.
- **Onboarding / tooltips**: WelcomeGuide with 5-step quick start, expandable “More tips”, Data-driven & Suites; “Show welcome guide again” in Settings.

---

## Quick reference

- **Current state**: Recording, playback, Pro gating, Test Suites, assertions, wait/scroll, run-from-step, selector edit, multi-language export (JS/Python/Java/C#/Ruby), data-driven tests, floating toolbar, extension config, conditional logic (export-only), dark mode, onboarding/tips.
- **Pro features**: Run test, reorder/duplicate, Test Suites, record assertions, insert wait, record scroll, run from step, edit selector.

---

## 1. Features (product)

| # | Idea | Notes |
|---|------|--------|
| 1 | ~~Variables & data-driven tests~~ | ✅ Done. |
| 2 | ~~Conditional logic~~ | ✅ Done (export only): if/for/while/switch in Export tab; all 5 languages. |
| 3 | **Screenshot capture** | Auto screenshot per step; screenshot on failure; optional visual diff. |
| 4 | **Suite-level setup/teardown** | Global before/after for a suite; run order and dependencies. |
| 5 | **More assertion types** | Cookie, localStorage, network request/response, focus, enabled/disabled. |
| 6 | **Drag-and-drop reorder** | Reorder steps by dragging in the action list (in addition to up/down). |
| 7 | ~~Rename / duplicate test~~ | ✅ Rename from Suites panel done; duplicate still possible future. |
| 8 | **Import test from file** | Load test from JSON/file (mirror of export). |
| 9 | **Undo / redo** | Undo last action add/delete/reorder (local session). |
| 10 | **Keyboard shortcuts** | Start/stop recording, run test, etc. from side panel. |
| 11 | **More export targets** | e.g. Cypress, Puppeteer, WebdriverIO, or more Selenium variants. |
| 12 | **License / Pro activation** | Real license key validation (backend or signed payload) instead of dev override only. |

---

## 2. UX & UI

| # | Idea | Notes |
|---|------|--------|
| 13 | **Toast notifications** | Replace `alert()` with toasts for success/error (e.g. “Test saved”, “Export copied”). |
| 14 | **Empty states** | Clear empty state for Suites, Export, Action list with one CTA. |
| 15 | **Step search/filter** | Filter actions by type or text (e.g. “click”, “type”). |
| 16 | **Bulk actions** | Select multiple steps → delete, disable, or move. |
| 17 | ~~Dark mode~~ | Done: Settings → Appearance (Light/Dark/System); dark: styles. |
| 18 | ~~Onboarding / tooltips~~ | Done: WelcomeGuide 5-step + “More tips”; “Show welcome again” in Settings. |
| 19 | **Collapse/expand all** | One click to collapse or expand all steps in the list. |
| 20 | **Step timestamps** | Show relative time per step (e.g. “2s ago”) for debugging. |
| 21 | **Copy single step as code** | Export just one action to a snippet in selected language. |
| 22 | **Accessibility** | Full keyboard nav, ARIA, focus management in modals and list. |

---

## 3. Technical & quality

| # | Idea | Notes |
|---|------|--------|
| 23 | **Unit tests** | Vitest (or Jest) for stores, exporters, utils. |
| 24 | **E2E / integration tests** | Playwright (or similar) for side panel + content script flows. |
| 25 | **ESLint + Prettier** | Enforce style and catch issues (README mentions “to be configured”). |
| 26 | **Error reporting** | Optional crash/error reporting (e.g. Sentry) behind opt-in. |
| 27 | **Stricter types** | Remove remaining `any` if any; stricter action/export types. |
| 28 | **Performance** | Virtualize long action lists; lazy-load heavy panels. |
| 29 | **Service worker lifecycle** | Handle suspend/restore; persist state across SW restarts. |
| 30 | **Content script robustness** | Retry inject; handle SPA navigations; iframe handling. |

---

## 4. Documentation & DX

| # | Idea | Notes |
|---|------|--------|
| 31 | ~~Single start-here doc~~ | Done: README is the single entry point; links to CONFIG, TESTING, CONTRIBUTING, PRIVACY, NEXT. |
| 32 | **Architecture diagram** | One diagram (e.g. Mermaid) for panel ↔ background ↔ content. |
| 33 | **Changelog** | CHANGELOG.md for releases and notable changes. |
| 34 | **Contributing** | Update CONTRIBUTING.md with branch strategy, how to run tests, how to test the extension. |
| 35 | **API overview** | Short doc for background message types and payloads (or link to types). |
| 36 | **Export format spec** | Document expected JSON shape for tests (for import/export and tools). |

---

## 5. Pro & monetization (if applicable)

| # | Idea | Notes |
|---|------|--------|
| 37 | **License key flow** | UI to enter key; validate against backend or signed token. |
| 38 | **Usage/analytics (opt-in)** | Anonymous usage stats for Pro features (with consent). |
| 39 | **Trial period** | Time-limited Pro trial (e.g. 7 days) stored locally or via backend. |
| 40 | **Feature flags** | Remote or config-driven flags for gradual rollout of Pro features. |

---

## 6. Nice-to-have / later

| # | Idea | Notes |
|---|------|--------|
| 41 | **Cloud sync** | Save/load tests from cloud; optional team sharing. |
| 42 | **CI snippet** | “Copy CI command” (e.g. npm script) for Playwright/Python. |
| 43 | **Multi-tab recording** | Record actions across multiple tabs in one test. |
| 44 | **Plugin / extension point** | Allow third-party “steps” or exporters via a simple plugin API. |

---

## How to use this doc

- **Pick one** from any section and add it to your sprint or backlog.
- **Mark done**: When you ship something, add it to Done (shipped) above and strikethrough the row (e.g. ~~Conditional logic~~).
- **Edit freely**: Add new rows, change priority, or split sections (e.g. “P0”, “P1”, “Later”).

If you prefer a single ordered list instead of tables, use a flat “Next” list and sort by priority.
