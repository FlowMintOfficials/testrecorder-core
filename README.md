# FlowMint Recorder

**Record browser tests and export to code** — a Chrome extension for test automation. Record clicks, typing, and navigation; add assertions (text, visibility, URL); export to **Playwright** (JavaScript), **Python**, **Java**, **C#**, or **Ruby**. Data-driven tests (CSV/JSON), test suites, and multi-language export in one extension.

## Why FlowMint

Compared to other recorders we tested:

- **Playwright Codegen** — JavaScript only; no export to Python, Java, C#, or Ruby.
- **Selenium IDE** — Outdated UI; no built-in assertions or validation flows.
- **Others** — Often limited to a single language or missing assertions, data-driven runs, or test suites.

FlowMint gives you **multi-language export** (JS, Python, Java, C#, Ruby), **inbuilt assertions and validations** (text, visibility, URL, etc.) from the side panel or floating toolbar, **data-driven tests** (CSV/JSON, run once per row), and **test suites** so you can save and run tests without leaving the browser. (V2 will add account + cloud sync so tests survive reinstalls and profile switches.)

## Quick start

1. **Install & build**
   ```bash
   npm install
   npm run build
   ```

2. **Load the extension**
   - **Chrome/Edge**: `chrome://extensions/` (or `edge://extensions/`) → Enable Developer mode → Load unpacked → select the `dist` folder.
   - **Firefox**: `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → select `dist/manifest.json`.

3. **Record**
   - Click the extension icon → open side panel → **Start Recording** → interact with any site → **Stop Recording** → export to your preferred language.

For development: `npm run dev` (rebuilds on save; reload the extension and refresh the page after changes).

---

## Latest changes (v3)

- **Steps (renamed from Actions)** — The main recording tab is now labeled **Steps**; "Recorded Steps" and copy updated across the app.
- **Pro info popup** — When you open the extension and don’t have Pro, a dismissible popup explains Pro features (Run test, Move up/down, Duplicate, Test Suites). **Maybe later** closes it; **Upgrade to Pro** opens the upgrade modal (URL from config).
- **Upgrade URL from config** — The "Upgrade to Pro" button (Suites, Data-driven, paywall modal) uses `branding.upgradeUrl` in `public/extension-config.json`. Leave empty for default (flowmint.com/pro).
- **Pro License in Settings** — The Pro license / Activate license block is at the **top** of Settings (below Quick Actions). License activation placeholder: "Paste your license token from email".
- **No dev override** — The "Unlock Pro features (dev)" setting was removed. Pro is enabled only by activating a license (or premium flag) in Settings.
- **Start Recording tooltip** — Hover over **Start Recording** to see: "This extension will minimize while recording."
- **Cleanup for v3** — Removed unused docs (Plan, NEXT, ROADMAP_V2, PRELAUNCH, CONTRIBUTING) and dead code (TabNavigation component, Header component). Tab type lives in `src/types/tabs.ts`.

---

## Features

- **Smart action recording**: Clicks, typing, navigation, selects, hover, scroll, form submit
- **Selector generation**: Prioritizes `data-testid`, `id`, ARIA labels, then fallbacks
- **Assertions**: Text, visibility, attribute, element count, URL, input value (from side panel or floating toolbar)
- **Floating toolbar**: Add assertions, wait, assert URL while on the page (icon-only with tooltips)
- **Data-driven tests**: Extract values to variables; CSV/JSON data source; run test once per row; variable interpolation in steps
- **Test suites**: Save tests, organize in Suites tab, rename tests, run from step, reorder/duplicate (Pro)
- **Multi-language export**: JavaScript (Playwright), Python, Java, C#, Ruby
- **Configuration**: Branding and defaults via `public/extension-config.json` — see [CONFIG.md](CONFIG.md)

## Tech stack

- React 18, TypeScript, Vite, Tailwind CSS, Zustand, Lucide React
- Chrome Extension Manifest V3 with WebExtension Polyfill

## Project structure

```
Record_Project/
├── src/
│   ├── sidepanel/          # React side panel UI
│   ├── content/            # Recorder + floating toolbar
│   ├── background/         # Service worker
│   ├── exporters/         # Code generators
│   ├── types/             # TypeScript definitions
│   └── utils/             # Shared utilities
├── public/
│   ├── extension-config.json   # Config (branding, defaults) — edit here, build copies to dist
│   └── icons/
├── sample-data/           # Sample CSV/JSON for data-driven tests
├── manifest.json
└── dist/                  # Build output (load this in the browser)
```

## Usage

1. Open the side panel (extension icon).
2. Optionally enter a test name before starting.
3. **Start Recording** → navigate and interact; actions appear in the panel.
4. Add assertions via the **+** next to an action or via the **floating toolbar** on the page (assert text, wait, assert URL).
5. Use the **Data-driven** tab to define variables, paste/import CSV or JSON, and run the test once per row.
6. Use the **Suites** tab to save tests and run them later; you can rename tests from the Suites list.
7. **Stop Recording** → choose language in Export → **Copy Code** or **Download**.

### Export languages

- JavaScript (Playwright)
- Python, Java, C#, Ruby (Selenium)

Generated code includes assertions and, for data-driven tests, variable interpolation.

## Build commands

| Command            | Description                    |
|--------------------|--------------------------------|
| `npm run build`    | Production build to `dist/`    |
| `npm run dev`      | Watch mode (rebuild on save)   |
| `npm run type-check` | TypeScript check only        |

After changing code: reload the extension in `chrome://extensions/` and refresh the page you’re testing.

## Configuration

Extension branding and default settings are controlled by **`public/extension-config.json`**. Edit that file, run `npm run build`, and reload the extension — no code change needed. See [CONFIG.md](CONFIG.md) for schema and examples.

## Browser support

- Chrome 114+, Edge 114+, Firefox 109+ (with webextension-polyfill)

## Documentation

| Doc               | Purpose                          |
|-------------------|-----------------------------------|
| [CONFIG.md](CONFIG.md)       | Extension config (branding, defaults) |
| [TESTING.md](TESTING.md)     | Manual testing checklist         |
| [PRIVACY.md](PRIVACY.md)     | Privacy policy                   |
| [STORE_LISTING.md](STORE_LISTING.md) | Chrome Web Store copy (SEO-friendly) |
| [Github_docs/README.md](Github_docs/README.md) | Landing page & GitHub Pages |
| [Github_docs/django_license_system/docs/LICENSING.md](Github_docs/django_license_system/docs/LICENSING.md) | License system (offline/online validation) |
| [sample-data/README.md](sample-data/README.md) | Sample data-driven CSV/JSON |

## Privacy

Data is stored locally only; no external servers, analytics, or telemetry. See [PRIVACY.md](PRIVACY.md).

## License

MIT — see [LICENSE](LICENSE).

---

## Search keywords (SEO)

People searching for these terms can find FlowMint Recorder:

- **Chrome extension:** record browser tests, record and export tests, browser test recorder, test automation extension
- **Export:** export Playwright to Python, record Playwright test, Selenium recorder, export to Java C# Ruby
- **Features:** data-driven test recorder, assertion recorder, test suite extension, record assertions browser
- **Alternatives:** Playwright Codegen alternative, Selenium IDE alternative, browser automation recorder

**Web:** Enable GitHub Pages (Settings → Pages → Source: deploy from branch → folder: `Github_docs/` or `docs/`) to get a public landing page that Google can index.

---

Built with ❤️ by FlowMint Team
