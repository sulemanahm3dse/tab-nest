/**
 * TabNest - Options & Settings Controller
 */

document.addEventListener('DOMContentLoaded', async () => {
  // Elements
  const selectRestoreMode = document.getElementById('selectRestoreMode');
  const chkCloseTabsAfterSave = document.getElementById('chkCloseTabsAfterSave');
  const selectTheme = document.getElementById('selectTheme');
  const chkAutoSnapshot = document.getElementById('chkAutoSnapshot');
  const selectSnapshotInterval = document.getElementById('selectSnapshotInterval');
  const selectMaxSnapshots = document.getElementById('selectMaxSnapshots');
  const rowSnapshotInterval = document.getElementById('rowSnapshotInterval');

  const btnExportJson = document.getElementById('btnExportJson');
  const btnTriggerImport = document.getElementById('btnTriggerImport');
  const importFileInput = document.getElementById('importFileInput');
  const importMode = document.getElementById('importMode');
  const btnResetAll = document.getElementById('btnResetAll');
  const toastContainer = document.getElementById('toastContainer');

  // Load current settings
  const settings = await TabStorage.getSettings();

  selectRestoreMode.value = settings.defaultRestoreMode || 'new-window';
  chkCloseTabsAfterSave.checked = Boolean(settings.closeTabsAfterSave);
  selectTheme.value = settings.theme || 'system';
  chkAutoSnapshot.checked = Boolean(settings.autoSnapshotEnabled);
  selectSnapshotInterval.value = String(settings.autoSnapshotInterval || 30);
  selectMaxSnapshots.value = String(settings.maxSnapshots || 15);

  applyTheme(settings.theme);

  // Helper to save setting
  async function updateSetting(key, val) {
    const updated = await TabStorage.saveSettings({ [key]: val });
    showToast('Settings saved.');
    return updated;
  }

  function applyTheme(theme) {
    if (theme === 'dark' || theme === 'light') {
      document.documentElement.setAttribute('data-theme', theme);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }

  function showToast(message, duration = 3000) {
    const toast = document.createElement('div');
    toast.className = 'toast-banner';
    toast.innerHTML = `
      <span>${message}</span>
      <button class="btn-icon" style="padding:2px;">&times;</button>
    `;
    toast.querySelector('button').addEventListener('click', () => toast.remove());
    toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), duration);
  }

  // Event Listeners for settings
  selectRestoreMode.addEventListener('change', () => {
    updateSetting('defaultRestoreMode', selectRestoreMode.value);
  });

  chkCloseTabsAfterSave.addEventListener('change', () => {
    updateSetting('closeTabsAfterSave', chkCloseTabsAfterSave.checked);
  });

  selectTheme.addEventListener('change', () => {
    const val = selectTheme.value;
    applyTheme(val);
    updateSetting('theme', val);
  });

  chkAutoSnapshot.addEventListener('change', () => {
    const enabled = chkAutoSnapshot.checked;
    updateSetting('autoSnapshotEnabled', enabled);
    rowSnapshotInterval.style.opacity = enabled ? '1' : '0.5';
  });

  selectSnapshotInterval.addEventListener('change', () => {
    updateSetting('autoSnapshotInterval', parseInt(selectSnapshotInterval.value, 10));
  });

  selectMaxSnapshots.addEventListener('change', () => {
    updateSetting('maxSnapshots', parseInt(selectMaxSnapshots.value, 10));
  });

  // Navigation link clicks
  document.querySelectorAll('.settings-nav .nav-item').forEach(link => {
    link.addEventListener('click', (e) => {
      document.querySelectorAll('.settings-nav .nav-item').forEach(l => l.classList.remove('active'));
      link.classList.add('active');
    });
  });

  // Export Data to JSON
  btnExportJson.addEventListener('click', async () => {
    try {
      const json = await TabStorage.exportAllData();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().split('T')[0];
      a.href = url;
      a.download = `tabnest-backup-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Backup downloaded successfully!');
    } catch (err) {
      console.error(err);
      showToast('Failed to export backup.');
    }
  });

  // Import Data from JSON
  btnTriggerImport.addEventListener('click', () => {
    importFileInput.value = '';
    importFileInput.click();
  });

  importFileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const mode = importMode.value;
    if (mode === 'replace') {
      const confirmReplace = confirm('Replacing will overwrite all existing tab groups and snapshots with the file contents. Proceed?');
      if (!confirmReplace) return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const content = event.target.result;
        const result = await TabStorage.importData(content, mode);
        showToast(`Successfully ${result.mode} ${result.groupsAdded} group(s)!`);
      } catch (err) {
        alert(`Error importing backup: ${err.message}`);
      }
    };
    reader.readAsText(file);
  });

  // Reset All
  btnResetAll.addEventListener('click', async () => {
    const confirm1 = confirm('WARNING: Are you sure you want to delete ALL TabNest groups, snapshots, and custom settings?');
    if (!confirm1) return;
    const confirm2 = confirm('This cannot be undone. Make sure you exported a backup if you need your tabs. Proceed with deletion?');
    if (!confirm2) return;

    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.clear();
    } else if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    showToast('All TabNest data has been reset.');
    setTimeout(() => location.reload(), 1500);
  });
});
