# TabNest - Tab Groups & Session Manager for Chrome

**TabNest** is a privacy-first, lightweight tab group and workspace manager built for Google Chrome (Manifest V3). It lets you save, organize, search, and restore tab groups and browser sessions with periodic auto-snapshots, duplicate detection, and 1-click JSON backup/restore.

---

## ✨ Features

- **Tab Groups & Workspaces**:
  - Save open windows as named, color-coded tab groups.
  - Create custom groups and drag tabs between them.
  - Open individual tabs or restore entire groups in a new window, the current window, or replace open tabs.
  - Option to automatically close open tabs after saving to free up memory.
- **Group Management & Deduplication**:
  - Color tag picker (10 preset themes).
  - Double-click or menu to rename groups inline.
  - Drag-and-drop to reorder groups or move tabs between groups.
  - 1-click **Duplicate Tab Removal** to clean up clutter.
  - **Merge Groups** (combine multiple projects into one).
  - **Copy URLs** to clipboard (as plain text or Markdown list).
- **Background Auto-Snapshots**:
  - Automatic rolling snapshots of all open windows every 15, 30, or 60 minutes.
  - Inspect, restore, or convert any snapshot into a saved tab group.
- **Dual UI Interfaces**:
  - **Toolbar Popup**: Quick-save active window, view recent groups, search, and launch workspaces.
  - **Persistent Side Panel**: Full-featured workspace panel that docks beside your web pages.
  - **Settings & Options Page**: Manage restore modes, snapshot intervals, and backups.
  - **Dark / Light Mode**: Automatically matches Chrome and system settings.
- **100% Local & Private**:
  - All data is stored in `chrome.storage.local`.
  - Zero external tracking, zero cloud dependencies.
  - Full JSON Export and Import for offline backup and migration.

---

## 📁 Project Structure

```
tab-mangement/
├── manifest.json              # Chrome Manifest V3 configuration
├── background/
│   └── background.js          # Background alarms, context menus, and shortcuts
├── common/
│   ├── common.css             # Shared design system, theme tokens, buttons & badges
│   └── storage.js             # Data persistence, group CRUD, snapshots, export/import
├── popup/
│   ├── popup.html             # Compact toolbar popup
│   ├── popup.css              # Popup styling
│   └── popup.js               # Quick-save and recent group actions
├── sidebar/
│   ├── sidebar.html           # Full workspace side panel
│   ├── sidebar.css            # Sidebar layout and drag-and-drop styles
│   └── sidebar.js             # Workspace management, snapshots, and group editor
├── options/
│   ├── options.html           # Settings, auto-snapshot rules, and backup center
│   ├── options.css            # Settings page styling
│   └── options.js             # Form controls, export/import file handlers
├── icons/                     # Extension icons (SVG + PNG 16, 32, 48, 96, 128)
├── README.md                  # Documentation and user guide
└── tabnest-extension.zip      # Ready-to-load packaged extension
```

---

## 🚀 Loading in Chrome (Quick Start)

### Method 1: Load Unpacked Source (Recommended for Development)

1. Open Chrome and navigate to `chrome://extensions`.
2. Enable **Developer mode** using the toggle in the top-right corner.
3. Click **Load unpacked**.
4. Select this project folder (`tab-mangement`).
5. TabNest is now active! You will see the TabNest icon in your Chrome toolbar and side panel.

### Method 2: Load Packaged Zip File

You can also directly select `tabnest-extension.zip` in the **"Load Temporary Add-on..."** file dialog.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> | Save Window | Instantly snapshots the active window as a new tab group |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>B</kbd> | Toggle Sidebar | Toggles the TabNest side panel workspace |

> **Customizing Shortcuts**: To change any shortcut, open `chrome://extensions/shortcuts` in Chrome.

---

## 📦 How to Re-Package the Extension

To generate an updated `tabnest-extension.zip`:

```bash
zip -r tabnest-extension.zip manifest.json background/ common/ popup/ sidebar/ options/ icons/ README.md
```

To submit the extension to Mozilla Add-ons (AMO) for public or self-distribution signing:
1. Create a free account on [addons.mozilla.org (AMO)](https://addons.mozilla.org/).
2. Submit `tabnest-extension.zip` under **"Submit a New Add-on"**.
3. Choose **"On this site"** (public listing) or **"On your own"** (signed `.xpi` file for private installation).

---

## 🛡️ Permissions Justification

- `tabs`: Read open tabs (URL, title, favicon, container) to save groups, and create tabs on restore.
- `storage`: Persist groups and snapshots locally via `browser.storage.local`.
- `alarms`: Periodically trigger rolling auto-snapshots without keeping memory active.
- `contextMenus`: Provide "Save Tab" and "Save Window" shortcuts in right-click menus.
- `sidePanel`: Open and manage the TabNest side panel.
