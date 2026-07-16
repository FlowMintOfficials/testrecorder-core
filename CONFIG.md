# Extension configuration (no code change)

You can manage the extension using **`public/extension-config.json`**. After editing, run `npm run build` and reload the extension in `chrome://extensions` to apply.

The built file is **`dist/extension-config.json`** (copied from `public/` during build). Edit `public/extension-config.json` in the repo; the build copies it to `dist/`.

---

## Config file location

| When        | File to edit              | Where it ends up        |
|------------|---------------------------|-------------------------|
| Development| `public/extension-config.json` | `dist/extension-config.json` after build |

Reload the extension after changing the file (no code change required).

---

## Schema overview

All keys are **optional**. Omit any section to keep built-in defaults.

```json
{
  "version": 1,
  "branding": { ... },
  "defaults": { "settings": { ... } },
  "features": { ... },
  "limits": { ... }
}
```

---

### `branding`

UI strings and links (for white-label or custom deployment).

| Key          | Type   | Description |
|-------------|--------|-------------|
| `appName`   | string | App name (e.g. sidebar header). |
| `tagline`   | string | Short tagline under the name. |
| `upgradeUrl`| string | URL for “Upgrade” / Pro. |
| `privacyUrl`| string | Privacy policy URL. |
| `termsUrl`  | string | Terms of service URL. |

---

### `defaults.settings`

Override **default** extension settings (before user changes). User settings in storage still take precedence.

Nested keys match `ExtensionSettings`. Only set keys you want to override.

**Recording**

- `recording.autoSave`, `showNotifications`, `recordHovers`, `recordKeystrokes`, `smartWaits`, `pauseOnBlur` (booleans)

**Selectors**

- `selectors.preferDataTestId`, `preferAriaLabels`, `useXPath`, `shortSelectors` (booleans)
- `selectors.xpathType`: `"relative"` | `"absolute"`
- `selectors.locatorPreferenceOrder`: `["id", "xpath", "css"]` (order matters)

**Export**

- `export.defaultLanguage`: `"javascript"` | `"python"` | `"java"` | `"csharp"` | `"ruby"`
- `export.indentSize`: `"2"` | `"4"`
- `export.includeComments`, `useAsync` (booleans)

**Advanced**

- `advanced.developerMode`, `debugLogs`, `experimentalFeatures` (booleans)

Example: set default export language to Python:

```json
"defaults": {
  "settings": {
    "export": {
      "defaultLanguage": "python"
    }
  }
}
```

---

### `features`

Pro feature list and labels (for future use; full wiring can be added later).

| Key                    | Type  | Description |
|------------------------|-------|-------------|
| `proFeaturesList`      | array | Pro feature IDs. Omit to use built-in list. |
| `featureLabels`        | object| Override labels: `{ "playback": "Run tests" }`. |
| `defaultUnlockedForDev`| boolean | Deprecated; no longer used. Pro is unlocked by license or premium flag only. |

---

### `limits`

Optional limits (for future use; enforcement can be added in code).

| Key                | Type  | Description |
|--------------------|-------|-------------|
| `maxActionsPerTest`| number| Max actions per test (0 = no limit). |
| `maxTestsPerSuite` | number| Max tests per suite (0 = no limit). |

---

### `aiExport` (Pro)

Where to configure and where the extension calls the AI endpoint.

| Key         | Type  | Description |
|-------------|-------|-------------|
| `endpoint`  | string| **Where to config:** Your backend URL. Example: `"https://your-api.com/api/ai-export"`. Leave `""` to disable. |

**Where the call happens:** In the **Export** tab, when a Pro user clicks **Generate with AI**, the extension sends a **POST** request to `aiExport.endpoint` with:

- **Request body:** `{ "testName": string, "actions": Action[], "frameworkId": string }`  
  - `frameworkId` is one of: `python_pytest`, `python_behave`, `javascript_playwright_jest`.
- **Expected response:** `{ "code": string }` (generated code) or `{ "error": string }` on failure.  
  - HTTP status should be 2xx for success; extension also checks for `code` in the JSON.

**Config file:** Edit `public/extension-config.json` → set `aiExport.endpoint` to your backend URL → run `npm run build` → reload the extension. Keep your API key on the server; the extension does not send any key.

---

### `export.proLanguages` (Pro)

Which export languages require Pro. Languages in this list show “(Pro)” in the dropdown and require Pro to copy or download code.

| Key            | Type  | Description |
|----------------|-------|-------------|
| `proLanguages` | array | Language IDs that require Pro: `javascript`, `python`, `java`, `csharp`, `ruby`. Example: `["python", "javascript"]` = Python and JavaScript export are paid; Java, C#, Ruby remain free. Omit or `[]` = all languages free. |

**Example:** `"export": { "proLanguages": ["python", "javascript"] }` — only Python and JavaScript export are Pro; Java, C#, Ruby are free.

---

## Current behavior

- **Settings**: `loadSettings()` merges: code defaults → **config.defaults.settings** → stored user settings. So config can set org-wide defaults without touching code.
- **Branding / features / limits**: Types and loader are in place; UI and entitlements can be wired to `loadExtensionConfig()` where needed (e.g. sidebar app name, Pro list, limits).

---

## Example: org defaults

```json
{
  "version": 1,
  "branding": {
    "appName": "Acme Test Recorder",
    "tagline": "QA Recorder"
  },
  "defaults": {
    "settings": {
      "export": {
        "defaultLanguage": "python",
        "indentSize": "4"
      },
      "selectors": {
        "locatorPreferenceOrder": ["id", "css", "xpath"]
      }
    }
  }
}
```

Edit `public/extension-config.json`, run `npm run build`, reload the extension to apply.
