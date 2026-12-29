'use strict';

window.HoraloApp = (() => {
  const { esc, toast, applyAppearance } = window.HoraloUtils;
  const api = window.HoraloApi;
  const modals = window.HoraloModals;

  const NAV_ITEMS = [
    { path: '/dashboard', label: 'Dashboard', icon: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>' },
    { path: '/time', label: 'Time Tracking', badgeKey: 'pendingApprovals', icon: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' },
    { path: '/attendance', label: 'Attendance', icon: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>' },
    { path: '/employees', label: 'Employees', icon: '<path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/>' },
    { path: '/projects', label: 'Projects', icon: '<path d="M3 7a2 2 0 012-2h5l2 2h7a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>' },
    { path: '/tasks', label: 'Tasks', icon: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>' },
    { path: '/office', label: 'Office', icon: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 22v-4h6v4M8 7h.01M16 7h.01M8 11h.01M16 11h.01"/>' },
    { path: '/leave', label: 'Leave & Holidays', badgeKey: 'pendingLeaves', icon: '<path d="M17.5 19H9a7 7 0 116.71-9h1.79a4.5 4.5 0 110 9z"/>' },
    { path: '/reports', label: 'Reports', icon: '<path d="M3 3v18h18"/><path d="M7 16v-5M12 16V8M17 16v-3"/>' },
    { path: '/settings/profile', label: 'Settings', icon: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09"/>' }
  ];

  let badges = { pendingApprovals: 10, pendingLeaves: 4 };

  function renderSidebar(currentPath) {
    const nav = document.getElementById('sidebarNav');
    nav.innerHTML = NAV_ITEMS.map((item) => {
      const isActive = currentPath === item.path || (item.path.startsWith('/settings') && currentPath.startsWith('/settings'));
      const bVal = item.badgeKey ? badges[item.badgeKey] : null;
      return `
        <button type="button" class="nav-item ${isActive ? 'active' : ''}" data-nav="${item.path}">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${item.icon}</svg>
          <span class="nav-label">${item.label}</span>
          ${bVal ? `<span class="nav-badge">${bVal}</span>` : ''}
        </button>
      `;
    }).join('');
    nav.querySelectorAll('[data-nav]').forEach((el) => {
      el.onclick = () => {
        closeMobileSidebar();
        navigate(el.dataset.nav);
      };
    });

    document.querySelectorAll('.tabbar-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.nav === currentPath);
    });
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('mobile-open');
    document.getElementById('sidebarBackdrop').hidden = true;
  }

  async function renderRoute(path) {
    const normalized = path === '/' ? '/dashboard' : path.replace(/\/+$/, '');
    renderSidebar(normalized);
    const root = document.getElementById('mainContent');
    root.innerHTML = '<div class="loading-state">Loading…</div>';

    try {
      if (normalized === '/dashboard') await window.HoraloViews.renderDashboard(root);
      else if (normalized === '/time') await window.HoraloViews.renderTime(root);
      else if (normalized === '/attendance') await window.HoraloViews.renderAttendance(root);
      else if (normalized === '/employees') await window.HoraloViews.renderEmployees(root);
      else if (normalized === '/projects') await window.HoraloViews.renderProjects(root);
      else if (normalized === '/tasks') await window.HoraloViewsExtra.renderTasks(root);
      else if (normalized === '/office') await window.HoraloViewsExtra.renderOffice(root);
      else if (normalized === '/leave') await window.HoraloViewsExtra.renderLeave(root);
      else if (normalized === '/reports') await window.HoraloViewsExtra.renderReports(root);
      else if (normalized.startsWith('/settings')) {
        const sub = normalized.split('/')[2] || 'profile';
        await window.HoraloViewsExtra.renderSettings(root, sub);
      } else {
        await window.HoraloViews.renderDashboard(root);
      }
    } catch (err) {
      root.innerHTML = `<div class="card empty-state"><strong>Could not load view.</strong><p>${esc(err.message)}</p></div>`;
    }
  }

  function navigate(path) {
    const target = path === '/' ? '/dashboard' : path;
    if (window.location.pathname !== target) {
      window.history.pushState({}, '', target);
    }
    renderRoute(target);
  }

  async function refreshNotifications() {
    try {
      const data = await api.get('/api/notifications');
      const dot = document.getElementById('notifDot');
      dot.hidden = data.unreadCount === 0;
      const pop = document.getElementById('notifPopover');
      pop.innerHTML = `
        <div class="card-head" style="margin-bottom:8px">
          <strong style="font-size:var(--fs-sm)">Notifications (${data.unreadCount})</strong>
          <button type="button" class="btn btn-sm btn-ghost" id="markAllReadBtn">Mark all read</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:260px;overflow-y:auto">
          ${data.items.map((n) => `
            <div style="padding:7px;border-radius:8px;background:${n.is_read ? 'transparent' : 'var(--well)'}">
              <div style="font-size:var(--fs-xs);font-weight:600">${esc(n.title)}</div>
              <div class="card-sub">${esc(n.body)}</div>
            </div>
          `).join('')}
        </div>
      `;
      const markBtn = pop.querySelector('#markAllReadBtn');
      if (markBtn) markBtn.onclick = async () => {
        await api.post('/api/notifications/mark-all-read', {});
        toast('All notifications marked read.', 'good');
        refreshNotifications();
      };
    } catch (_) {}
  }

  function openSearch() {
    const ov = document.getElementById('searchOverlay');
    const inp = document.getElementById('globalSearchInput');
    ov.hidden = false;
    inp.value = '';
    inp.focus();
    document.getElementById('globalSearchResults').innerHTML = '<div class="empty-state">Type to search employees, projects, or tasks…</div>';
  }
  function closeSearch() {
    document.getElementById('searchOverlay').hidden = true;
  }

  async function init() {
    try {
      const settings = await api.get('/api/settings');
      applyAppearance(settings);
      const dash = await api.get('/api/dashboard');
      badges = {
        pendingApprovals: dash.kpis.pendingApprovals,
        pendingLeaves: dash.kpis.pendingLeaves
      };
    } catch (_) {}

    await refreshNotifications();

    document.getElementById('sidebarCollapseBtn').onclick = () => {
      document.getElementById('appShell').classList.toggle('sidebar-mini');
    };
    document.getElementById('mobileMenuBtn').onclick = () => {
      document.getElementById('sidebar').classList.add('mobile-open');
      document.getElementById('sidebarBackdrop').hidden = false;
    };
    document.getElementById('sidebarBackdrop').onclick = closeMobileSidebar;

    document.getElementById('themeToggleBtn').onclick = async () => {
      const root = document.documentElement;
      const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { await api.put('/api/settings', { theme: next }); } catch (_) {}
    };

    const notifBtn = document.getElementById('notifBtn');
    const notifPop = document.getElementById('notifPopover');
    notifBtn.onclick = (e) => {
      e.stopPropagation();
      const willOpen = notifPop.hidden;
      notifPop.hidden = !willOpen;
      notifBtn.setAttribute('aria-expanded', String(willOpen));
      document.getElementById('addNewMenu').hidden = true;
    };

    const addBtn = document.getElementById('addNewBtn');
    const addMenu = document.getElementById('addNewMenu');
    addBtn.onclick = (e) => {
      e.stopPropagation();
      addMenu.hidden = !addMenu.hidden;
      notifPop.hidden = true;
    };
    addMenu.querySelectorAll('[data-action]').forEach((b) => {
      b.onclick = () => {
        addMenu.hidden = true;
        const a = b.dataset.action;
        if (a === 'new-time') modals.openTimeEntryModal(null, () => renderRoute(window.location.pathname));
        else if (a === 'new-employee') modals.openEmployeeModal(null, () => renderRoute(window.location.pathname));
        else if (a === 'new-project') modals.openProjectModal(null, () => renderRoute(window.location.pathname));
        else if (a === 'new-task') modals.openTaskModal('To do', null, () => renderRoute(window.location.pathname));
        else if (a === 'new-leave') modals.openLeaveModal(() => renderRoute(window.location.pathname));
      };
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.popover-wrap')) {
        notifPop.hidden = true;
        addMenu.hidden = true;
      }
    });

    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.onclick = (e) => {
        e.preventDefault();
        navigate(el.dataset.nav);
      };
    });

    document.getElementById('globalSearchTrigger').onclick = openSearch;
    document.getElementById('closeSearchBtn').onclick = closeSearch;
    document.getElementById('globalSearchInput').oninput = async (e) => {
      const q = e.target.value.trim();
      const box = document.getElementById('globalSearchResults');
      if (!q) { box.innerHTML = '<div class="empty-state">Type to search…</div>'; return; }
      const r = await api.get(`/api/search?q=${encodeURIComponent(q)}`);
      const rows = [
        ...r.employees.map((x) => `<button type="button" class="menu-item" data-snav="/employees">Employee · <strong>${esc(x.name)}</strong> (${esc(x.team)})</button>`),
        ...r.projects.map((x) => `<button type="button" class="menu-item" data-snav="/projects">Project · <strong>${esc(x.name)}</strong> (${esc(x.client)})</button>`),
        ...r.tasks.map((x) => `<button type="button" class="menu-item" data-snav="/tasks">Task · <strong>${esc(x.title)}</strong> (${esc(x.column_status)})</button>`)
      ];
      box.innerHTML = rows.length ? rows.join('') : '<div class="empty-state">No matches found.</div>';
      box.querySelectorAll('[data-snav]').forEach((b) => { b.onclick = () => { closeSearch(); navigate(b.dataset.snav); }; });
    };

    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
      } else if (e.key === 'Escape') {
        closeSearch();
        modals.close();
        notifPop.hidden = true;
        addMenu.hidden = true;
      }
    });

    document.getElementById('modalOverlay').onclick = (e) => {
      if (e.target.id === 'modalOverlay') modals.close();
    };

    window.addEventListener('popstate', () => renderRoute(window.location.pathname));

    renderRoute(window.location.pathname);
  }

  return { init, navigate };
})();

document.addEventListener('DOMContentLoaded', () => window.HoraloApp.init());
