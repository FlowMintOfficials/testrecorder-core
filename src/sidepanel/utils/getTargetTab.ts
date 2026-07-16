/**
 * Shared logic to get the target tab for recording.
 * Used by RecordingStatus (UI) and startRecording (so we record on the same tab the UI shows).
 */

const INVALID_URL_PREFIXES = [
  'chrome://',
  'chrome-extension://',
  'about:',
  'edge://',
  'brave://',
  'file://',
  'view-source:',
  'data:',
  'javascript:',
  'blob:'
];

function isValidRecordingUrl(url: string | undefined): boolean {
  if (!url) return false;
  const isInvalid = INVALID_URL_PREFIXES.some(p => url.startsWith(p));
  const isHttp = url.startsWith('http://') || url.startsWith('https://');
  return isHttp && !isInvalid;
}

/**
 * Returns the tab ID and tab info for the page we should record.
 * Same logic as RecordingStatus so UI and recording always match.
 */
export async function getTargetTab(): Promise<{ tabId: number; url: string } | null> {
  // 1. Try stored target tab (set when user clicked extension icon)
  const storage = await chrome.storage.local.get(['targetTabId']);
  if (storage.targetTabId) {
    try {
      const tab = await chrome.tabs.get(storage.targetTabId);
      if (tab?.id && isValidRecordingUrl(tab.url)) {
        return { tabId: tab.id, url: tab.url || '' };
      }
    } catch {
      // Tab was closed
    }
  }

  // 2. Find active tab in any normal (browser) window
  const windows = await chrome.windows.getAll({ populate: true, windowTypes: ['normal'] });
  for (const win of windows) {
    if (!win.tabs) continue;
    const activeTab = win.tabs.find(t => t.active);
    if (activeTab?.id && isValidRecordingUrl(activeTab.url)) {
      return { tabId: activeTab.id, url: activeTab.url || '' };
    }
  }

  return null;
}
