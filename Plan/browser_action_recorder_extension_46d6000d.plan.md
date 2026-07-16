---
name: Browser Action Recorder Extension
overview: Build a modern, cross-browser action recording extension using React + TypeScript with Manifest V3. The extension will record user actions via content scripts, display them in a side panel UI, support smart assertions, and export to multiple programming languages (JS, Python, Java, C#, Ruby).
todos:
  - id: phase1_setup
    content: "Phase 1: Set up project foundation with Vite, React, TypeScript, Tailwind, and Manifest V3"
    status: completed
  - id: phase2_recording
    content: "Phase 2: Build content script recorder with smart selector generation and event capture"
    status: completed
  - id: phase3_ui
    content: "Phase 3: Create side panel UI with recording controls and action list"
    status: completed
  - id: phase3_test
    content: "Testing Checkpoint: Test full recording flow in Chrome, Firefox, and Edge"
    status: completed
  - id: phase4_assertions
    content: "Phase 4: Implement smart assertions with UI and recorder integration"
    status: completed
  - id: phase5_export
    content: "Phase 5: Build multi-language export system (JS, Python, Java, C#, Ruby)"
    status: completed
  - id: phase5_test
    content: "Testing Checkpoint: Test exports in all languages and verify syntax"
    status: completed
  - id: phase6_polish
    content: "Phase 6: Add error handling, documentation, and final cross-browser testing"
    status: completed
isProject: false
---

# Browser Action Recorder Extension - Implementation Plan

## Architecture Overview

```mermaid
graph TB
    SidePanel[Side Panel UI<br/>React + TypeScript]
    ServiceWorker[Background Service Worker]
    ContentScript[Content Script<br/>Action Recorder]
    WebPage[User's Web Page]
    Storage[Chrome Storage API]
    Exporter[Multi-Language Exporter]
    
    SidePanel <-->|Messages| ServiceWorker
    ServiceWorker <-->|Messages| ContentScript
    ContentScript -->|Monitors| WebPage
    ServiceWorker <-->|Persist Data| Storage
    SidePanel -->|Export Request| Exporter
    Storage -->|Test Data| Exporter
```



## Tech Stack

- **Framework**: React 18 + TypeScript
- **Build Tool**: Vite (fast, modern, supports HMR for extensions)
- **Styling**: Tailwind CSS (modern, utility-first)
- **State Management**: Zustand (lightweight, simple)
- **Icons**: Lucide React (modern icon library)
- **Extension API**: WebExtension Polyfill (cross-browser compatibility)

## Project Structure

```
Record_Project/
├── manifest.json                 # Manifest V3 configuration
├── package.json
├── tsconfig.json
├── vite.config.ts               # Vite build for extension
├── tailwind.config.js
├── src/
│   ├── sidepanel/              # Side panel UI (React)
│   │   ├── App.tsx             # Main side panel component
│   │   ├── components/
│   │   │   ├── RecordingControls.tsx
│   │   │   ├── ActionList.tsx
│   │   │   ├── ActionItem.tsx
│   │   │   └── ExportPanel.tsx
│   │   ├── store/
│   │   │   └── recordingStore.ts  # Zustand store
│   │   ├── index.tsx
│   │   └── index.html
│   ├── content/                # Content scripts
│   │   ├── recorder.ts         # Main recording logic
│   │   ├── domObserver.ts      # DOM event listener
│   │   └── selectorGenerator.ts # Smart CSS selector generation
│   ├── background/             # Service worker
│   │   └── service-worker.ts   # Background coordination
│   ├── exporters/              # Code generators
│   │   ├── base.ts             # Base exporter interface
│   │   ├── javascript.ts       # Playwright/Puppeteer
│   │   ├── python.ts           # Selenium Python
│   │   ├── java.ts             # Selenium Java
│   │   ├── csharp.ts           # Selenium C#
│   │   └── ruby.ts             # Selenium Ruby
│   ├── types/                  # Shared TypeScript types
│   │   └── actions.ts          # Action type definitions
│   └── utils/                  # Shared utilities
│       └── messaging.ts        # Message passing helpers
├── public/
│   ├── icons/                  # Extension icons (16, 32, 48, 128)
│   └── assets/
└── dist/                       # Build output (gitignored)
```

## Phase 1: Project Foundation & Setup

**Objective**: Set up the development environment with proper tooling and create the basic extension structure.

### 1.1 Initialize Project

- Create `package.json` with dependencies:
  - React 18, TypeScript, Vite
  - Tailwind CSS, PostCSS, Autoprefixer
  - Zustand for state management
  - webextension-polyfill for cross-browser support
  - Lucide React for icons
- Configure `tsconfig.json` with strict mode
- Set up `vite.config.ts` for multi-entry extension build (side panel, content script, service worker)
- Configure Tailwind CSS

### 1.2 Create Manifest V3 Configuration

Create `manifest.json` with:

- Cross-browser compatible Manifest V3 structure
- Side panel declaration with `side_panel` API
- Content scripts injection (match all URLs, run at document_start)
- Background service worker
- Permissions: `storage`, `activeTab`, `scripting`, `sidePanel`, `tabs`
- Host permissions for recording on all sites

### 1.3 Setup Build System

- Configure Vite to:
  - Bundle side panel (React app)
  - Bundle content script (vanilla TS)
  - Bundle service worker (vanilla TS)
  - Copy manifest.json and assets to dist/
  - Support HMR for development
- Add build scripts: `dev`, `build`, `watch`

## Phase 2: Core Recording Infrastructure

**Objective**: Build the content script that captures user actions on web pages.

### 2.1 Action Type System

Create `src/types/actions.ts`:

```typescript
interface BaseAction {
  id: string;
  type: ActionType;
  timestamp: number;
  selector: string;
  xpath?: string;
}

interface ClickAction extends BaseAction {
  type: 'click';
  coordinates: { x: number; y: number };
}

interface TypeAction extends BaseAction {
  type: 'type';
  value: string;
  inputType: 'text' | 'password' | 'email' | etc;
}

interface NavigateAction extends BaseAction {
  type: 'navigate';
  url: string;
}

// More action types: select, hover, doubleClick, rightClick, scroll, etc.
```

### 2.2 Smart Selector Generation

Create `src/content/selectorGenerator.ts`:

- Generate unique, stable CSS selectors prioritizing:
  1. `data-testid` attributes
  2. `id` attributes
  3. Unique class combinations
  4. ARIA labels
  5. Text content (for links/buttons)
  6. Positional selectors (as fallback)
- Generate XPath as alternative
- Validate selector uniqueness

### 2.3 DOM Event Recorder

Create `src/content/recorder.ts`:

- Listen to DOM events when recording is active:
  - `click`, `dblclick`, `contextmenu`
  - `input`, `change` (for form fields)
  - `submit` (for forms)
  - `keydown` (for keyboard shortcuts)
  - `mouseover` (for hovers)
- Capture element information and generate selectors
- Send actions to service worker via messaging
- Visual feedback (highlight elements on hover during recording)

### 2.4 Service Worker Coordination

Create `src/background/service-worker.ts`:

- Receive actions from content scripts
- Store actions in `chrome.storage.local`
- Manage recording state (start, stop, pause)
- Broadcast recording status to side panel
- Handle tab switching and navigation events

## Phase 3: Side Panel UI (React)

**Objective**: Build the modern, intuitive side panel interface for controlling recordings and viewing actions.

### 3.1 State Management

Create `src/sidepanel/store/recordingStore.ts`:

```typescript
interface RecordingStore {
  isRecording: boolean;
  isPaused: boolean;
  actions: Action[];
  currentTest: Test | null;
  
  startRecording: () => void;
  stopRecording: () => void;
  pauseRecording: () => void;
  addAction: (action: Action) => void;
  removeAction: (id: string) => void;
  updateAction: (id: string, updates: Partial<Action>) => void;
}
```

### 3.2 Recording Controls Component

Create `src/sidepanel/components/RecordingControls.tsx`:

- Record button (red dot, pulsing when active)
- Pause button
- Stop button
- New test button
- Test name input field
- Status indicator (recording/paused/idle)
- Modern, clean design with Tailwind CSS

### 3.3 Action List Component

Create `src/sidepanel/components/ActionList.tsx`:

- Display recorded actions in chronological order
- Each action shows:
  - Icon (based on action type)
  - Action description (e.g., "Click button 'Submit'")
  - Selector preview
  - Timestamp
- Edit action inline
- Delete action
- Reorder actions (drag-and-drop in future iteration)
- Add assertion button for each action

### 3.4 Main App Component

Create `src/sidepanel/App.tsx`:

- Layout with header, controls, action list, footer
- Message listener for actions from service worker
- Connect to Zustand store
- Handle recording lifecycle
- Modern gradient design with smooth animations

**Testing Checkpoint**: After Phase 3, test the recording flow:

1. Load extension in Chrome
2. Open side panel
3. Start recording
4. Navigate to a test website
5. Perform actions (click, type, navigate)
6. Verify actions appear in side panel in real-time
7. Test pause/stop functionality
8. Test cross-browser (Firefox, Edge)

## Phase 4: Smart Assertions

**Objective**: Implement the priority advanced feature - smart assertions.

### 4.1 Assertion Types

Create assertion system in `src/types/actions.ts`:

```typescript
interface AssertAction extends BaseAction {
  type: 'assert';
  assertionType: 'text' | 'visibility' | 'attribute' | 'count';
  expected: any;
  attribute?: string;
}
```

### 4.2 Assertion UI

Create `src/sidepanel/components/AssertionModal.tsx`:

- Modal dialog for adding assertions
- Assertion type selector (dropdown)
- Expected value input
- For element assertions:
  - Text contains/equals
  - Element is visible/hidden
  - Attribute value check
  - Element count

### 4.3 Assertion Recorder

Update `src/content/recorder.ts`:

- Add context menu integration (right-click element)
- "Add assertion" option
- Capture current element state
- Suggest assertion types based on element

## Phase 5: Multi-Language Export System

**Objective**: Generate executable test code in multiple languages.

### 5.1 Base Exporter Interface

Create `src/exporters/base.ts`:

```typescript
interface Exporter {
  export(test: Test): string;
  getFileExtension(): string;
  getLanguageName(): string;
}
```

### 5.2 Language-Specific Exporters

Implement exporters for each language:

**JavaScript (Playwright)** - `src/exporters/javascript.ts`:

```javascript
// Example output:
const { test, expect } = require('@playwright/test');

test('recorded test', async ({ page }) => {
  await page.goto('https://example.com');
  await page.click('[data-testid="submit"]');
  await page.fill('#email', 'test@example.com');
  await expect(page.locator('.message')).toBeVisible();
});
```

**Python (Selenium)** - `src/exporters/python.ts`:

```python
# Example output:
from selenium import webdriver
from selenium.webdriver.common.by import By

driver = webdriver.Chrome()
driver.get('https://example.com')
driver.find_element(By.CSS_SELECTOR, '[data-testid="submit"]').click()
driver.find_element(By.ID, 'email').send_keys('test@example.com')
```

Similar implementations for Java, C#, and Ruby.

### 5.3 Export Panel UI

Create `src/sidepanel/components/ExportPanel.tsx`:

- Language selector dropdown
- Preview of generated code (syntax highlighted)
- Copy to clipboard button
- Download as file button
- Export options (include comments, add waits, etc.)

**Testing Checkpoint**: After Phase 5, test exports:

1. Record a test with multiple action types
2. Add assertions
3. Export to each language
4. Verify syntax correctness
5. Actually run exported tests (manual verification)

## Phase 6: Polish & Cross-Browser Testing

**Objective**: Ensure production-quality code and cross-browser compatibility.

### 6.1 Error Handling

- Graceful failures for selector generation
- Handle dynamic content
- Recover from content script crashes
- User-friendly error messages

### 6.2 Documentation

- Inline JSDoc comments for all public functions
- README.md with:
  - Installation instructions
  - Usage guide with screenshots
  - Architecture overview
  - Development setup
- CONTRIBUTING.md for future contributors

### 6.3 Extension Store Compliance

- Privacy policy (no data collection statement)
- Screenshots for store listing
- Detailed description
- Icons in all required sizes (16, 32, 48, 128)

### 6.4 Cross-Browser Testing

- Test all features in Chrome, Firefox, and Edge
- Fix browser-specific issues
- Ensure webextension-polyfill works correctly

## Development Guidelines

### Code Quality Standards

- **TypeScript**: Strict mode enabled, no `any` types
- **React**: Functional components with hooks
- **Naming**: camelCase for variables/functions, PascalCase for components
- **File Organization**: One component per file, co-locate styles
- **Comments**: JSDoc for public APIs, inline comments for complex logic
- **Error Handling**: Try-catch blocks with meaningful error messages
- **Logging**: Use `console.debug` for development, removable in production

### Extension Policy Compliance

- **Permissions**: Request only necessary permissions, with clear justification
- **Content Security Policy**: No inline scripts, use nonce for dynamic content
- **Data Privacy**: All data stored locally, no external servers
- **Manifest V3**: Use service workers (not background pages)

### Testing Strategy

- **Manual Testing**: After each phase, verify functionality end-to-end
- **Cross-Browser**: Test in Chrome DevTools → Firefox → Edge
- **Real Websites**: Test on various sites (forms, SPAs, dynamic content)
- **Edge Cases**: Test with iframes, shadow DOM, dynamic elements

## Feature Roadmap (Future Iterations)

After completing the core extension:

- Variables and data-driven tests (Phase 7)
- Conditional logic and loops (Phase 8)
- Screenshot capture (Phase 9)
- Test suites and organization (Phase 10)
- Cloud sync (optional, Phase 11)

