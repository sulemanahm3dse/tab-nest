/**
 * TabNest - Background Service Worker (Chrome MV3)
 */

importScripts('../common/storage.js');

const ALARM_NAME = 'tabnest-auto-snapshot';

async function setupAlarms() {
  const settings = await TabStorage.getSettings();
  await chrome.alarms.clear(ALARM_NAME);

  if (settings.autoSnapshotEnabled && settings.autoSnapshotInterval > 0) {
    chrome.alarms.create(ALARM_NAME, {
      periodInMinutes: settings.autoSnapshotInterval
    });
    console.log(`[TabNest] Auto-snapshot scheduled every ${settings.autoSnapshotInterval} min.`);
  } else {
    console.log('[TabNest] Auto-snapshot disabled.');
  }
}

async function setupContextMenus() {
  try {
    await chrome.contextMenus.removeAll();

    chrome.contextMenus.create({
      id: 'tabnest-save-window',
      title: 'Save current window as TabNest group',
      contexts: ['action', 'page']
    });

    chrome.contextMenus.create({
      id: 'tabnest-save-tab',
      title: 'Save tab to new TabNest group',
      contexts: ['page']
    });

    chrome.contextMenus.create({
      id: 'tabnest-separator',
      type: 'separator',
      contexts: ['action', 'page']
    });

    chrome.contextMenus.create({
      id: 'tabnest-open-sidebar',
      title: 'Open TabNest Side Panel',
      contexts: ['action', 'page']
    });
  } catch (err) {
    console.warn('[TabNest] Error creating context menus:', err);
  }
}

// Flash badge indicator on the action icon
function flashBadge(text, color = '#10b981') {
  try {
    chrome.action.setBadgeText({ text });
    chrome.action.setBadgeBackgroundColor({ color });
    setTimeout(() => {
      chrome.action.setBadgeText({ text: '' });
    }, 2500);
  } catch (e) {
    // Ignore if badge is not supported
  }
}

async function openSidePanel(windowId) {
  if (!chrome.sidePanel?.open) return;
  try {
    let targetWindowId = windowId;
    if (!targetWindowId) {
      const win = await chrome.windows.getLastFocused();
      targetWindowId = win?.id;
    }
    if (targetWindowId) {
      await chrome.sidePanel.open({ windowId: targetWindowId });
    }
  } catch (err) {
    console.warn('[TabNest] Could not open side panel:', err);
  }
}

// Event Listeners
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('[TabNest] Installed or updated:', details.reason);
  await setupAlarms();
  await setupContextMenus();
});

chrome.runtime.onStartup.addListener(async () => {
  await setupAlarms();
  await setupContextMenus();
});

// Alarm Handler (Auto Snapshot)
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_NAME) {
    try {
      const snap = await TabStorage.createSnapshot('auto');
      if (snap) {
        console.log(`[TabNest] Auto-snapshot captured: ${snap.tabCount} tabs across ${snap.windowCount} windows.`);
      }
    } catch (err) {
      console.error('[TabNest] Auto-snapshot error:', err);
    }
  }
});

// Keyboard Commands Handler
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'save-window') {
    try {
      const settings = await TabStorage.getSettings();
      const group = await TabStorage.saveCurrentWindowAsGroup(null, null, settings.closeTabsAfterSave);
      if (group) {
        flashBadge('✓');
      }
    } catch (err) {
      console.error('[TabNest] Command error:', err);
    }
  } else if (command === 'open-side-panel') {
    await openSidePanel();
  }
});

// Context Menus Handler
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'tabnest-save-window') {
    const settings = await TabStorage.getSettings();
    const group = await TabStorage.saveCurrentWindowAsGroup(null, null, settings.closeTabsAfterSave);
    if (group) {
      flashBadge('✓');
    }
  } else if (info.menuItemId === 'tabnest-save-tab' && tab) {
    const groupName = tab.title ? `Tab: ${tab.title.slice(0, 30)}` : 'Single Tab';
    await TabStorage.saveGroup({
      name: groupName,
      tabs: [{
        url: tab.url,
        title: tab.title || tab.url,
        favIconUrl: tab.favIconUrl || '',
        pinned: tab.pinned
      }]
    });
    flashBadge('+1');
  } else if (info.menuItemId === 'tabnest-open-sidebar') {
    await openSidePanel(tab?.windowId);
  }
});

// Storage Change Listener (re-configure alarms if settings update)
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) {
    setupAlarms();
  }
});
