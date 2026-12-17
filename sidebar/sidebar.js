/**
 * TabNest - Sidebar Workspace Controller
 */

document.addEventListener('DOMContentLoaded', async () => {
  // Navigation elements
  const navGroups = document.getElementById('navGroups');
  const navSnapshots = document.getElementById('navSnapshots');
  const viewGroups = document.getElementById('viewGroups');
  const viewSnapshots = document.getElementById('viewSnapshots');
  const badgeGroupCount = document.getElementById('badgeGroupCount');
  const badgeSnapshotCount = document.getElementById('badgeSnapshotCount');
  const btnOptions = document.getElementById('btnOptions');

  // Groups toolbar elements
  const btnSaveCurrentWindow = document.getElementById('btnSaveCurrentWindow');
  const btnNewEmptyGroup = document.getElementById('btnNewEmptyGroup');
  const groupSearchInput = document.getElementById('groupSearchInput');
  const groupsList = document.getElementById('groupsList');

  // Snapshots elements
  const snapshotsList = document.getElementById('snapshotsList');
  const btnTakeSnapshot = document.getElementById('btnTakeSnapshot');
  const btnClearSnapshots = document.getElementById('btnClearSnapshots');

  // Modals & toast
  const modalNewGroup = document.getElementById('modalNewGroup');
  const inputNewGroupName = document.getElementById('inputNewGroupName');
  const colorPickerPalette = document.getElementById('colorPickerPalette');
  const btnCancelNewGroup = document.getElementById('btnCancelNewGroup');
  const btnConfirmNewGroup = document.getElementById('btnConfirmNewGroup');

  const modalMerge = document.getElementById('modalMerge');
  const mergeSourceDesc = document.getElementById('mergeSourceDesc');
  const selectMergeTarget = document.getElementById('selectMergeTarget');
  const chkKeepSourceGroup = document.getElementById('chkKeepSourceGroup');
  const btnCancelMerge = document.getElementById('btnCancelMerge');
  const btnConfirmMerge = document.getElementById('btnConfirmMerge');

  const toastContainer = document.getElementById('toastContainer');

  // State
  let allGroups = [];
  let allSnapshots = [];
  let expandedGroupIds = new Set();
  let selectedNewGroupColor = TabStorage.PALETTE_COLORS[0];
  let activeMergeSourceId = null;
  let draggedGroupId = null;
  let draggedTabInfo = null; // { groupId, tabIndex }

  // Init theme & containers
  const settings = await TabStorage.getSettings();
  if (settings.theme === 'dark' || settings.theme === 'light') {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }

  // Toast Helper
  function showToast(message, duration = 3000) {
    const toast = document.createElement('div');
    toast.className = 'toast-banner';
    toast.innerHTML = `
      <span>${escapeHtml(message)}</span>
      <button class="btn-icon" style="padding:2px;">&times;</button>
    `;
    toast.querySelector('button').addEventListener('click', () => toast.remove());
    toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), duration);
  }

  // Navigation switching
  navGroups.addEventListener('click', () => {
    navGroups.classList.add('active');
    navSnapshots.classList.remove('active');
    viewGroups.classList.add('active');
    viewSnapshots.classList.remove('active');
  });

  navSnapshots.addEventListener('click', () => {
    navSnapshots.classList.add('active');
    navGroups.classList.remove('active');
    viewSnapshots.classList.add('active');
    viewGroups.classList.remove('active');
    loadSnapshots();
  });

  btnOptions.addEventListener('click', () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    }
  });

  /* ================= GROUPS MANAGEMENT ================= */

  let currentOpenUrls = new Set();
  async function loadGroups() {
    allGroups = await TabStorage.getGroups();
    currentOpenUrls = await TabStorage.getOpenUrlSet();
    badgeGroupCount.textContent = allGroups.length;
    renderGroups(filterGroups(allGroups, groupSearchInput.value.trim()));
  }

  function filterGroups(groups, query) {
    if (!query) return groups;
    const q = query.toLowerCase();
    return groups.filter(g => {
      const nameMatch = g.name.toLowerCase().includes(q);
      const tabMatch = g.tabs.some(t => 
        (t.title && t.title.toLowerCase().includes(q)) || 
        (t.url && t.url.toLowerCase().includes(q))
      );
      return nameMatch || tabMatch;
    });
  }

  function renderGroups(groups) {
    groupsList.innerHTML = '';

    if (groups.length === 0) {
      groupsList.innerHTML = `
        <div class="empty-state">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>
          </svg>
          <p style="font-weight:600;">No tab groups found</p>
          <span style="font-size:11px; color:var(--text-dim)">Click "Save Window" or "New Group" to get started.</span>
        </div>
      `;
      return;
    }

    groups.forEach(group => {
      const isExpanded = expandedGroupIds.has(group.id);
      const card = document.createElement('div');
      card.className = 'group-card';
      card.setAttribute('data-group-id', group.id);

      card.innerHTML = `
        <div class="group-header" style="border-left-color: ${group.color || '#6366f1'}">
          <div class="group-title-container">
            <span class="group-drag-handle" title="Drag to reorder group">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/>
                <circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>
              </svg>
            </span>
            <span class="color-dot" style="background-color: ${group.color || '#6366f1'}"></span>
            <span class="group-title-text" title="Double click to rename">${escapeHtml(group.name)}</span>
            <span class="badge badge-count">${group.tabs.length}</span>
          </div>
          <div class="group-controls">
            <button class="btn-icon btn-restore-group" title="Restore group in new window">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect width="18" height="14" x="3" y="5" rx="2"/><path d="M3 10h18"/><circle cx="6" cy="7.5" r="0.75" fill="currentColor"/><circle cx="9" cy="7.5" r="0.75" fill="currentColor"/>
              </svg>
            </button>
            <div class="menu-wrapper">
              <button class="btn-icon btn-menu-toggle" title="More actions">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>
                </svg>
              </button>
              <div class="dropdown-menu">
                <button class="menu-item action-open-current">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                  Add to Current Window
                </button>
                <button class="menu-item action-replace-current">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
                  Replace Current Window
                </button>
                <div class="menu-divider"></div>
                <button class="menu-item action-add-active">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
                  Add Current Tab Here
                </button>
                <button class="menu-item action-rename">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                  Rename Group
                </button>
                <button class="menu-item action-remove-dupes">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
                  Remove Duplicates
                </button>
                <button class="menu-item action-copy-urls">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                  Copy All URLs
                </button>
                <button class="menu-item action-merge">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/></svg>
                  Merge into...
                </button>
                <div class="menu-divider"></div>
                <button class="menu-item danger action-delete-group">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
                  Delete Group
                </button>
              </div>
            </div>
            <button class="btn-icon btn-toggle-expand">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="transform: ${isExpanded ? 'rotate(180deg)' : 'rotate(0)'}">
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>
          </div>
        </div>

        ${isExpanded ? `
          <div class="group-tabs-list" data-group-id="${group.id}">
            ${group.tabs.length === 0 ? '<div style="padding:10px; text-align:center; color:var(--text-dim); font-size:11px;">Group is empty. Drag tabs here or use "Add Current Tab".</div>' : ''}
            ${group.tabs.map((tab, idx) => {
              const domain = extractDomain(tab.url);
              const faviconSrc = TabStorage.getFaviconUrl(tab);
              const norm = tab.url ? tab.url.replace(/\/$/, '').toLowerCase() : '';
              const isOpen = currentOpenUrls.has(tab.url) || currentOpenUrls.has(norm);
              return `
                <div class="tab-row ${isOpen ? 'tab-is-open' : ''}" draggable="true" data-group-id="${group.id}" data-tab-index="${idx}" title="${escapeHtml(tab.title)}&#10;${escapeHtml(tab.url)}${isOpen ? '&#10;● Currently open — click to switch' : ''}">
                  <div class="tab-main-info">
                    <img class="tab-favicon"
                         src="${faviconSrc}"
                         data-domain="${escapeHtml(domain)}">
                    <div class="tab-titles">
                      <span class="tab-page-title">${escapeHtml(tab.title || tab.url)}</span>
                      <span class="tab-page-domain">${escapeHtml(domain)}</span>
                    </div>
                  </div>
                  <div class="tab-badges-actions">
                    ${isOpen ? `<span class="badge-open-tab" title="Currently open — click to switch directly">Open</span>` : ''}
                    ${tab.pinned ? `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--warning)" stroke-width="2.5"><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>` : ''}
                    <button class="btn-icon btn-tab-remove" data-group-id="${group.id}" data-tab-index="${idx}" title="Remove tab from group">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
      `;

      // Stop propagation on controls & attach favicon fallback
      card.querySelectorAll('.group-controls, .tab-badges-actions').forEach(el => {
        el.addEventListener('click', (e) => e.stopPropagation());
      });
      card.querySelectorAll('.tab-favicon').forEach(img => {
        img.addEventListener('error', function onFaviconError() {
          if (!this.dataset.fallback) {
            this.dataset.fallback = '1';
            this.src = 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(this.dataset.domain || '') + '&sz=32';
          } else {
            this.removeEventListener('error', onFaviconError);
            this.src = '../icons/default-favicon.svg';
          }
        });
      });

      // Event: Expand/Collapse
      const header = card.querySelector('.group-header');
      const toggleExpandBtn = card.querySelector('.btn-toggle-expand');
      const toggleHandler = () => {
        if (expandedGroupIds.has(group.id)) {
          expandedGroupIds.delete(group.id);
        } else {
          expandedGroupIds.add(group.id);
        }
        renderGroups(filterGroups(allGroups, groupSearchInput.value.trim()));
      };
      header.addEventListener('click', toggleHandler);

      // Event: Restore in new window
      const restoreBtn = card.querySelector('.btn-restore-group');
      restoreBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        restoreBtn.style.opacity = '0.5';
        await TabStorage.restoreGroup(group.id, 'new-window');
        restoreBtn.style.opacity = '1';
        showToast(`Restored "${group.name}" in new window.`);
      });

      // Event: Dropdown menu toggle
      const menuWrapper = card.querySelector('.menu-wrapper');
      const menuBtn = card.querySelector('.btn-menu-toggle');
      const dropdown = card.querySelector('.dropdown-menu');

      menuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        // Close other dropdowns
        document.querySelectorAll('.dropdown-menu.show').forEach(m => {
          if (m !== dropdown) m.classList.remove('show');
        });
        dropdown.classList.toggle('show');
      });

      // Actions in Dropdown:
      // Open Current Window
      card.querySelector('.action-open-current')?.addEventListener('click', async (e) => {
        e.stopPropagation();
        dropdown.classList.remove('show');
        await TabStorage.restoreGroup(group.id, 'current-window');
        showToast(`Added "${group.name}" to current window.`);
      });

      // Replace Current Window
      card.querySelector('.action-replace-current')?.addEventListener('click', async (e) => {
        e.stopPropagation();
        dropdown.classList.remove('show');
        if (confirm(`Replace all open tabs in this window with tabs from "${group.name}"?`)) {
          await TabStorage.restoreGroup(group.id, 'replace');
        }
      });

      // Add Active Tab to this Group
      card.querySelector('.action-add-active')?.addEventListener('click', async (e) => {
        e.stopPropagation();
        dropdown.classList.remove('show');
        if (typeof chrome !== 'undefined' && chrome.tabs) {
          const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (activeTab) {
            await TabStorage.addTabsToGroup(group.id, [activeTab]);
            expandedGroupIds.add(group.id);
            await loadGroups();
            showToast(`Added active tab to "${group.name}".`);
          }
        }
      });

      // Rename Group
      const titleSpan = card.querySelector('.group-title-text');
      const startRename = () => {
        dropdown.classList.remove('show');
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'group-title-input';
        input.value = group.name;
        titleSpan.replaceWith(input);
        input.focus();
        input.select();

        const finishRename = async () => {
          const newName = input.value.trim() || group.name;
          await TabStorage.updateGroup(group.id, { name: newName });
          await loadGroups();
        };

        input.addEventListener('blur', finishRename);
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            input.removeEventListener('blur', finishRename);
            finishRename();
          } else if (e.key === 'Escape') {
            input.removeEventListener('blur', finishRename);
            loadGroups();
          }
        });
      };
      titleSpan.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        startRename();
      });
      card.querySelector('.action-rename')?.addEventListener('click', (e) => {
        e.stopPropagation();
        startRename();
      });

      // Remove Duplicates
      card.querySelector('.action-remove-dupes')?.addEventListener('click', async (e) => {
        e.stopPropagation();
        dropdown.classList.remove('show');
        const removed = await TabStorage.removeDuplicates(group.id);
        await loadGroups();
        showToast(removed > 0 ? `Removed ${removed} duplicate tab(s).` : 'No duplicate tabs found.');
      });

      // Copy URLs
      card.querySelector('.action-copy-urls')?.addEventListener('click', async (e) => {
        e.stopPropagation();
        dropdown.classList.remove('show');
        const urls = TabStorage.copyGroupUrls(group, 'text');
        await navigator.clipboard.writeText(urls);
        showToast(`Copied ${group.tabs.length} URLs to clipboard!`);
      });

      // Merge into another group
      card.querySelector('.action-merge')?.addEventListener('click', (e) => {
        e.stopPropagation();
        dropdown.classList.remove('show');
        openMergeModal(group.id);
      });

      // Delete Group
      card.querySelector('.action-delete-group')?.addEventListener('click', async (e) => {
        e.stopPropagation();
        dropdown.classList.remove('show');
        if (confirm(`Delete tab group "${group.name}"?`)) {
          await TabStorage.deleteGroup(group.id);
          expandedGroupIds.delete(group.id);
          await loadGroups();
          showToast(`Deleted "${group.name}".`);
        }
      });

      // Tab items events (if expanded)
      if (isExpanded) {
        card.querySelectorAll('.tab-row').forEach(row => {
          const tabIndex = parseInt(row.getAttribute('data-tab-index'), 10);
          const tabObj = group.tabs[tabIndex];

          // Click tab: Switch to existing tab if open, or navigate/open!
          row.addEventListener('click', async () => {
            const res = await TabStorage.openOrSwitchToTab(tabObj);
            if (res?.action === 'switched') {
              showToast('Switched to open tab.');
            }
            await loadGroups();
          });

          // Delete tab from group
          row.querySelector('.btn-tab-remove')?.addEventListener('click', async (e) => {
            e.stopPropagation();
            await TabStorage.removeTabFromGroup(group.id, tabIndex);
            await loadGroups();
          });

          // Tab drag & drop
          row.addEventListener('dragstart', (e) => {
            e.stopPropagation();
            draggedTabInfo = { groupId: group.id, tabIndex };
            row.classList.add('dragging');
            e.dataTransfer.setData('text/plain', tabObj.url);
          });
          row.addEventListener('dragend', () => {
            row.classList.remove('dragging');
            draggedTabInfo = null;
          });
        });

        // Tabs container can accept dropped tabs
        const tabsListEl = card.querySelector('.group-tabs-list');
        tabsListEl.addEventListener('dragover', (e) => {
          e.preventDefault();
          e.stopPropagation();
        });
        tabsListEl.addEventListener('drop', async (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (draggedTabInfo) {
            const { groupId: srcGroupId, tabIndex: srcIndex } = draggedTabInfo;
            if (srcGroupId !== group.id) {
              await TabStorage.moveTab(srcGroupId, srcIndex, group.id, group.tabs.length);
              await loadGroups();
            }
          }
        });
      }

      // Group Drag & Drop (reorder groups using handle only)
      const dragHandle = card.querySelector('.group-drag-handle');
      if (dragHandle) {
        dragHandle.setAttribute('draggable', 'true');
        dragHandle.addEventListener('dragstart', (e) => {
          if (draggedTabInfo) return;
          draggedGroupId = group.id;
          e.dataTransfer.setData('text/plain', group.id);
          card.style.opacity = '0.4';
        });
        dragHandle.addEventListener('dragend', () => {
          card.style.opacity = '1';
          draggedGroupId = null;
        });
      }

      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (draggedTabInfo) {
          card.classList.add('drag-over');
        } else if (draggedGroupId && draggedGroupId !== group.id) {
          card.classList.add('drag-over');
        }
      });

      card.addEventListener('dragleave', () => {
        card.classList.remove('drag-over');
      });

      card.addEventListener('drop', async (e) => {
        e.preventDefault();
        card.classList.remove('drag-over');

        if (draggedTabInfo) {
          // Tab dropped onto group card header
          const { groupId: srcGroupId, tabIndex: srcIndex } = draggedTabInfo;
          if (srcGroupId !== group.id) {
            await TabStorage.moveTab(srcGroupId, srcIndex, group.id, group.tabs.length);
            await loadGroups();
            showToast(`Moved tab into "${group.name}".`);
          }
          draggedTabInfo = null;
          return;
        }

        if (draggedGroupId && draggedGroupId !== group.id) {
          const currentOrder = allGroups.map(g => g.id);
          const fromIndex = currentOrder.indexOf(draggedGroupId);
          const toIndex = currentOrder.indexOf(group.id);
          if (fromIndex !== -1 && toIndex !== -1) {
            currentOrder.splice(fromIndex, 1);
            currentOrder.splice(toIndex, 0, draggedGroupId);
            await TabStorage.reorderGroups(currentOrder);
            await loadGroups();
          }
          draggedGroupId = null;
        }
      });

      groupsList.appendChild(card);
    });
  }

  // Global click closes any open dropdown menus
  document.addEventListener('click', () => {
    document.querySelectorAll('.dropdown-menu.show').forEach(m => m.classList.remove('show'));
  });

  // Save current window button
  btnSaveCurrentWindow.addEventListener('click', async () => {
    btnSaveCurrentWindow.disabled = true;
    try {
      const settings = await TabStorage.getSettings();
      const group = await TabStorage.saveCurrentWindowAsGroup(null, null, settings.closeTabsAfterSave);
      if (group) {
        expandedGroupIds.add(group.id);
        await loadGroups();
        showToast(`Saved window as "${group.name}".`);
      }
    } catch (err) {
      console.error(err);
      showToast('Error saving current window.');
    } finally {
      btnSaveCurrentWindow.disabled = false;
    }
  });

  // New Group Modal
  btnNewEmptyGroup.addEventListener('click', () => {
    inputNewGroupName.value = '';
    selectedNewGroupColor = TabStorage.PALETTE_COLORS[0];
    renderColorPalette();
    modalNewGroup.style.display = 'flex';
    inputNewGroupName.focus();
  });

  function renderColorPalette() {
    colorPickerPalette.innerHTML = '';
    TabStorage.PALETTE_COLORS.forEach(color => {
      const swatch = document.createElement('div');
      swatch.className = `color-swatch ${color === selectedNewGroupColor ? 'selected' : ''}`;
      swatch.style.backgroundColor = color;
      swatch.addEventListener('click', () => {
        selectedNewGroupColor = color;
        renderColorPalette();
      });
      colorPickerPalette.appendChild(swatch);
    });
  }

  btnCancelNewGroup.addEventListener('click', () => {
    modalNewGroup.style.display = 'none';
  });

  btnConfirmNewGroup.addEventListener('click', async () => {
    const name = inputNewGroupName.value.trim() || 'New Group';
    const group = await TabStorage.saveGroup({
      name,
      color: selectedNewGroupColor,
      tabs: []
    });
    modalNewGroup.style.display = 'none';
    expandedGroupIds.add(group.id);
    await loadGroups();
    showToast(`Created group "${name}".`);
  });

  // Merge Modal Logic
  function openMergeModal(sourceGroupId) {
    activeMergeSourceId = sourceGroupId;
    const sourceGroup = allGroups.find(g => g.id === sourceGroupId);
    if (!sourceGroup) return;

    mergeSourceDesc.textContent = `Merge "${sourceGroup.name}" (${sourceGroup.tabs.length} tabs) into another group:`;
    selectMergeTarget.innerHTML = '';

    const otherGroups = allGroups.filter(g => g.id !== sourceGroupId);
    if (otherGroups.length === 0) {
      alert('You need at least one other group to merge into.');
      return;
    }

    otherGroups.forEach(g => {
      const opt = document.createElement('option');
      opt.value = g.id;
      opt.textContent = `${g.name} (${g.tabs.length} tabs)`;
      selectMergeTarget.appendChild(opt);
    });

    chkKeepSourceGroup.checked = false;
    modalMerge.style.display = 'flex';
  }

  btnCancelMerge.addEventListener('click', () => {
    modalMerge.style.display = 'none';
    activeMergeSourceId = null;
  });

  btnConfirmMerge.addEventListener('click', async () => {
    const targetGroupId = selectMergeTarget.value;
    const keepSource = chkKeepSourceGroup.checked;
    if (activeMergeSourceId && targetGroupId) {
      await TabStorage.mergeGroups(activeMergeSourceId, targetGroupId, keepSource);
      modalMerge.style.display = 'none';
      await loadGroups();
      showToast('Groups merged successfully.');
    }
  });

  // Search input filtering
  groupSearchInput.addEventListener('input', () => {
    renderGroups(filterGroups(allGroups, groupSearchInput.value.trim()));
  });

  /* ================= SNAPSHOTS MANAGEMENT ================= */

  async function loadSnapshots() {
    allSnapshots = await TabStorage.getSnapshots();
    badgeSnapshotCount.textContent = allSnapshots.length;
    renderSnapshots(allSnapshots);
  }

  function renderSnapshots(snapshots) {
    snapshotsList.innerHTML = '';

    if (snapshots.length === 0) {
      snapshotsList.innerHTML = `
        <div class="empty-state">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 14 14"/>
          </svg>
          <p style="font-weight:600;">No snapshots recorded yet</p>
          <span style="font-size:11px; color:var(--text-dim)">Snapshots are created automatically or when clicking "Snapshot Now".</span>
        </div>
      `;
      return;
    }

    snapshots.forEach(snap => {
      const card = document.createElement('div');
      card.className = 'snapshot-card';

      const dateStr = new Date(snap.timestamp).toLocaleString([], {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
      });

      card.innerHTML = `
        <div class="snapshot-meta">
          <span class="snapshot-time">${escapeHtml(dateStr)}</span>
          <span class="snapshot-type-tag ${snap.type === 'manual' ? 'tag-manual' : 'tag-auto'}">${snap.type}</span>
        </div>
        <div class="snapshot-stats">
          <span>${snap.tabCount} tabs across ${snap.windowCount} window${snap.windowCount === 1 ? '' : 's'}</span>
        </div>
        <div class="snapshot-actions">
          <button class="btn-secondary btn-sm btn-convert-group" title="Convert into saved group">
            To Group
          </button>
          <button class="btn-primary btn-sm btn-restore-snap" title="Restore snapshot">
            Restore
          </button>
          <button class="btn-ghost btn-sm btn-delete-snap" title="Delete snapshot">
            &times;
          </button>
        </div>
      `;

      // Restore Snapshot
      card.querySelector('.btn-restore-snap').addEventListener('click', async () => {
        await TabStorage.restoreSnapshot(snap.id, 'new-window');
        showToast('Restored snapshot session in new window(s).');
      });

      // Convert into Group
      card.querySelector('.btn-convert-group').addEventListener('click', async () => {
        const flatTabs = [];
        for (const w of snap.windows) {
          flatTabs.push(...w.tabs);
        }
        await TabStorage.saveGroup({
          name: `Snapshot - ${dateStr}`,
          tabs: flatTabs
        });
        await loadGroups();
        navGroups.click();
        showToast('Snapshot converted into a saved group!');
      });

      // Delete Snapshot
      card.querySelector('.btn-delete-snap').addEventListener('click', async () => {
        await TabStorage.deleteSnapshot(snap.id);
        await loadSnapshots();
      });

      snapshotsList.appendChild(card);
    });
  }

  btnTakeSnapshot.addEventListener('click', async () => {
    btnTakeSnapshot.disabled = true;
    try {
      const snap = await TabStorage.createSnapshot('manual');
      if (snap) {
        await loadSnapshots();
        showToast(`Captured snapshot with ${snap.tabCount} tabs.`);
      }
    } finally {
      btnTakeSnapshot.disabled = false;
    }
  });

  btnClearSnapshots.addEventListener('click', async () => {
    if (allSnapshots.length === 0) return;
    if (confirm('Clear all session snapshots?')) {
      await TabStorage.clearSnapshots();
      await loadSnapshots();
      showToast('All snapshots cleared.');
    }
  });

  /* ================= UTILS ================= */

  function extractDomain(url) {
    if (!url) return '';
    try {
      const u = new URL(url);
      return u.hostname;
    } catch {
      return url.split('/')[0] || '';
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Initial load
  await loadGroups();
  allSnapshots = await TabStorage.getSnapshots();
  badgeSnapshotCount.textContent = allSnapshots.length;

  // Keep open tab indicators in sync with browser tab activity
  if (typeof chrome !== 'undefined' && chrome.tabs) {
    let refreshDebounce = null;
    const triggerRefresh = () => {
      clearTimeout(refreshDebounce);
      refreshDebounce = setTimeout(async () => {
        if (viewGroups.classList.contains('active')) {
          currentOpenUrls = await TabStorage.getOpenUrlSet();
          renderGroups(filterGroups(allGroups, groupSearchInput.value.trim()));
        }
      }, 350);
    };

    chrome.tabs.onCreated?.addListener(triggerRefresh);
    chrome.tabs.onRemoved?.addListener(triggerRefresh);
    chrome.tabs.onUpdated?.addListener((tabId, changeInfo) => {
      if (changeInfo.url || changeInfo.status === 'complete') {
        triggerRefresh();
      }
    });
  }
});
