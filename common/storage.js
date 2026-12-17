/**
 * TabNest - Central Storage & Session Management Layer
 */

const TabStorage = {
  DEFAULT_SETTINGS: {
    autoSnapshotEnabled: true,
    autoSnapshotInterval: 30, // in minutes
    maxSnapshots: 15,
    defaultRestoreMode: 'new-window', // 'new-window' | 'current-window'
    closeTabsAfterSave: false,
    theme: 'dark' // 'dark' | 'light' | 'system'
  },

  PALETTE_COLORS: [
    '#6366f1', // Indigo
    '#3b82f6', // Blue
    '#06b6d4', // Cyan
    '#10b981', // Emerald
    '#84cc16', // Lime
    '#eab308', // Yellow
    '#f97316', // Orange
    '#ef4444', // Red
    '#ec4899', // Pink
    '#a855f7'  // Purple
  ],

  generateId(prefix = 'item') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  },

  async _get(keys) {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      return await chrome.storage.local.get(keys);
    }
    // Fallback for mock/test environments
    if (typeof localStorage !== 'undefined') {
      const res = {};
      const keyList = Array.isArray(keys) ? keys : [keys];
      for (const k of keyList) {
        const val = localStorage.getItem(`tabnest_${k}`);
        if (val) {
          try { res[k] = JSON.parse(val); } catch { res[k] = val; }
        }
      }
      return res;
    }
    return {};
  },

  async _set(data) {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      return await chrome.storage.local.set(data);
    }
    if (typeof localStorage !== 'undefined') {
      for (const [k, v] of Object.entries(data)) {
        localStorage.setItem(`tabnest_${k}`, JSON.stringify(v));
      }
    }
  },

  /* ================= GROUPS ================= */

  async getGroups() {
    const data = await this._get(['groups']);
    return Array.isArray(data.groups) ? data.groups : [];
  },

  async getGroupById(groupId) {
    const groups = await this.getGroups();
    return groups.find(g => g.id === groupId) || null;
  },

  async saveGroup(group) {
    const groups = await this.getGroups();
    const existingIndex = groups.findIndex(g => g.id === group.id);
    const now = Date.now();

    const normalizedGroup = {
      id: group.id || this.generateId('grp'),
      name: (group.name || 'Untitled Group').trim(),
      color: group.color || this.PALETTE_COLORS[0],
      createdAt: group.createdAt || now,
      updatedAt: now,
      tabs: (group.tabs || []).map(t => ({
        id: t.id || this.generateId('tab'),
        url: t.url || 'about:blank',
        title: t.title || t.url || 'Untitled Tab',
        favIconUrl: t.favIconUrl || '',
        pinned: Boolean(t.pinned),
        cookieStoreId: t.cookieStoreId || 'firefox-default'
      }))
    };

    if (existingIndex >= 0) {
      groups[existingIndex] = normalizedGroup;
    } else {
      groups.unshift(normalizedGroup);
    }

    await this._set({ groups });
    return normalizedGroup;
  },

  async updateGroup(groupId, partialUpdates) {
    const groups = await this.getGroups();
    const index = groups.findIndex(g => g.id === groupId);
    if (index === -1) return null;

    groups[index] = {
      ...groups[index],
      ...partialUpdates,
      updatedAt: Date.now()
    };

    await this._set({ groups });
    return groups[index];
  },

  async deleteGroup(groupId) {
    const groups = await this.getGroups();
    const filtered = groups.filter(g => g.id !== groupId);
    await this._set({ groups: filtered });
    return true;
  },

  async reorderGroups(orderedIds) {
    const groups = await this.getGroups();
    const map = new Map(groups.map(g => [g.id, g]));
    const reordered = [];

    for (const id of orderedIds) {
      if (map.has(id)) {
        reordered.push(map.get(id));
        map.delete(id);
      }
    }
    // Append any remaining groups not present in list
    for (const g of map.values()) {
      reordered.push(g);
    }

    await this._set({ groups: reordered });
    return reordered;
  },

  async addTabsToGroup(groupId, newTabs) {
    const group = await this.getGroupById(groupId);
    if (!group) return null;

    const formattedTabs = newTabs.map(t => ({
      id: t.id || this.generateId('tab'),
      url: t.url || 'about:blank',
      title: t.title || t.url || 'Untitled Tab',
      favIconUrl: t.favIconUrl || '',
      pinned: Boolean(t.pinned),
      cookieStoreId: t.cookieStoreId || 'firefox-default'
    }));

    group.tabs.push(...formattedTabs);
    return await this.updateGroup(groupId, { tabs: group.tabs });
  },

  async removeTabFromGroup(groupId, tabIndex) {
    const group = await this.getGroupById(groupId);
    if (!group) return null;

    if (tabIndex >= 0 && tabIndex < group.tabs.length) {
      group.tabs.splice(tabIndex, 1);
      return await this.updateGroup(groupId, { tabs: group.tabs });
    }
    return group;
  },

  async moveTab(sourceGroupId, sourceIndex, targetGroupId, targetIndex) {
    const groups = await this.getGroups();
    const src = groups.find(g => g.id === sourceGroupId);
    const tgt = groups.find(g => g.id === targetGroupId);

    if (!src || !tgt) return false;
    if (sourceIndex < 0 || sourceIndex >= src.tabs.length) return false;

    const [movedTab] = src.tabs.splice(sourceIndex, 1);
    if (typeof targetIndex === 'number' && targetIndex >= 0) {
      tgt.tabs.splice(targetIndex, 0, movedTab);
    } else {
      tgt.tabs.push(movedTab);
    }

    src.updatedAt = Date.now();
    tgt.updatedAt = Date.now();

    await this._set({ groups });
    return true;
  },

  async removeDuplicates(groupId) {
    const group = await this.getGroupById(groupId);
    if (!group) return 0;

    const seen = new Set();
    const initialCount = group.tabs.length;
    const uniqueTabs = [];

    for (const tab of group.tabs) {
      const key = `${tab.url}::${tab.cookieStoreId || ''}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueTabs.push(tab);
      }
    }

    const removedCount = initialCount - uniqueTabs.length;
    if (removedCount > 0) {
      await this.updateGroup(groupId, { tabs: uniqueTabs });
    }
    return removedCount;
  },

  async mergeGroups(sourceGroupId, targetGroupId, keepSource = false) {
    const groups = await this.getGroups();
    const src = groups.find(g => g.id === sourceGroupId);
    const tgt = groups.find(g => g.id === targetGroupId);

    if (!src || !tgt || src.id === tgt.id) return null;

    tgt.tabs.push(...src.tabs);
    tgt.updatedAt = Date.now();

    let updatedGroups;
    if (!keepSource) {
      updatedGroups = groups.filter(g => g.id !== sourceGroupId);
    } else {
      updatedGroups = groups;
    }

    await this._set({ groups: updatedGroups });
    return tgt;
  },

  /* ================= WINDOW / TAB CAPTURE & RESTORE ================= */

  async captureCurrentWindow() {
    if (typeof chrome === 'undefined' || !chrome.tabs?.query) {
      return [];
    }
    const currentWindowTabs = await chrome.tabs.query({ currentWindow: true });
    return currentWindowTabs.map(t => ({
      id: this.generateId('tab'),
      url: t.url,
      title: t.title || t.url,
      favIconUrl: t.favIconUrl || '',
      pinned: t.pinned,
      cookieStoreId: t.cookieStoreId || 'firefox-default'
    }));
  },

  async saveCurrentWindowAsGroup(name, customColor = null, closeTabs = false) {
    const tabs = await this.captureCurrentWindow();
    if (!tabs || tabs.length === 0) return null;

    const groupName = name?.trim() || `Session - ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const color = customColor || this.PALETTE_COLORS[Math.floor(Math.random() * this.PALETTE_COLORS.length)];

    const newGroup = await this.saveGroup({
      name: groupName,
      color,
      tabs
    });

    if (closeTabs && typeof chrome !== 'undefined' && chrome.tabs) {
      const windowTabs = await chrome.tabs.query({ currentWindow: true });
      // Open a blank new tab before closing so the window doesn't close immediately
      await chrome.tabs.create({});
      const idsToClose = windowTabs.map(t => t.id).filter(Boolean);
      if (idsToClose.length > 0) {
        await chrome.tabs.remove(idsToClose);
      }
    }

    return newGroup;
  },

  async restoreGroup(groupId, mode = 'new-window') {
    const group = await this.getGroupById(groupId);
    if (!group || !group.tabs || group.tabs.length === 0) return false;

    return await this._openTabs(group.tabs, mode);
  },

  async _openTabs(tabsList, mode = 'new-window') {
    if (typeof chrome === 'undefined' || !chrome.tabs) {
      console.warn('Browser tabs API not available');
      return false;
    }

    if (mode === 'new-window') {
      // Create new window with the first tab
      const firstTab = tabsList[0];
      const winOptions = {};
      if (firstTab.url && !firstTab.url.startsWith('about:')) {
        winOptions.url = firstTab.url;
      }
      
      const newWin = await chrome.windows.create(winOptions);
      const createdTabs = await chrome.tabs.query({ windowId: newWin.id });
      const firstTabId = createdTabs[0]?.id;

      // Set properties for the first tab
      if (firstTab.cookieStoreId && firstTab.cookieStoreId !== 'firefox-default') {
        try {
          // In Firefox, to change cookieStoreId on a newly created window tab, we create a new container tab and remove the default one
          const containerTab = await chrome.tabs.create({
            windowId: newWin.id,
            url: firstTab.url,
            pinned: firstTab.pinned,
            cookieStoreId: firstTab.cookieStoreId
          });
          if (firstTabId) await chrome.tabs.remove(firstTabId);
        } catch (e) {
          console.warn('Failed to restore container tab for first tab:', e);
        }
      } else if (firstTab.pinned && firstTabId) {
        await chrome.tabs.update(firstTabId, { pinned: true });
      }

      // Open the remaining tabs
      for (let i = 1; i < tabsList.length; i++) {
        const t = tabsList[i];
        const tabOptions = {
          windowId: newWin.id,
          url: t.url,
          pinned: Boolean(t.pinned)
        };
        if (t.cookieStoreId && t.cookieStoreId !== 'firefox-default') {
          tabOptions.cookieStoreId = t.cookieStoreId;
        }
        try {
          await chrome.tabs.create(tabOptions);
        } catch (err) {
          // If container fails or special URL fails
          delete tabOptions.cookieStoreId;
          await chrome.tabs.create(tabOptions).catch(console.error);
        }
      }
      return true;
    }

    if (mode === 'replace') {
      const existingTabs = await chrome.tabs.query({ currentWindow: true });
      // Create tabs first, then remove previous ones
      for (const t of tabsList) {
        const tabOptions = {
          url: t.url,
          pinned: Boolean(t.pinned)
        };
        if (t.cookieStoreId && t.cookieStoreId !== 'firefox-default') {
          tabOptions.cookieStoreId = t.cookieStoreId;
        }
        try {
          await chrome.tabs.create(tabOptions);
        } catch (err) {
          delete tabOptions.cookieStoreId;
          await chrome.tabs.create(tabOptions).catch(console.error);
        }
      }
      const oldIds = existingTabs.map(t => t.id).filter(Boolean);
      if (oldIds.length > 0) {
        await chrome.tabs.remove(oldIds);
      }
      return true;
    }

    // Default: 'current-window' (append)
    for (const t of tabsList) {
      const tabOptions = {
        url: t.url,
        pinned: Boolean(t.pinned)
      };
      if (t.cookieStoreId && t.cookieStoreId !== 'firefox-default') {
        tabOptions.cookieStoreId = t.cookieStoreId;
      }
      try {
        await chrome.tabs.create(tabOptions);
      } catch (err) {
        delete tabOptions.cookieStoreId;
        await chrome.tabs.create(tabOptions).catch(console.error);
      }
    }
    return true;
  },

  /* ================= AUTO-SNAPSHOTS & SESSIONS ================= */

  async getSnapshots() {
    const data = await this._get(['snapshots']);
    return Array.isArray(data.snapshots) ? data.snapshots : [];
  },

  async createSnapshot(type = 'auto') {
    if (typeof chrome === 'undefined' || !chrome.windows?.getAll) {
      return null;
    }

    const windows = await chrome.windows.getAll({ populate: true });
    const settings = await this.getSettings();
    const maxSnapshots = settings.maxSnapshots || 15;

    const snapWindows = windows.map(w => ({
      windowId: w.id,
      focused: w.focused,
      tabs: (w.tabs || []).map(t => ({
        id: this.generateId('tab'),
        url: t.url,
        title: t.title || t.url,
        favIconUrl: t.favIconUrl || '',
        pinned: t.pinned,
        cookieStoreId: t.cookieStoreId || 'firefox-default'
      }))
    }));

    const totalTabs = snapWindows.reduce((sum, w) => sum + w.tabs.length, 0);

    const snapshot = {
      id: this.generateId('snap'),
      timestamp: Date.now(),
      type, // 'auto' | 'manual'
      windowCount: snapWindows.length,
      tabCount: totalTabs,
      windows: snapWindows
    };

    const snapshots = await this.getSnapshots();
    snapshots.unshift(snapshot);

    // Trim older snapshots beyond max limit
    if (snapshots.length > maxSnapshots) {
      snapshots.length = maxSnapshots;
    }

    await this._set({ snapshots });
    return snapshot;
  },

  async deleteSnapshot(snapshotId) {
    const snapshots = await this.getSnapshots();
    const filtered = snapshots.filter(s => s.id !== snapshotId);
    await this._set({ snapshots: filtered });
    return true;
  },

  async clearSnapshots() {
    await this._set({ snapshots: [] });
    return true;
  },

  async restoreSnapshot(snapshotId, mode = 'new-window') {
    const snapshots = await this.getSnapshots();
    const snapshot = snapshots.find(s => s.id === snapshotId);
    if (!snapshot) return false;

    for (const win of snapshot.windows) {
      if (win.tabs && win.tabs.length > 0) {
        await this._openTabs(win.tabs, mode);
      }
    }
    return true;
  },

  /* ================= SETTINGS ================= */

  async getSettings() {
    const data = await this._get(['settings']);
    return { ...this.DEFAULT_SETTINGS, ...(data.settings || {}) };
  },

  async saveSettings(updates) {
    const current = await this.getSettings();
    const merged = { ...current, ...updates };
    await this._set({ settings: merged });
    return merged;
  },

  /* ================= EXPORT & IMPORT ================= */

  async exportAllData() {
    const groups = await this.getGroups();
    const snapshots = await this.getSnapshots();
    const settings = await this.getSettings();

    const backup = {
      version: 1,
      exportedAt: new Date().toISOString(),
      tabnest: true,
      groups,
      snapshots,
      settings
    };

    return JSON.stringify(backup, null, 2);
  },

  async importData(jsonContent, mode = 'merge') {
    let parsed;
    try {
      parsed = typeof jsonContent === 'string' ? JSON.parse(jsonContent) : jsonContent;
    } catch (err) {
      throw new Error('Invalid JSON format');
    }

    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid backup file content');
    }

    const importedGroups = Array.isArray(parsed.groups) ? parsed.groups : [];
    const importedSnapshots = Array.isArray(parsed.snapshots) ? parsed.snapshots : [];

    if (mode === 'replace') {
      await this._set({
        groups: importedGroups,
        snapshots: importedSnapshots,
        settings: { ...this.DEFAULT_SETTINGS, ...(parsed.settings || {}) }
      });
      return { groupsAdded: importedGroups.length, mode: 'replaced' };
    }

    // Merge Mode
    const currentGroups = await this.getGroups();
    const groupMap = new Map(currentGroups.map(g => [g.id, g]));

    for (const g of importedGroups) {
      if (groupMap.has(g.id)) {
        // Assign new ID to prevent collision on merge
        g.id = this.generateId('grp_imported');
      }
      groupMap.set(g.id, g);
    }

    const mergedGroups = Array.from(groupMap.values());
    await this._set({ groups: mergedGroups });

    return { groupsAdded: importedGroups.length, mode: 'merged' };
  },

  /* ================= UTILITIES ================= */

  copyGroupUrls(group, format = 'text') {
    if (!group || !group.tabs) return '';
    if (format === 'markdown') {
      return group.tabs.map(t => `- [${t.title || t.url}](${t.url})`).join('\n');
    }
    return group.tabs.map(t => t.url).join('\n');
  },

  getFaviconUrl(tab) {
    if (!tab || !tab.url) return '../icons/default-favicon.svg';
    const url = tab.url;

    if (tab.favIconUrl && tab.favIconUrl.startsWith('data:')) {
      return tab.favIconUrl;
    }
    if (tab.favIconUrl && (tab.favIconUrl.startsWith('http://') || tab.favIconUrl.startsWith('https://'))) {
      return tab.favIconUrl;
    }

    try {
      if (url.startsWith('http://') || url.startsWith('https://')) {
        const hostname = new URL(url).hostname;
        if (hostname) {
          return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=32`;
        }
      }
    } catch {}

    return '../icons/default-favicon.svg';
  },

  async getOpenUrlSet() {
    if (typeof chrome === 'undefined' || !chrome.tabs?.query) {
      return new Set();
    }
    try {
      const openTabs = await chrome.tabs.query({});
      const set = new Set();
      for (const t of openTabs) {
        if (!t.url) continue;
        set.add(t.url);
        try {
          const parsed = new URL(t.url);
          set.add((parsed.origin + parsed.pathname).replace(/\/$/, '').toLowerCase());
        } catch {
          set.add(t.url.replace(/\/$/, '').toLowerCase());
        }
      }
      return set;
    } catch {
      return new Set();
    }
  },

  async openOrSwitchToTab(tabObj) {
    if (!tabObj || !tabObj.url || typeof chrome === 'undefined' || !chrome.tabs) {
      return null;
    }

    const targetUrl = tabObj.url;

    try {
      const openTabs = await chrome.tabs.query({});
      const normalize = (u) => {
        if (!u) return '';
        try {
          const parsed = new URL(u);
          return (parsed.origin + parsed.pathname).replace(/\/$/, '').toLowerCase();
        } catch {
          return (u || '').replace(/\/$/, '').toLowerCase();
        }
      };

      const targetNorm = normalize(targetUrl);

      // 1. If tab is already open, SWITCH TO IT!
      let match = openTabs.find(t => t.url === targetUrl);
      if (!match && !targetUrl.startsWith('about:')) {
        match = openTabs.find(t => normalize(t.url) === targetNorm);
      }

      if (match) {
        await chrome.tabs.update(match.id, { active: true });
        if (match.windowId) {
          await chrome.windows.update(match.windowId, { focused: true });
        }
        return { action: 'switched', tab: match };
      }

      // 2. If active tab in current window is empty/blank, navigate it!
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const isBlank = activeTab && (
        activeTab.url === 'about:newtab' ||
        activeTab.url === 'about:blank' ||
        activeTab.url === 'about:home' ||
        activeTab.url.startsWith('chrome://browser/content/blank.html')
      );

      if (isBlank && (!tabObj.cookieStoreId || tabObj.cookieStoreId === activeTab.cookieStoreId || tabObj.cookieStoreId === 'firefox-default')) {
        await chrome.tabs.update(activeTab.id, { url: targetUrl });
        return { action: 'navigated', tab: activeTab };
      }

      // 3. Otherwise create a new tab in current window
      const tabOptions = { url: targetUrl, pinned: Boolean(tabObj.pinned) };
      if (tabObj.cookieStoreId && tabObj.cookieStoreId !== 'firefox-default') {
        tabOptions.cookieStoreId = tabObj.cookieStoreId;
      }

      try {
        const created = await chrome.tabs.create(tabOptions);
        return { action: 'created', tab: created };
      } catch (err) {
        delete tabOptions.cookieStoreId;
        const created = await chrome.tabs.create(tabOptions);
        return { action: 'created', tab: created };
      }
    } catch (err) {
      console.error('Error in openOrSwitchToTab:', err);
      return null;
    }
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = TabStorage;
}
