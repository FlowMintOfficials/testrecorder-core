# Testing Guide for FlowMint Recorder

This guide provides instructions for testing the FlowMint Recorder extension.

## Prerequisites

- Node.js 18+ and npm installed
- Chrome, Firefox, or Edge browser
- Basic understanding of browser extensions

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Build the extension:
   ```bash
   npm run build
   ```

3. Load the extension in your browser (see instructions below)

## Loading the Extension

### Chrome / Edge

1. Open `chrome://extensions/` (or `edge://extensions/`)
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the `dist` folder from the project directory
5. The extension should now appear in your extensions list

### Firefox

1. Open `about:debugging#/runtime/this-firefox`
2. Click "Load Temporary Add-on"
3. Navigate to the `dist` folder
4. Select the `manifest.json` file
5. The extension will be loaded temporarily

## Manual Testing Checklist

### Phase 1: Basic Functionality

- [ ] Extension loads without errors in Chrome
- [ ] Extension loads without errors in Firefox
- [ ] Extension loads without errors in Edge
- [ ] Side panel opens when clicking extension icon
- [ ] UI displays correctly (no layout issues)
- [ ] All components render without console errors

### Phase 2: Recording Actions

#### Navigate
- [ ] Start recording
- [ ] Navigate to a website (e.g., https://example.com)
- [ ] Navigation action appears in side panel
- [ ] Correct URL is captured

#### Click Actions
- [ ] Click on various elements (buttons, links, divs)
- [ ] Click actions appear in side panel
- [ ] Element selectors are generated
- [ ] Element text is captured for buttons/links
- [ ] Double-click is recorded correctly
- [ ] Right-click is recorded correctly

#### Form Input
- [ ] Type in text input field
- [ ] Type action appears in side panel
- [ ] Correct value is captured
- [ ] Type in textarea
- [ ] Type in password field (value captured)
- [ ] Type in email field

#### Select Dropdown
- [ ] Select option from dropdown
- [ ] Selected value is captured
- [ ] Selected label is captured

#### Form Submit
- [ ] Submit a form
- [ ] Submit action is recorded
- [ ] Form action URL is captured (if present)

### Phase 3: Recording Controls

- [ ] Start recording button works
- [ ] Recording indicator appears on page
- [ ] Pause button works
- [ ] Recording pauses (no new actions captured)
- [ ] Resume button works
- [ ] Recording resumes (new actions captured)
- [ ] Stop button works
- [ ] Recording indicator disappears from page

### Phase 4: Action Management

- [ ] All recorded actions are displayed
- [ ] Actions show correct icons
- [ ] Actions show correct descriptions
- [ ] Actions show timestamps
- [ ] Click to expand action shows details
- [ ] Selector is displayed correctly
- [ ] XPath is displayed (if generated)
- [ ] Edit action selector works
- [ ] Delete action works
- [ ] Clear all actions works
- [ ] Confirmation dialog appears when clearing

### Phase 5: Assertions

- [ ] Click "+ Add Assertion" button
- [ ] Assertion modal opens
- [ ] Select "Text Content" assertion type
  - [ ] Enter expected text
  - [ ] Save assertion
  - [ ] Assertion appears in action list
- [ ] Select "Visibility" assertion type
  - [ ] Choose visible/hidden
  - [ ] Save assertion
- [ ] Select "Attribute" assertion type
  - [ ] Enter attribute name
  - [ ] Enter expected value
  - [ ] Save assertion
- [ ] Select "Element Count" assertion type
  - [ ] Enter expected count
  - [ ] Save assertion
- [ ] Select "URL" assertion type
  - [ ] Enter expected URL
  - [ ] Save assertion
- [ ] Select "Input Value" assertion type
  - [ ] Enter expected value
  - [ ] Save assertion

### Phase 6: Export Functionality

#### JavaScript (Playwright)
- [ ] Select "JavaScript (Playwright)" from dropdown
- [ ] Code preview updates
- [ ] Generated code has proper syntax
- [ ] Copy to clipboard works
- [ ] "Copied!" feedback appears
- [ ] Download file works
- [ ] Downloaded file has .js extension
- [ ] Code includes all recorded actions
- [ ] Code includes assertions
- [ ] Test syntax is correct (no errors in code)

#### Python (Selenium)
- [ ] Select "Python (Selenium)" from dropdown
- [ ] Code preview updates
- [ ] Generated code has proper syntax
- [ ] Proper imports included
- [ ] Try-finally block present
- [ ] driver.quit() in finally block
- [ ] Copy to clipboard works
- [ ] Download file works
- [ ] Downloaded file has .py extension

#### Java (Selenium)
- [ ] Select "Java (Selenium)" from dropdown
- [ ] Code preview updates
- [ ] Generated code has proper syntax
- [ ] Proper imports included
- [ ] Class structure correct
- [ ] Try-finally block present
- [ ] Copy to clipboard works
- [ ] Download file works
- [ ] Downloaded file has .java extension

#### C# (Selenium)
- [ ] Select "C# (Selenium)" from dropdown
- [ ] Code preview updates
- [ ] Generated code has proper syntax
- [ ] Proper using statements
- [ ] Namespace and class structure correct
- [ ] Try-finally block present
- [ ] Copy to clipboard works
- [ ] Download file works
- [ ] Downloaded file has .cs extension

#### Ruby (Selenium)
- [ ] Select "Ruby (Selenium)" from dropdown
- [ ] Code preview updates
- [ ] Generated code has proper syntax
- [ ] Proper requires included
- [ ] Begin-ensure block present
- [ ] driver.quit in ensure block
- [ ] Copy to clipboard works
- [ ] Download file works
- [ ] Downloaded file has .rb extension

### Phase 6b: Data-driven & Suites

#### Data-driven
- [ ] Data-driven tab: declare variables, paste/import CSV or JSON
- [ ] Run with data: test runs once per row
- [ ] Variable interpolation in type/navigate steps (e.g. `{{username}}`)
- [ ] Extract value to variable from Actions tab

#### Test Suites
- [ ] Save test from Actions tab
- [ ] Suites tab: list saved tests, run test, run from step
- [ ] Rename saved test (edit icon in Suites list)

### Phase 7: Advanced Scenarios

#### Single Page Applications (SPAs)
- [ ] Test on React app (e.g., create-react-app demo)
- [ ] URL changes are captured
- [ ] Dynamic elements are recorded
- [ ] Actions work after navigation

#### Dynamic Content
- [ ] Test on site with AJAX content
- [ ] Dynamically added elements can be clicked
- [ ] Selectors work for dynamic elements

#### Multiple Tabs
- [ ] Start recording in Tab 1
- [ ] Switch to Tab 2
- [ ] Actions in Tab 1 still recorded
- [ ] Switch back to Tab 1
- [ ] Recording continues normally

#### Page Reload
- [ ] Start recording
- [ ] Record some actions
- [ ] Reload the page
- [ ] Previous actions still visible
- [ ] New actions can be recorded

#### Tab Close and Reopen
- [ ] Start recording
- [ ] Record some actions
- [ ] Close and reopen side panel
- [ ] Actions still visible
- [ ] Can continue recording

### Phase 8: Error Handling

- [ ] Invalid selector doesn't crash extension
- [ ] Missing element doesn't crash extension
- [ ] Network errors handled gracefully
- [ ] Storage quota exceeded handled
- [ ] Error boundary catches React errors
- [ ] Error messages are user-friendly
- [ ] Console shows debug info (not user-facing)

### Phase 9: UI/UX

- [ ] UI is responsive
- [ ] Buttons have hover states
- [ ] Loading states are clear
- [ ] No UI flickering
- [ ] Smooth animations
- [ ] Readable text (contrast)
- [ ] Icons are clear and meaningful
- [ ] Tooltips appear on hover
- [ ] Modal can be closed with X button
- [ ] Modal can be closed by clicking outside (if applicable)

### Phase 10: Performance

- [ ] Extension loads quickly (< 1s)
- [ ] Recording doesn't slow down browsing
- [ ] Large number of actions (100+) handled
- [ ] No memory leaks over time
- [ ] Export is fast (< 1s for 50 actions)

## Testing Real Websites

Test the extension on various real websites to ensure compatibility:

### E-commerce
- [ ] Amazon.com
- [ ] eBay.com
- [ ] Shopify demo store

### Social Media
- [ ] Twitter.com (X.com)
- [ ] Reddit.com
- [ ] LinkedIn.com

### Forms
- [ ] Google Forms
- [ ] Typeform
- [ ] Survey sites

### Complex SPAs
- [ ] Gmail
- [ ] Trello
- [ ] Notion

## Automated Testing

### Running Exported Tests

#### JavaScript (Playwright)
```bash
# Install Playwright
npm install -D @playwright/test

# Run exported test
npx playwright test exported-test.js
```

#### Python (Selenium)
```bash
# Install Selenium
pip install selenium

# Run exported test
python exported-test.py
```

## Reporting Issues

When reporting issues, include:

1. **Browser**: Chrome/Firefox/Edge and version
2. **Steps to reproduce**: Detailed steps
3. **Expected behavior**: What should happen
4. **Actual behavior**: What actually happens
5. **Screenshots**: If applicable
6. **Console errors**: Any error messages
7. **Recorded actions**: Export and attach (if relevant)

## Debugging Tips

### Check Console Logs

1. Open DevTools in the web page (F12)
2. Look for errors in Console tab
3. Filter by "FlowMint" to see extension logs

### Inspect Extension

1. Go to `chrome://extensions/`
2. Find FlowMint Recorder
3. Click "Inspect views: service worker"
4. Check Console for background errors

### Inspect Side Panel

1. Open side panel
2. Right-click in side panel
3. Select "Inspect"
4. Check Console for UI errors

### Clear Extension Data

If extension behaves unexpectedly:

```javascript
// Run in extension console
chrome.storage.local.clear(() => {
  console.log('Storage cleared');
  location.reload();
});
```

## Performance Profiling

### Check Memory Usage

1. Open Chrome Task Manager (Shift + Esc)
2. Find "Extension: FlowMint Recorder"
3. Monitor memory usage over time
4. Should stay under 50MB for normal usage

### Check CPU Usage

1. Record actions for 1 minute
2. Check CPU usage in Task Manager
3. Should stay under 5% when idle
4. Brief spikes during recording are normal

## Cross-Browser Compatibility

### Feature Support Matrix

| Feature | Chrome | Firefox | Edge |
|---------|--------|---------|------|
| Side Panel | ✅ | ⚠️ (fallback) | ✅ |
| Content Scripts | ✅ | ✅ | ✅ |
| Service Worker | ✅ | ✅ | ✅ |
| Storage API | ✅ | ✅ | ✅ |
| Clipboard API | ✅ | ✅ | ✅ |

⚠️ Firefox may use popup instead of side panel (different UI)

## Test Coverage Goals

- [ ] 100% of user-facing features tested
- [ ] All supported browsers tested
- [ ] 10+ different websites tested
- [ ] All export formats validated
- [ ] Edge cases documented

## Regression Testing

Before each release, run through:

1. Full manual testing checklist
2. Test on 5+ different websites
3. Export tests in all languages
4. Test in all supported browsers
5. Check console for any warnings

## Conclusion

Thorough testing ensures FlowMint Recorder provides a reliable, bug-free experience. Report any issues found during testing on GitHub.

---

Happy Testing! 🧪
