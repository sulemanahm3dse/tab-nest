/**
 * TabNest - Popup Logic
 */

document.addEventListener('DOMContentLoaded', async () => {
  const groupsContainer = document.getElementById('groupsContainer');
  const searchInput = document.getElementById('searchInput');
  const btnSaveCurrentWindow = document.getElementById('btnSaveCurrentWindow');
  const quickGroupName = document.getElementById('quickGroupName');
  const chkCloseTabs = document.getElementById('chkCloseTabs');
  const openTabsStats = document.getElementById('openTabsStats');
  const btnOpenSidebar = document.getElementById('btnOpenSidebar');
  const btnBottomSidebar = document.getElementById('btnBottomSidebar');
  const btnOpenOptions = document.getElementById('btnOpenOptions');

  let allGroups = [];
  let expandedGroupIds = new Set();

  // Load settings & theme
  const settings = await TabStorage.getSettings();
  if (settings.theme === 'dark' || settings.theme === 'light') {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }
  chkCloseTabs.checked = Boolean(settings.closeTabsAfterSave);

  // Update current open tabs stats
  try {
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      const openTabs = await chrome.tabs.query({ currentWindow: true });
      openTabsStats.textContent = `${openTabs.length} tab${openTabs.length === 1 ? '' : 's'} open`;
    }
  } catch (e) {
    console.warn(e);
  }

  // Load groups from storage
  async function loadAndRender() {
    allGroups = await TabStorage.getGroups();
    renderGroups(filterGroups(allGroups, searchInput.value.trim()));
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
    groupsContainer.innerHTML = '';

    if (groups.length === 0) {
      groupsContainer.innerHTML = `
        <div class="empty-state">
          <svg class="empty-icon" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>
          </svg>
          <p>No saved groups found.</p>
          <span style="font-size:11px; color:var(--text-dim)">Click "Save Window" above to create your first tab group.</span>
        </div>
      `;
      return;
    }

    groups.forEach(group => {
      const isExpanded = expandedGroupIds.has(group.id);
      const card = document.createElement('div');
      card.className = 'group-card';

      card.innerHTML = `
        <div class="group-header" data-id="${group.id}">
          <div class="group-info">
            <span class="color-dot" style="background-color: ${group.color || '#6366f1'}"></span>
            <span class="group-title" title="${escapeHtml(group.name)}">${escapeHtml(group.name)}</span>
            <span class="badge badge-count">${group.tabs.length}</span>
          </div>
          <div class="group-actions">
            <button class="btn-icon btn-restore" data-id="${group.id}" title="Restore in new window">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect width="18" height="14" x="3" y="5" rx="2"/><path d="M3 10h18"/><circle cx="6" cy="7.5" r="0.75" fill="currentColor"/><circle cx="9" cy="7.5" r="0.75" fill="currentColor"/>
              </svg>
            </button>
            <button class="btn-icon btn-toggle-expand" data-id="${group.id}" title="Expand / collapse">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="transform: ${isExpanded ? 'rotate(180deg)' : 'rotate(0)'}">
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>
          </div>
        </div>
        ${isExpanded ? `
          <div class="tabs-preview">
            ${group.tabs.map((tab, tIdx) => {
              const faviconSrc = TabStorage.getFaviconUrl(tab);
              const domain = (tab.url && !tab.url.startsWith('about:')) ? new URL(tab.url).hostname : '';
              return `
                <div class="tab-item-link" data-tab-idx="${tIdx}" title="${escapeHtml(tab.title)}&#10;${escapeHtml(tab.url)}">
                  <img class="tab-favicon"
                       src="${faviconSrc}"
                       data-domain="${escapeHtml(domain)}">
                  <span class="tab-title">${escapeHtml(tab.title || tab.url)}</span>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
      `;

      // Stop propagation on group actions & attach favicon fallback
      card.querySelectorAll('.group-actions').forEach(el => {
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

      // Header click toggles expand
      card.querySelector('.group-header').addEventListener('click', () => {
        if (expandedGroupIds.has(group.id)) {
          expandedGroupIds.delete(group.id);
        } else {
          expandedGroupIds.add(group.id);
        }
        renderGroups(filterGroups(allGroups, searchInput.value.trim()));
      });

      // Restore button click
      const restoreBtn = card.querySelector('.btn-restore');
      restoreBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        restoreBtn.style.opacity = '0.5';
        await TabStorage.restoreGroup(group.id, settings.defaultRestoreMode || 'new-window');
        window.close();
      });

      // Tab item click in preview: switch if open, else navigate/open!
      if (isExpanded) {
        card.querySelectorAll('.tab-item-link').forEach(link => {
          link.addEventListener('click', async (e) => {
            e.stopPropagation();
            const tIdx = parseInt(link.getAttribute('data-tab-idx'), 10);
            const tabObj = group.tabs[tIdx];
            if (tabObj) {
              await TabStorage.openOrSwitchToTab(tabObj);
              window.close();
            }
          });
        });
      }

      groupsContainer.appendChild(card);
    });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Save current window
  btnSaveCurrentWindow.addEventListener('click', async () => {
    btnSaveCurrentWindow.disabled = true;
    const name = quickGroupName.value.trim() || null;
    const closeTabs = chkCloseTabs.checked;

    try {
      await TabStorage.saveCurrentWindowAsGroup(name, null, closeTabs);
      quickGroupName.value = '';
      await loadAndRender();
    } catch (err) {
      console.error(err);
    } finally {
      btnSaveCurrentWindow.disabled = false;
    }
  });

  quickGroupName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      btnSaveCurrentWindow.click();
    }
  });

  // Search
  searchInput.addEventListener('input', () => {
    renderGroups(filterGroups(allGroups, searchInput.value.trim()));
  });

  // Open side panel
  const openSidebar = async () => {
    if (typeof chrome !== 'undefined' && chrome.sidePanel?.open) {
      const win = await chrome.windows.getCurrent();
      await chrome.sidePanel.open({ windowId: win.id });
      window.close();
    } else {
      alert('To open the side panel, click the Side Panel icon in Chrome or press Alt+Shift+B.');
    }
  };
  btnOpenSidebar.addEventListener('click', openSidebar);
  btnBottomSidebar.addEventListener('click', openSidebar);

  // Open options
  btnOpenOptions.addEventListener('click', () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
      chrome.runtime.openOptionsPage();
      window.close();
    }
  });

  await loadAndRender();
});
