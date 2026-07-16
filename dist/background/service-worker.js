import { a as interpolate, o as onMessage, b as sendToTab } from "../assets/interpolation-CK3tyyZz.js";
function parseCsvToRows(content) {
  const trimmed = content.trim();
  if (!trimmed) return [];
  const lines = trimmed.split(/\r?\n/).map((line) => line.trim());
  if (lines.length === 0) return [];
  const header = parseCsvLine(lines[0]);
  if (header.length === 0) return [];
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const row = {};
    header.forEach((key, idx) => {
      row[key] = values[idx] ?? "";
    });
    rows.push(row);
  }
  return rows;
}
function parseCsvLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      inQuotes = !inQuotes;
    } else if (inQuotes) {
      if (c === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        current += c;
      }
    } else if (c === ",") {
      result.push(current.trim());
      current = "";
    } else {
      current += c;
    }
  }
  result.push(current.trim());
  return result;
}
function parseJsonToRows(content) {
  const trimmed = content.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed.filter((item) => item != null && typeof item === "object");
    }
    if (parsed != null && typeof parsed === "object") {
      return [parsed];
    }
    return [];
  } catch {
    return [];
  }
}
function parseDataSource(source) {
  if (source.type === "csv") {
    return parseCsvToRows(source.content);
  }
  return parseJsonToRows(source.content);
}
function interpolateAction(action, vars) {
  const interp = (s) => interpolate(s, vars);
  switch (action.type) {
    case "navigate": {
      const a = action;
      return { ...a, url: interp(a.url), selector: interp(a.selector), description: interp(a.description) };
    }
    case "type": {
      const a = action;
      return {
        ...a,
        value: interp(a.value),
        selector: interp(a.selector),
        description: interp(a.description),
        ...a.idSelector && { idSelector: interp(a.idSelector) },
        ...a.xpath && { xpath: interp(a.xpath) }
      };
    }
    case "select": {
      const a = action;
      return {
        ...a,
        value: interp(a.value),
        selector: interp(a.selector),
        description: interp(a.description),
        ...a.idSelector && { idSelector: interp(a.idSelector) },
        ...a.xpath && { xpath: interp(a.xpath) }
      };
    }
    case "assert": {
      const a = action;
      const expected = typeof a.expected === "string" ? interp(a.expected) : a.expected;
      return {
        ...a,
        expected,
        selector: interp(a.selector),
        description: interp(a.description),
        ...a.attribute && { attribute: interp(a.attribute) },
        ...a.idSelector && { idSelector: interp(a.idSelector) },
        ...a.xpath && { xpath: interp(a.xpath) }
      };
    }
    case "extract": {
      const a = action;
      return {
        ...a,
        selector: interp(a.selector),
        description: interp(a.description),
        ...a.attribute && { attribute: interp(a.attribute) },
        ...a.idSelector && { idSelector: interp(a.idSelector) },
        ...a.xpath && { xpath: interp(a.xpath) }
      };
    }
    default: {
      const a = { ...action };
      a.selector = interp(action.selector);
      a.description = interp(action.description);
      if (action.idSelector) a.idSelector = interp(action.idSelector);
      if (action.xpath) a.xpath = interp(action.xpath);
      return a;
    }
  }
}
let recordingState = {
  isRecording: false,
  isPaused: false,
  activeTabId: void 0
};
let currentTest = null;
let actions = [];
async function getIsPremium() {
  return true;
}
function init() {
  console.log("FlowMint Recorder: Service worker initialized");
  loadState();
  setupMessageListeners();
  chrome.action.onClicked.addListener(async (tab) => {
    console.log("Extension icon clicked for tab:", tab.id);
    if (tab.id && isValidRecordingUrl(tab.url)) {
      await chrome.storage.local.set({ targetTabId: tab.id });
      console.log("Stored target tab ID:", tab.id);
    }
    const windows = await chrome.windows.getAll({ windowTypes: ["popup"] });
    const existingPopup = windows.find((w) => w.type === "popup");
    if (existingPopup && existingPopup.id) {
      await chrome.windows.update(existingPopup.id, { focused: true });
      console.log("Focused existing popup window");
    } else {
      const win = await chrome.windows.create({
        url: chrome.runtime.getURL("src/sidepanel/index.html"),
        type: "popup",
        width: 620,
        height: 760,
        left: 60,
        top: 40,
        focused: true
      });
      if (win == null ? void 0 : win.id) {
        try {
          await chrome.windows.update(win.id, { state: "maximized" });
        } catch {
        }
      }
      console.log("Created new popup window");
    }
  });
  chrome.tabs.onUpdated.addListener(handleTabUpdate);
  chrome.tabs.onActivated.addListener(handleTabActivated);
}
async function openExtensionWindow() {
  const windows = await chrome.windows.getAll({ windowTypes: ["popup"] });
  const existing = windows.find((w) => w.type === "popup");
  if (existing == null ? void 0 : existing.id) {
    await chrome.windows.update(existing.id, { focused: true });
    return;
  }
  const win = await chrome.windows.create({
    url: chrome.runtime.getURL("src/sidepanel/index.html"),
    type: "popup",
    width: 620,
    height: 760,
    left: 60,
    top: 40,
    focused: true
  });
  if (win == null ? void 0 : win.id) {
    try {
      await chrome.windows.update(win.id, { state: "maximized" });
    } catch {
    }
  }
}
function setupMessageListeners() {
  onMessage((message, sender, sendResponse) => {
    var _a, _b, _c, _d;
    console.debug("Service worker received message:", message.type);
    switch (message.type) {
      case "START_RECORDING": {
        const payload = message.payload && typeof message.payload === "object" ? message.payload : void 0;
        const tabId = (payload == null ? void 0 : payload.tabId) ?? ((_a = sender.tab) == null ? void 0 : _a.id);
        const testName = (_b = payload == null ? void 0 : payload.testName) == null ? void 0 : _b.trim();
        handleStartRecording(tabId, testName).then(() => {
          sendResponse({ success: true });
        }).catch((error) => {
          sendResponse({
            success: false,
            error: error instanceof Error ? error.message : "Failed to start recording"
          });
        });
        return true;
      }
      case "STOP_RECORDING": {
        const fromContentScript = !!sender.tab;
        handleStopRecording().then(() => {
          if (fromContentScript) {
            openExtensionWindow();
          }
        });
        sendResponse({ success: true });
        break;
      }
      case "PAUSE_RECORDING":
        handlePauseRecording();
        sendResponse({ success: true });
        break;
      case "RESUME_RECORDING":
        handleResumeRecording();
        sendResponse({ success: true });
        break;
      case "ACTION_RECORDED":
        if (message.payload && typeof message.payload === "object" && "action" in message.payload) {
          const payload = message.payload;
          if (typeof sender.frameId === "number" && sender.frameId > 0) {
            payload.action.frameId = sender.frameId;
          }
          handleActionRecorded(payload);
        }
        sendResponse({ success: true });
        break;
      case "ADD_ACTION":
        if (message.payload && typeof message.payload === "object" && "action" in message.payload) {
          const { action: addAction } = message.payload;
          const isProOnlyAction = addAction.type === "wait" || addAction.type === "assert";
          if (isProOnlyAction) {
            (async () => {
              if (!await getIsPremium()) {
                sendResponse({ success: false, error: "Insert Wait / Assert is a Pro feature." });
                return;
              }
              await handleAddAction(addAction);
              sendResponse({ success: true });
            })();
            return true;
          }
          handleAddAction(addAction).then(() => sendResponse({ success: true }));
          return true;
        }
        sendResponse({ success: true });
        break;
      case "GET_STATE":
        sendResponse({ state: recordingState });
        break;
      case "GET_ACTIONS":
        sendResponse({ actions, currentTest });
        break;
      case "CLEAR_ACTIONS":
        handleClearActions();
        sendResponse({ success: true });
        break;
      case "DELETE_ACTION": {
        const delActionPayload = message.payload && typeof message.payload === "object" && "actionId" in message.payload ? message.payload : void 0;
        const actionId = typeof (delActionPayload == null ? void 0 : delActionPayload.actionId) === "string" ? delActionPayload.actionId.trim() : "";
        if (actionId) {
          handleDeleteAction(actionId);
        }
        sendResponse({ success: true });
        break;
      }
      case "UPDATE_ACTION": {
        if (message.payload && typeof message.payload === "object" && "actionId" in message.payload && "updates" in message.payload) {
          const { actionId: updateActionId, updates } = message.payload;
          const actionId = typeof updateActionId === "string" ? updateActionId.trim() : "";
          if (!actionId) {
            sendResponse({ success: false, error: "Missing or invalid actionId" });
            return true;
          }
          const isEditSelector = updates && ("selector" in updates || "xpath" in updates || "idSelector" in updates);
          if (isEditSelector) {
            (async () => {
              if (!await getIsPremium()) {
                sendResponse({ success: false, error: "Edit selector is a Pro feature. Unlock Pro in Settings." });
                return;
              }
              await handleUpdateAction(actionId, updates);
              sendResponse({ success: true });
            })();
            return true;
          }
          handleUpdateAction(actionId, updates).then(() => sendResponse({ success: true }));
          return true;
        }
        sendResponse({ success: true });
        break;
      }
      case "RUN_PLAYBACK": {
        const payload = message.payload;
        handleRunPlayback(
          payload == null ? void 0 : payload.tabId,
          payload == null ? void 0 : payload.actions,
          payload == null ? void 0 : payload.runInNewTab,
          payload == null ? void 0 : payload.fromIndex,
          payload == null ? void 0 : payload.singleStepIndex,
          payload == null ? void 0 : payload.variableValues
        ).then((result) => sendResponse(result)).catch((err) => sendResponse({ success: false, error: err instanceof Error ? err.message : String(err) }));
        return true;
      }
      case "RUN_PLAYBACK_WITH_DATA": {
        const payload = message.payload;
        if (!((_d = (_c = payload == null ? void 0 : payload.dataSource) == null ? void 0 : _c.content) == null ? void 0 : _d.trim())) {
          sendResponse({ success: false, error: "No data source content. Add CSV or JSON data to run with data." });
          return false;
        }
        (async () => {
          try {
            if (!await getIsPremium()) {
              sendResponse({ success: false, error: "Run with data is a Pro feature. Unlock Pro in Settings to use data-driven tests." });
              return;
            }
            const rows = parseDataSource(payload.dataSource);
            if (rows.length === 0) {
              sendResponse({ success: false, error: "Data source has no rows. Check CSV header or JSON array." });
              return;
            }
            let failedIteration = null;
            let lastError;
            for (let i = 0; i < rows.length; i++) {
              try {
                chrome.runtime.sendMessage({
                  type: "PLAYBACK_DATA_ITERATION",
                  payload: { iteration: i + 1, total: rows.length, variableValues: rows[i] }
                }).catch(() => {
                });
                const result = await handleRunPlayback(
                  payload.tabId,
                  void 0,
                  payload.runInNewTab,
                  void 0,
                  void 0,
                  rows[i]
                );
                if (!result.success) {
                  failedIteration = i + 1;
                  lastError = result.error;
                  break;
                }
              } catch (err) {
                failedIteration = i + 1;
                lastError = err instanceof Error ? err.message : String(err);
                break;
              }
            }
            try {
              chrome.runtime.sendMessage({
                type: "PLAYBACK_DATA_COMPLETE",
                payload: {
                  success: failedIteration == null,
                  totalIterations: rows.length,
                  failedIteration: failedIteration ?? void 0,
                  error: lastError
                }
              }).catch(() => {
              });
            } catch {
            }
            if (failedIteration != null) {
              sendResponse({ success: false, error: `Iteration ${failedIteration} failed: ${lastError ?? "Unknown error"}` });
            } else {
              sendResponse({ success: true });
            }
          } catch (err) {
            sendResponse({ success: false, error: err instanceof Error ? err.message : String(err) });
          }
        })();
        return true;
      }
      case "GET_SAVED_TESTS":
        (async () => {
          if (!await getIsPremium()) {
            sendResponse({ tests: [] });
            return;
          }
          const tests = await handleGetSavedTests();
          sendResponse({ tests });
        })();
        return true;
      case "LOAD_TEST": {
        const loadPayload = message.payload && typeof message.payload === "object" && "testId" in message.payload ? message.payload : void 0;
        const testId = typeof (loadPayload == null ? void 0 : loadPayload.testId) === "string" ? loadPayload.testId.trim() : "";
        if (!testId) {
          sendResponse({ success: false, error: "Missing or invalid testId" });
          return true;
        }
        (async () => {
          if (!await getIsPremium()) {
            sendResponse({ success: false, error: "Test Suites is a Pro feature. Unlock Pro in Settings." });
            return;
          }
          try {
            await handleLoadTest(testId);
            sendResponse({ success: true });
          } catch (err) {
            sendResponse({ success: false, error: err instanceof Error ? err.message : "Load failed" });
          }
        })();
        return true;
      }
      case "IMPORT_TEST": {
        const importPayload = message.payload && typeof message.payload === "object" && "test" in message.payload ? message.payload : void 0;
        const test = importPayload == null ? void 0 : importPayload.test;
        if (!isValidTestShape(test)) {
          sendResponse({ success: false, error: "Invalid test: need id, name, actions, createdAt, updatedAt" });
          return true;
        }
        (async () => {
          if (!await getIsPremium()) {
            sendResponse({ success: false, error: "Import test from file is a Pro feature. Unlock Pro in Settings." });
            return;
          }
          try {
            await handleImportTest(test);
            sendResponse({ success: true });
          } catch (err) {
            sendResponse({ success: false, error: err instanceof Error ? err.message : "Import failed" });
          }
        })();
        return true;
      }
      case "GET_SAVED_SUITES": {
        (async () => {
          if (!await getIsPremium()) {
            sendResponse({ suites: [] });
            return;
          }
          const suites = await handleGetSavedSuites();
          sendResponse({ suites });
        })();
        return true;
      }
      case "SAVE_SUITE": {
        const payload = message.payload;
        const suite = payload == null ? void 0 : payload.suite;
        if (!suite || typeof suite.id !== "string" || typeof suite.name !== "string" || !Array.isArray(suite.testIds)) {
          sendResponse({ success: false, error: "Invalid suite: need id, name, testIds" });
          return true;
        }
        (async () => {
          if (!await getIsPremium()) {
            sendResponse({ success: false, error: "Suites is a Pro feature. Unlock Pro in Settings." });
            return;
          }
          try {
            await handleSaveSuite(suite);
            sendResponse({ success: true });
          } catch (err) {
            sendResponse({ success: false, error: err instanceof Error ? err.message : "Save suite failed" });
          }
        })();
        return true;
      }
      case "DELETE_SUITE": {
        const payload = message.payload;
        const suiteId = payload == null ? void 0 : payload.suiteId;
        if (!suiteId) {
          sendResponse({ success: false, error: "Missing suiteId" });
          return true;
        }
        (async () => {
          if (!await getIsPremium()) {
            sendResponse({ success: false, error: "Suites is a Pro feature." });
            return;
          }
          try {
            await handleDeleteSuite(suiteId);
            sendResponse({ success: true });
          } catch (err) {
            sendResponse({ success: false, error: err instanceof Error ? err.message : "Delete failed" });
          }
        })();
        return true;
      }
      case "UPDATE_SUITE": {
        const payload = message.payload;
        const suiteId = payload == null ? void 0 : payload.suiteId;
        const updates = payload == null ? void 0 : payload.updates;
        if (!suiteId || !updates || typeof updates !== "object") {
          sendResponse({ success: false, error: "Missing suiteId or updates" });
          return true;
        }
        (async () => {
          if (!await getIsPremium()) {
            sendResponse({ success: false, error: "Suites is a Pro feature." });
            return;
          }
          try {
            await handleUpdateSuite(suiteId, updates);
            sendResponse({ success: true });
          } catch (err) {
            sendResponse({ success: false, error: err instanceof Error ? err.message : "Update failed" });
          }
        })();
        return true;
      }
      case "RUN_SUITE": {
        const payload = message.payload;
        const suiteId = payload == null ? void 0 : payload.suiteId;
        if (!suiteId) {
          sendResponse({ success: false, error: "Missing suiteId" });
          return true;
        }
        handleRunSuite(suiteId, payload == null ? void 0 : payload.tabId, payload == null ? void 0 : payload.runInNewTab).then((result) => sendResponse(result)).catch((err) => sendResponse({ success: false, error: err instanceof Error ? err.message : String(err) }));
        return true;
      }
      case "DELETE_SAVED_TEST": {
        const delPayload = message.payload && typeof message.payload === "object" && "testId" in message.payload ? message.payload : void 0;
        const testId = typeof (delPayload == null ? void 0 : delPayload.testId) === "string" ? delPayload.testId.trim() : "";
        if (!testId) {
          sendResponse({ success: false, error: "Missing or invalid testId" });
          return true;
        }
        (async () => {
          if (!await getIsPremium()) {
            sendResponse({ success: false, error: "Test Suites is a Pro feature. Unlock Pro in Settings." });
            return;
          }
          await handleDeleteSavedTest(testId);
          sendResponse({ success: true });
        })();
        return true;
      }
      case "RENAME_SAVED_TEST": {
        const renamePayload = message.payload && typeof message.payload === "object" && "testId" in message.payload && "name" in message.payload ? message.payload : void 0;
        const testId = typeof (renamePayload == null ? void 0 : renamePayload.testId) === "string" ? renamePayload.testId.trim() : "";
        const newName = ((renamePayload == null ? void 0 : renamePayload.name) != null ? String(renamePayload.name) : "").trim();
        if (!testId || !newName) {
          sendResponse({ success: false, error: !testId ? "Missing or invalid testId" : "Test name cannot be empty." });
          return true;
        }
        (async () => {
          if (!await getIsPremium()) {
            sendResponse({ success: false, error: "Test Suites is a Pro feature. Unlock Pro in Settings." });
            return;
          }
          try {
            await handleRenameSavedTest(testId, newName);
            sendResponse({ success: true });
          } catch (err) {
            sendResponse({ success: false, error: err instanceof Error ? err.message : "Rename failed" });
          }
        })();
        return true;
      }
      case "REORDER_ACTIONS": {
        if (message.payload && typeof message.payload === "object" && "fromIndex" in message.payload && "toIndex" in message.payload) {
          const { fromIndex, toIndex } = message.payload;
          const from = Number(fromIndex);
          const to = Number(toIndex);
          if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0) {
            sendResponse({ success: false, error: "Invalid fromIndex or toIndex" });
            return true;
          }
          (async () => {
            if (!await getIsPremium()) {
              sendResponse({ success: false, error: "Reorder steps is a Pro feature. Unlock Pro in Settings." });
              return;
            }
            await handleReorderActions(from, to);
            sendResponse({ success: true });
          })();
        } else {
          sendResponse({ success: false, error: "Missing fromIndex or toIndex" });
        }
        return true;
      }
      case "DUPLICATE_ACTION": {
        const dupPayload = message.payload && typeof message.payload === "object" && "actionId" in message.payload ? message.payload : void 0;
        const actionId = typeof (dupPayload == null ? void 0 : dupPayload.actionId) === "string" ? dupPayload.actionId.trim() : "";
        if (!actionId) {
          sendResponse({ success: false, error: "Missing or invalid actionId" });
          return true;
        }
        (async () => {
          if (!await getIsPremium()) {
            sendResponse({ success: false, error: "Duplicate step is a Pro feature. Unlock Pro in Settings." });
            return;
          }
          await handleDuplicateAction(actionId);
          sendResponse({ success: true });
        })();
        return true;
      }
      case "UPDATE_CURRENT_TEST_METADATA": {
        const payload = message.payload;
        const hasNewData = (payload == null ? void 0 : payload.dataSource) !== void 0 && payload.dataSource != null || (payload == null ? void 0 : payload.variables) !== void 0 || (payload == null ? void 0 : payload.exportBlocks) !== void 0;
        if (!currentTest && hasNewData) {
          currentTest = {
            id: generateId(),
            name: "Untitled test",
            actions,
            createdAt: Date.now(),
            updatedAt: Date.now()
          };
        }
        if (currentTest) {
          if ((payload == null ? void 0 : payload.variables) !== void 0) currentTest.variables = payload.variables ?? void 0;
          if ((payload == null ? void 0 : payload.dataSource) !== void 0) currentTest.dataSource = payload.dataSource ?? void 0;
          if ((payload == null ? void 0 : payload.exportBlocks) !== void 0) currentTest.exportBlocks = payload.exportBlocks;
          currentTest.updatedAt = Date.now();
          saveActions().then(() => broadcastStateUpdate()).catch(console.error);
        }
        sendResponse({ success: true });
        break;
      }
      default:
        sendResponse({ success: false, error: "Unknown message type" });
    }
    return true;
  });
}
async function handleStartRecording(tabId, preferredTestName) {
  var _a, _b, _c, _d, _e, _f;
  console.log("handleStartRecording called, current state:", recordingState);
  if (recordingState.isRecording) {
    console.log("Already recording, ignoring");
    return;
  }
  let targetTab;
  if (!tabId) {
    console.log("No tabId provided, checking for stored target tab");
    const storage = await chrome.storage.local.get(["targetTabId"]);
    if (storage.targetTabId) {
      try {
        targetTab = await chrome.tabs.get(storage.targetTabId);
        if (targetTab && isValidRecordingUrl(targetTab.url)) {
          tabId = targetTab.id;
          console.log("Using stored target tab:", tabId, "URL:", targetTab.url);
        }
      } catch (error) {
        console.log("Stored target tab no longer exists");
      }
    }
    if (!tabId) {
      console.log("Querying for active normal window tab");
      const allWindows = await chrome.windows.getAll({ populate: true, windowTypes: ["normal"] });
      const sortedWindows = allWindows.sort((a, b) => {
        const aFocus = a.focused ? 1e6 : a.id || 0;
        const bFocus = b.focused ? 1e6 : b.id || 0;
        return bFocus - aFocus;
      });
      for (const window of sortedWindows) {
        if (window.tabs) {
          const activeTab = window.tabs.find((tab) => tab.active);
          if (activeTab && isValidRecordingUrl(activeTab.url)) {
            targetTab = activeTab;
            tabId = activeTab.id;
            console.log("Found active tab in normal window:", tabId, "URL:", activeTab.url);
            break;
          }
        }
      }
      if (!tabId) {
        throw new Error("No valid webpage found. Please open a website (like https://google.com) in a browser tab and try again.");
      }
    }
  } else {
    targetTab = await chrome.tabs.get(tabId);
    if (!isValidRecordingUrl(targetTab.url)) {
      if ((_a = targetTab.url) == null ? void 0 : _a.startsWith("chrome-extension://")) {
        throw new Error("Cannot record on extension pages. Please navigate to a webpage (e.g., https://example.com) and try again.");
      }
      throw new Error("Cannot record on this page. Please navigate to a valid webpage (http:// or https://) and try again.");
    }
  }
  if (!tabId) {
    console.error("No active tab found");
    throw new Error("No valid webpage found. Please open a website first.");
  }
  recordingState = {
    isRecording: true,
    isPaused: false,
    activeTabId: tabId
  };
  const timestamp = (/* @__PURE__ */ new Date()).toLocaleString();
  const testName = preferredTestName ? `${preferredTestName} (${timestamp})` : `Test ${timestamp}`;
  currentTest = {
    id: generateId(),
    name: testName,
    actions: [],
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  actions = [];
  console.log("Created new test:", currentTest);
  await saveState();
  console.log("State saved");
  const storageResult = await chrome.storage.local.get(["extensionSettings"]);
  const extensionSettings = storageResult.extensionSettings;
  const recordHovers = ((_b = extensionSettings == null ? void 0 : extensionSettings.recording) == null ? void 0 : _b.recordHovers) ?? false;
  const useXPath = ((_c = extensionSettings == null ? void 0 : extensionSettings.selectors) == null ? void 0 : _c.useXPath) ?? false;
  const xpathType = ((_d = extensionSettings == null ? void 0 : extensionSettings.selectors) == null ? void 0 : _d.xpathType) ?? "relative";
  const locatorPreferenceOrder = ((_e = extensionSettings == null ? void 0 : extensionSettings.selectors) == null ? void 0 : _e.locatorPreferenceOrder) ?? ["id", "xpath", "css"];
  const recordFullValueOnly = ((_f = extensionSettings == null ? void 0 : extensionSettings.recording) == null ? void 0 : _f.recordKeystrokes) !== false;
  const startPayload = {
    type: "START_RECORDING",
    payload: {
      recordHovers,
      useXPath,
      recordFullValueOnly,
      xpathType,
      locatorPreferenceOrder,
      recordScroll: true,
      recordAssertions: true,
      insertWait: true
    }
  };
  try {
    await sendToTab(tabId, startPayload, { throwIfNoReceiver: true });
    console.log("Sent START_RECORDING to content script");
  } catch (error) {
    console.log("Content script not loaded, injecting it now...");
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ["content/content-script.js"]
      });
      console.log("Content script injected successfully");
      await new Promise((resolve) => setTimeout(resolve, 100));
      await sendToTab(tabId, startPayload, { throwIfNoReceiver: true });
      console.log("Sent START_RECORDING after injection");
    } catch (injectError) {
      console.error("Failed to inject content script:", injectError);
      recordingState = { isRecording: false, isPaused: false, activeTabId: void 0 };
      await saveState();
      throw new Error("Failed to start recording. Please refresh the page and try again.");
    }
  }
  broadcastStateUpdate();
  console.log("Recording started on tab:", tabId);
}
async function handleStopRecording() {
  if (!recordingState.isRecording) return;
  const tabId = recordingState.activeTabId;
  recordingState = {
    isRecording: false,
    isPaused: false,
    activeTabId: void 0
  };
  if (currentTest) {
    currentTest.actions = actions;
    currentTest.updatedAt = Date.now();
    await saveTest(currentTest);
  }
  await saveState();
  if (tabId) {
    await sendToTab(tabId, { type: "STOP_RECORDING" }).catch(() => {
    });
  }
  broadcastStateUpdate();
  console.debug("Recording stopped");
}
async function handlePauseRecording() {
  if (!recordingState.isRecording || recordingState.isPaused) return;
  recordingState.isPaused = true;
  await saveState();
  if (recordingState.activeTabId) {
    await sendToTab(recordingState.activeTabId, { type: "PAUSE_RECORDING" }).catch(() => {
    });
  }
  broadcastStateUpdate();
}
async function handleResumeRecording() {
  if (!recordingState.isRecording || !recordingState.isPaused) return;
  recordingState.isPaused = false;
  await saveState();
  if (recordingState.activeTabId) {
    await sendToTab(recordingState.activeTabId, { type: "RESUME_RECORDING" }).catch(() => {
    });
  }
  broadcastStateUpdate();
}
async function handleAddAction(action) {
  actions.push(action);
  if (currentTest) {
    currentTest.actions = actions;
    currentTest.updatedAt = Date.now();
  }
  await saveActions();
  broadcastStateUpdate();
}
async function handleActionRecorded(payload) {
  var _a;
  console.log("handleActionRecorded called", {
    isRecording: recordingState.isRecording,
    isPaused: recordingState.isPaused,
    action: payload.action
  });
  if (!recordingState.isRecording || recordingState.isPaused) {
    console.log("Ignoring action - not recording or paused");
    return;
  }
  const { action } = payload;
  actions.push(action);
  console.log("Action added to list. Total actions:", actions.length);
  if (currentTest) {
    currentTest.actions = actions;
    currentTest.updatedAt = Date.now();
  }
  const settingsResult = await chrome.storage.local.get(["extensionSettings"]);
  const settings = settingsResult.extensionSettings;
  const autoSave = ((_a = settings == null ? void 0 : settings.recording) == null ? void 0 : _a.autoSave) !== false;
  if (autoSave) {
    await saveActions();
    console.log("Actions saved to storage");
  }
  broadcastStateUpdate();
  console.log("State update broadcasted");
  console.log("Action recorded successfully:", action.type);
}
async function handleClearActions() {
  actions = [];
  if (currentTest) {
    currentTest.actions = [];
    currentTest.updatedAt = Date.now();
  }
  await saveActions();
  broadcastStateUpdate();
}
async function handleDeleteAction(actionId) {
  actions = actions.filter((a) => a.id !== actionId);
  if (currentTest) {
    currentTest.actions = actions;
    currentTest.updatedAt = Date.now();
  }
  await saveActions();
  broadcastStateUpdate();
}
async function handleUpdateAction(actionId, updates) {
  const actionIndex = actions.findIndex((a) => a.id === actionId);
  if (actionIndex !== -1) {
    actions[actionIndex] = { ...actions[actionIndex], ...updates };
    if (currentTest) {
      currentTest.actions = actions;
      currentTest.updatedAt = Date.now();
    }
    await saveActions();
    broadcastStateUpdate();
  }
}
function handleTabUpdate(tabId, changeInfo, tab) {
  if (recordingState.isRecording && recordingState.activeTabId === tabId && changeInfo.status === "complete") {
    console.debug("Tab updated:", tab.url);
  }
}
async function handleTabActivated(activeInfo) {
  var _a;
  if (!recordingState.isRecording || recordingState.activeTabId === activeInfo.tabId) return;
  const result = await chrome.storage.local.get(["extensionSettings"]);
  const settings = result.extensionSettings;
  if ((_a = settings == null ? void 0 : settings.recording) == null ? void 0 : _a.pauseOnBlur) {
    console.debug("Pause on blur: user switched tab, pausing recording");
    await handlePauseRecording();
  }
}
function broadcastStateUpdate() {
  const message = {
    type: "STATE_UPDATE",
    payload: { state: recordingState, actions, currentTest }
  };
  console.log("Broadcasting state update:", {
    actionsCount: actions.length,
    isRecording: recordingState.isRecording
  });
  chrome.runtime.sendMessage(message).then(() => {
    console.log("State update sent successfully");
  }).catch(() => {
    console.log("No listeners for state update (side panel may not be open)");
  });
}
async function loadState() {
  try {
    const result = await chrome.storage.local.get(["recordingState", "actions", "currentTest"]);
    if (result.recordingState) {
      recordingState = result.recordingState;
    }
    if (result.actions) {
      actions = result.actions;
    }
    if (result.currentTest) {
      currentTest = result.currentTest;
    }
    console.debug("State loaded from storage");
  } catch (error) {
    console.error("Failed to load state:", error);
  }
}
async function saveState() {
  try {
    await chrome.storage.local.set({ recordingState });
    console.debug("State saved to storage");
  } catch (error) {
    console.error("Failed to save state:", error);
  }
}
async function saveActions() {
  try {
    await chrome.storage.local.set({ actions, currentTest });
    console.debug("Actions saved to storage");
  } catch (error) {
    console.error("Failed to save actions:", error);
  }
}
const SAVED_TESTS_KEY = "savedTests";
async function saveTest(test) {
  try {
    const result = await chrome.storage.local.get([SAVED_TESTS_KEY]);
    const savedTests = result[SAVED_TESTS_KEY] || [];
    savedTests.push(test);
    await chrome.storage.local.set({ [SAVED_TESTS_KEY]: savedTests });
    console.debug("Test saved:", test.name);
  } catch (error) {
    console.error("Failed to save test:", error);
  }
}
async function handleGetSavedTests() {
  const result = await chrome.storage.local.get([SAVED_TESTS_KEY]);
  return result[SAVED_TESTS_KEY] || [];
}
async function handleLoadTest(testId) {
  const result = await chrome.storage.local.get([SAVED_TESTS_KEY]);
  const savedTests = result[SAVED_TESTS_KEY] || [];
  const test = savedTests.find((t) => t.id === testId);
  if (!test) {
    throw new Error("Test not found");
  }
  currentTest = { ...test };
  actions = [...test.actions];
  await saveActions();
  broadcastStateUpdate();
}
function isValidTestShape(obj) {
  if (!obj || typeof obj !== "object") return false;
  const o = obj;
  return typeof o.id === "string" && typeof o.name === "string" && Array.isArray(o.actions) && typeof o.createdAt === "number" && typeof o.updatedAt === "number";
}
async function handleImportTest(test) {
  currentTest = { ...test, updatedAt: Date.now() };
  actions = Array.isArray(test.actions) ? [...test.actions] : [];
  if (currentTest) currentTest.actions = actions;
  await saveActions();
  broadcastStateUpdate();
}
async function handleDeleteSavedTest(testId) {
  const result = await chrome.storage.local.get([SAVED_TESTS_KEY]);
  let savedTests = result[SAVED_TESTS_KEY] || [];
  savedTests = savedTests.filter((t) => t.id !== testId);
  await chrome.storage.local.set({ [SAVED_TESTS_KEY]: savedTests });
}
async function handleRenameSavedTest(testId, name) {
  const result = await chrome.storage.local.get([SAVED_TESTS_KEY]);
  const savedTests = result[SAVED_TESTS_KEY] || [];
  const index = savedTests.findIndex((t) => t.id === testId);
  if (index === -1) return;
  savedTests[index] = { ...savedTests[index], name, updatedAt: Date.now() };
  await chrome.storage.local.set({ [SAVED_TESTS_KEY]: savedTests });
}
const SAVED_SUITES_KEY = "savedSuites";
async function handleGetSavedSuites() {
  const result = await chrome.storage.local.get([SAVED_SUITES_KEY]);
  return result[SAVED_SUITES_KEY] || [];
}
async function handleSaveSuite(suite) {
  const result = await chrome.storage.local.get([SAVED_SUITES_KEY]);
  const suites = result[SAVED_SUITES_KEY] || [];
  const existing = suites.findIndex((s) => s.id === suite.id);
  const now = Date.now();
  const toSave = { ...suite, updatedAt: now, createdAt: existing >= 0 ? suites[existing].createdAt : now };
  if (existing >= 0) {
    suites[existing] = toSave;
  } else {
    suites.push(toSave);
  }
  await chrome.storage.local.set({ [SAVED_SUITES_KEY]: suites });
}
async function handleDeleteSuite(suiteId) {
  const result = await chrome.storage.local.get([SAVED_SUITES_KEY]);
  let suites = result[SAVED_SUITES_KEY] || [];
  suites = suites.filter((s) => s.id !== suiteId);
  await chrome.storage.local.set({ [SAVED_SUITES_KEY]: suites });
}
async function handleUpdateSuite(suiteId, updates) {
  const result = await chrome.storage.local.get([SAVED_SUITES_KEY]);
  const suites = result[SAVED_SUITES_KEY] || [];
  const index = suites.findIndex((s) => s.id === suiteId);
  if (index === -1) return;
  suites[index] = { ...suites[index], ...updates, updatedAt: Date.now() };
  await chrome.storage.local.set({ [SAVED_SUITES_KEY]: suites });
}
async function getTestById(testId) {
  const savedTests = await handleGetSavedTests();
  return savedTests.find((t) => t.id === testId) ?? null;
}
async function handleRunSuite(suiteId, tabId, runInNewTab) {
  var _a, _b, _c, _d;
  if (!await getIsPremium()) {
    return { success: false, error: "Run suite is a Pro feature. Unlock Pro in Settings." };
  }
  const suites = await handleGetSavedSuites();
  const suite = suites.find((s) => s.id === suiteId);
  if (!suite) {
    return { success: false, error: "Suite not found." };
  }
  const hasSetup = !!((_a = suite.setupTestId) == null ? void 0 : _a.trim());
  const hasTests = Array.isArray(suite.testIds) && suite.testIds.length > 0;
  const hasTeardown = !!((_b = suite.teardownTestId) == null ? void 0 : _b.trim());
  if (!hasSetup && !hasTests && !hasTeardown) {
    return { success: false, error: "Suite has no setup, tests, or teardown. Add at least one." };
  }
  const savedTests = await handleGetSavedTests();
  let reusedTabId = tabId;
  let isFirstRun = true;
  const runOne = async (testId) => {
    const test = savedTests.find((t) => t.id === testId) ?? await getTestById(testId);
    if (!test || !test.actions.length) {
      return { success: false, error: `Test "${testId}" not found or has no actions.` };
    }
    const useNewTab = isFirstRun && !!runInNewTab;
    isFirstRun = false;
    return handleRunPlayback(reusedTabId, test.actions, useNewTab);
  };
  if ((_c = suite.setupTestId) == null ? void 0 : _c.trim()) {
    const result = await runOne(suite.setupTestId.trim());
    if (!result.success) return { success: false, error: `Setup failed: ${result.error ?? "Unknown"}` };
    if (result.tabId != null) reusedTabId = result.tabId;
  }
  for (const testId of suite.testIds) {
    const result = await runOne(testId);
    if (!result.success) return { success: false, error: result.error };
    if (result.tabId != null) reusedTabId = result.tabId;
  }
  if ((_d = suite.teardownTestId) == null ? void 0 : _d.trim()) {
    const result = await runOne(suite.teardownTestId.trim());
    if (!result.success) return { success: false, error: `Teardown failed: ${result.error ?? "Unknown"}` };
  }
  return { success: true };
}
async function handleReorderActions(fromIndex, toIndex) {
  if (fromIndex < 0 || fromIndex >= actions.length || toIndex < 0 || toIndex >= actions.length) return;
  const [removed] = actions.splice(fromIndex, 1);
  actions.splice(toIndex, 0, removed);
  if (currentTest) {
    currentTest.actions = actions;
    currentTest.updatedAt = Date.now();
  }
  await saveActions();
  broadcastStateUpdate();
}
async function handleDuplicateAction(actionId) {
  const idx = actions.findIndex((a) => a.id === actionId);
  if (idx === -1) return;
  const original = actions[idx];
  const clone = {
    ...JSON.parse(JSON.stringify(original)),
    id: generateId(),
    timestamp: Date.now()
  };
  actions.splice(idx + 1, 0, clone);
  if (currentTest) {
    currentTest.actions = actions;
    currentTest.updatedAt = Date.now();
  }
  await saveActions();
  broadcastStateUpdate();
}
async function handleRunPlayback(tabId, actionsToRun, runInNewTab, fromIndex, singleStepIndex, initialVariableValues) {
  var _a;
  const list = actionsToRun ?? actions;
  let variableValues = { ...initialVariableValues };
  if (list.length === 0) {
    return { success: false, error: "No actions to run." };
  }
  if (!await getIsPremium()) {
    return { success: false, error: "Run test is a Pro feature. Unlock Pro in Settings to use playback." };
  }
  let targetTabId = tabId;
  const runOnlyOneStep = singleStepIndex !== void 0;
  const effectiveRunInNewTab = runOnlyOneStep ? false : runInNewTab;
  let playbackStartIndex = singleStepIndex ?? fromIndex ?? (effectiveRunInNewTab && ((_a = list[0]) == null ? void 0 : _a.type) === "navigate" ? 1 : 0);
  const totalSteps = runOnlyOneStep ? (singleStepIndex ?? 0) + 1 : list.length;
  if (effectiveRunInNewTab) {
    let startUrl;
    const first = list[0];
    if (fromIndex == null && first.type === "navigate" && "url" in first) {
      startUrl = first.url;
      playbackStartIndex = 1;
    }
    if (fromIndex != null && fromIndex > 0) {
      const fromAction = list[fromIndex];
      if ((fromAction == null ? void 0 : fromAction.type) === "navigate" && "url" in fromAction) {
        startUrl = fromAction.url;
      }
    }
    if (!startUrl && (currentTest == null ? void 0 : currentTest.startUrl)) {
      startUrl = currentTest.startUrl;
    }
    if (!startUrl) {
      const tid = targetTabId ?? (await chrome.storage.local.get(["targetTabId"])).targetTabId;
      if (tid) {
        try {
          const tab = await chrome.tabs.get(tid);
          if ((tab == null ? void 0 : tab.url) && (tab.url.startsWith("http://") || tab.url.startsWith("https://"))) {
            startUrl = tab.url;
          }
        } catch {
        }
      }
    }
    if (!startUrl) {
      startUrl = "about:blank";
    }
    const newTab = await chrome.tabs.create({ url: startUrl, active: true });
    targetTabId = newTab.id ?? void 0;
    if (targetTabId == null) {
      return { success: false, error: "Could not create new tab." };
    }
    await new Promise((resolve) => {
      const listener = (id, info) => {
        if (id === targetTabId && info.status === "complete") {
          chrome.tabs.onUpdated.removeListener(listener);
          resolve();
        }
      };
      chrome.tabs.onUpdated.addListener(listener);
      if (targetTabId != null) {
        chrome.tabs.get(targetTabId).then((t) => {
          if (t.status === "complete") {
            chrome.tabs.onUpdated.removeListener(listener);
            resolve();
          }
        }).catch(() => {
        });
      }
      setTimeout(() => {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }, 8e3);
    });
    await new Promise((r) => setTimeout(r, 600));
  } else {
    if (targetTabId == null) {
      const storage = await chrome.storage.local.get(["targetTabId"]);
      targetTabId = storage.targetTabId;
    }
    if (targetTabId == null) {
      return { success: false, error: "No target tab. Open the webpage and try again." };
    }
    try {
      const tab = await chrome.tabs.get(targetTabId);
      if (tab.windowId) {
        await chrome.windows.update(tab.windowId, { focused: true });
        await chrome.tabs.update(targetTabId, { active: true });
      }
    } catch {
    }
  }
  if (targetTabId == null) {
    return { success: false, error: "No target tab." };
  }
  const pingAction = {
    id: "flowmint-ping",
    type: "wait",
    timestamp: 0,
    selector: "",
    description: "",
    waitType: "time",
    duration: 0
  };
  const pingResponse = await sendToTab(targetTabId, {
    type: "EXECUTE_ACTION",
    payload: { action: pingAction }
  });
  if (pingResponse === void 0) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: targetTabId },
        files: ["content/content-script.js"]
      });
      await new Promise((r) => setTimeout(r, 400));
    } catch (injectErr) {
      console.error("FlowMint: Failed to inject content script for playback", injectErr);
      return { success: false, error: "Could not run on this page. Try refreshing the webpage and run again." };
    }
  }
  try {
    const tab = await chrome.tabs.get(targetTabId);
    if (tab.windowId) {
      await chrome.windows.update(tab.windowId, { focused: true });
      await chrome.tabs.update(targetTabId, { active: true });
    }
  } catch {
  }
  const stepsToRun = totalSteps;
  for (let i = playbackStartIndex; i < stepsToRun; i++) {
    const rawAction = list[i];
    const action = Object.keys(variableValues).length > 0 ? interpolateAction(rawAction, variableValues) : rawAction;
    if (i > playbackStartIndex) {
      await new Promise((r) => setTimeout(r, 400));
    }
    let screenshotDataUrl;
    try {
      const frameId = typeof action.frameId === "number" ? action.frameId : void 0;
      const response = await sendToTab(targetTabId, {
        type: "EXECUTE_ACTION",
        payload: { action }
      }, frameId !== void 0 ? { frameId } : void 0);
      const result = response;
      const success = (result == null ? void 0 : result.success) ?? false;
      const error = result == null ? void 0 : result.error;
      if (success && rawAction.type === "extract" && (result == null ? void 0 : result.extractedValue) !== void 0) {
        const varName = rawAction.variableName;
        variableValues = { ...variableValues, [varName]: result.extractedValue };
      }
      try {
        const tab = await chrome.tabs.get(targetTabId);
        if (tab.windowId) {
          screenshotDataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
            format: "jpeg",
            quality: 85
          });
        }
      } catch {
      }
      try {
        chrome.runtime.sendMessage({
          type: "PLAYBACK_PROGRESS",
          payload: { index: i, total: totalSteps, actionId: action.id, success, error, screenshot: screenshotDataUrl }
        }).catch(() => {
        });
      } catch {
      }
      if (!success) {
        return { success: false, error: error ?? `Step ${i + 1} failed` };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      try {
        chrome.runtime.sendMessage({
          type: "PLAYBACK_PROGRESS",
          payload: { index: i, total: totalSteps, actionId: action.id, success: false, error: msg, screenshot: void 0 }
        }).catch(() => {
        });
      } catch {
      }
      return { success: false, error: `Step ${i + 1}: ${msg}` };
    }
  }
  try {
    chrome.runtime.sendMessage({ type: "PLAYBACK_COMPLETE", payload: { success: true } }).catch(() => {
    });
  } catch {
  }
  return { success: true, tabId: targetTabId };
}
function generateId() {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}
function isValidRecordingUrl(url) {
  if (!url) return false;
  const invalidPatterns = [
    "chrome://",
    "chrome-extension://",
    "about:",
    "edge://",
    "brave://",
    "file://",
    "view-source:",
    "data:",
    "javascript:",
    "blob:"
  ];
  const isInvalid = invalidPatterns.some((pattern) => url.startsWith(pattern));
  const isValid = url.startsWith("http://") || url.startsWith("https://");
  return isValid && !isInvalid;
}
init();
