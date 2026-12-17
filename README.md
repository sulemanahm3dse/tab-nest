# TabNest - Tab Groups & Session Manager for Firefox

**TabNest** is a privacy-first, lightweight tab group and workspace manager built specifically for Mozilla Firefox (Manifest V3). It lets you save, organize, search, and restore tab groups and browser sessions with full support for Firefox Multi-Account Containers, periodic auto-snapshots, and 1-click JSON backup/restore.

---

## ✨ Features

- **Tab Groups & Workspaces**:
  - Save open windows as named, color-coded tab groups.
  - Create custom groups and drag tabs between them.
  - Open individual tabs or restore entire groups in a new window, the current window, or replace open tabs.
  - Option to automatically close open tabs after saving to free up memory.
- **Firefox Multi-Account Containers**:
  - Automatically captures each tab's container (Personal, Work, Banking, Shopping, etc.).
  - Displays container badge indicators with matching container colors.
  - Preserves container identities upon restore so tabs reopen inside the exact right container.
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
  - **Persistent Sidebar**: Full-featured workspace panel that docks beside your web pages.
  - **Settings & Options Page**: Manage restore modes, snapshot intervals, and backups.
  - **Dark / Light Mode**: Automatically matches Firefox and system settings.
- **100% Local & Private**:
  - All data is stored in `browser.storage.local`.
  - Zero external tracking, zero cloud dependencies.
  - Full JSON Export and Import for offline backup and migration.

---

## 📁 Project Structure

```
tab-mangement/
├── manifest.json              # Firefox Manifest V3 configuration
├── background/
│   └── background.js          # Background alarms, context menus, and shortcuts
├── common/
│   ├── common.css             # Shared design system, theme tokens, buttons & badges
│   ├── containers.js          # Firefox Multi-Account Containers helper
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

## 🚀 Loading in Firefox (Quick Start)

### Method 1: Load Unpacked Source (Recommended for Development)

1. Open Firefox and type `about:debugging#/runtime/this-firefox` in the address bar.
2. Click the **"Load Temporary Add-on..."** button.
3. In the file picker, navigate to this project folder:
   `/run/media/sulemanahmed/Workspace/project-workspace/tab-mangement`
4. Select `manifest.json`.
5. TabNest is now active! You will see the TabNest icon in your Firefox toolbar and sidebar.

### Method 2: Load Packaged Zip File

You can also directly select `tabnest-extension.zip` in the **"Load Temporary Add-on..."** file dialog.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> | Save Window | Instantly snapshots the active window as a new tab group |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>B</kbd> | Toggle Sidebar | Toggles the TabNest side panel workspace |

> **Customizing Shortcuts**: To change any shortcut, open `about:addons` in Firefox, click the gear icon (⚙) at the top right, and choose **"Manage Extension Shortcuts"**.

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
- `contextualIdentities` & `cookies`: Read and restore Firefox Multi-Account Container identities.
