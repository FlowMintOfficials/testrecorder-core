async function sendToBackground(message) {
  try {
    return await chrome.runtime.sendMessage(message);
  } catch (error) {
    console.error("Error sending message to background:", error);
    throw error;
  }
}
async function sendToTab(tabId, message, options) {
  try {
    return await chrome.tabs.sendMessage(
      tabId,
      message,
      typeof (options == null ? void 0 : options.frameId) === "number" ? { frameId: options.frameId } : {}
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const isNoReceiver = msg.includes("Receiving end does not exist") || msg.includes("Could not establish connection") || msg.includes("Extension context invalidated");
    if (isNoReceiver) {
      console.debug(`FlowMint: Tab ${tabId} has no content script (page may have been refreshed).`);
      if (options == null ? void 0 : options.throwIfNoReceiver) {
        throw error;
      }
      return void 0;
    }
    console.error(`Error sending message to tab ${tabId}:`, error);
    throw error;
  }
}
function onMessage(callback) {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const result = callback(message, sender, sendResponse);
    if (result instanceof Promise) {
      result.then(() => {
      }).catch(console.error);
      return true;
    }
    return result;
  });
}
const INTERPOLATION_REGEX = /\{\{([a-zA-Z_][a-zA-Z0-9_]*)\}\}/g;
function interpolate(str, vars) {
  if (typeof str !== "string") return str;
  return str.replace(INTERPOLATION_REGEX, (_, name) => {
    if (Object.prototype.hasOwnProperty.call(vars, name)) {
      return String(vars[name]);
    }
    return "";
  });
}
function isValidVariableName(name) {
  return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name) && name.length > 0;
}
export {
  interpolate as a,
  sendToTab as b,
  isValidVariableName as i,
  onMessage as o,
  sendToBackground as s
};
