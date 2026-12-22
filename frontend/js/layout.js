/**
 * Shared responsive dashboard shell builder.
 * Renders desktop sidebar, mobile offcanvas sidebar, topbar, and user profile dropdown.
 */
window.USJLayout = (function () {
  const NAV_ITEMS = {
    student: [
      { section: 'Main' },
      { key: 'dashboard', label: 'Dashboard', icon: 'bi-speedometer2', href: '/student/dashboard.html' },
      { section: 'Resources & Booking' },
      { key: 'labs', label: 'Browse Laboratories', icon: 'bi-building', href: '/student/labs.html' },
      { key: 'lab-booking', label: 'Book a Laboratory', icon: 'bi-calendar-plus', href: '/student/lab-booking.html' },
      { key: 'equipment', label: 'Browse Equipment', icon: 'bi-cpu', href: '/student/equipment.html' },
      { key: 'equipment-booking', label: 'Borrow Equipment', icon: 'bi-box-arrow-up-right', href: '/student/equipment-booking.html' },
      { key: 'my-bookings', label: 'My Bookings', icon: 'bi-journal-check', href: '/student/my-bookings.html' },
      { section: 'Account' },
      { key: 'profile', label: 'My Profile', icon: 'bi-person-circle', href: '/student/profile.html' },
    ],
    lecturer: [
      { section: 'Main' },
      { key: 'dashboard', label: 'Dashboard', icon: 'bi-speedometer2', href: '/lecturer/dashboard.html' },
      { section: 'Resources & Booking' },
      { key: 'labs', label: 'Browse Laboratories', icon: 'bi-building', href: '/lecturer/labs.html' },
      { key: 'lab-booking', label: 'Book a Laboratory', icon: 'bi-calendar-plus', href: '/lecturer/lab-booking.html' },
      { key: 'equipment', label: 'Browse Equipment', icon: 'bi-cpu', href: '/lecturer/equipment.html' },
      { key: 'equipment-booking', label: 'Borrow Equipment', icon: 'bi-box-arrow-up-right', href: '/lecturer/equipment-booking.html' },
      { key: 'my-bookings', label: 'My Bookings', icon: 'bi-journal-check', href: '/lecturer/my-bookings.html' },
      { section: 'Account' },
      { key: 'profile', label: 'My Profile', icon: 'bi-person-circle', href: '/lecturer/profile.html' },
    ],
    admin: [
      { section: 'Overview' },
      { key: 'dashboard', label: 'Admin Dashboard', icon: 'bi-speedometer2', href: '/admin/dashboard.html' },
      { key: 'reports', label: 'Reports', icon: 'bi-bar-chart-line', href: '/admin/reports.html' },
      { section: 'Approvals & Returns' },
      { key: 'lab-bookings', label: 'Lab Booking Requests', icon: 'bi-calendar-check', href: '/admin/lab-bookings.html' },
      { key: 'equipment-bookings', label: 'Equipment Requests', icon: 'bi-clipboard-check', href: '/admin/equipment-bookings.html' },
      { key: 'returns', label: 'Equipment Returns', icon: 'bi-arrow-return-left', href: '/admin/returns.html' },
      { section: 'Management' },
      { key: 'users', label: 'User Management', icon: 'bi-people', href: '/admin/users.html' },
      { key: 'labs', label: 'Laboratories', icon: 'bi-building', href: '/admin/labs.html' },
      { key: 'equipment', label: 'Equipment', icon: 'bi-cpu', href: '/admin/equipment.html' },
      { section: 'Account' },
      { key: 'profile', label: 'Admin Profile', icon: 'bi-person-gear', href: '/admin/profile.html' },
    ],
  };

  function getPortalLabel(role) {
    if (role === 'admin') return 'Administrator Portal';
    if (role === 'lecturer') return 'Lecturer Portal';
    return 'Student Portal';
  }

  function getProfilePath(role) {
    return `/${role}/profile.html`;
  }

  function buildNavMarkup(role, activeKey) {
    const items = NAV_ITEMS[role] || NAV_ITEMS.student;
    return items
      .map((item) => {
        if (item.section) {
          return `<div class="sidebar-section-label">${window.USJUI.escapeHtml(item.section)}</div>`;
        }
        const activeClass = item.key === activeKey ? ' active' : '';
        return `
          <a class="sidebar-link${activeClass}" href="${window.USJUI.escapeHtml(item.href)}">
            <i class="bi ${window.USJUI.escapeHtml(item.icon)}"></i>
            <span>${window.USJUI.escapeHtml(item.label)}</span>
          </a>
        `;
      })
      .join('');
  }

  function renderSidebarBrand(role) {
    const dashboardHref = window.USJAuth.getDashboardPath(role);
    return `
      <a class="sidebar-brand" href="${dashboardHref}">
        <span class="brand-mark"><i class="bi bi-building-gear"></i></span>
        <span class="min-w-0">
          <span class="d-block fw-semibold lh-sm text-truncate">USJ Lab Booking</span>
          <small class="text-white-50 d-block text-truncate" style="font-size: 0.72rem;">${getPortalLabel(role)}</small>
        </span>
      </a>
    `;
  }

  function renderShell(user, options = {}) {
    const { activeKey = 'dashboard', pageTitle = 'Dashboard' } = options;
    const role = user.role;
    const navHtml = buildNavMarkup(role, activeKey);
    const initials = window.USJUI.getInitials(user.full_name);
    const safeName = window.USJUI.escapeHtml(user.full_name);
    const safeEmail = window.USJUI.escapeHtml(user.email);
    const roleLabel = window.USJAuth.formatRoleLabel(role);

    const sidebarMount = document.getElementById('sidebarMount');
    if (sidebarMount) {
      sidebarMount.innerHTML = `
        <aside class="app-sidebar" aria-label="Sidebar navigation">
          ${renderSidebarBrand(role)}
          <nav class="sidebar-nav">${navHtml}</nav>
          <div class="sidebar-footer">
            <a class="sidebar-link text-white-50 mb-1" href="/about.html">
              <i class="bi bi-info-circle"></i>
              <span>About System</span>
            </a>
            <button type="button" class="sidebar-link w-100 border-0 bg-transparent text-start text-white-50" data-logout-btn>
              <i class="bi bi-box-arrow-right"></i>
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        <div class="offcanvas offcanvas-start offcanvas-sidebar" tabindex="-1" id="mobileSidebar" aria-labelledby="mobileSidebarLabel">
          <div class="offcanvas-header border-bottom border-white border-opacity-10">
            <div class="d-flex align-items-center gap-2" id="mobileSidebarLabel">
              <span class="brand-mark"><i class="bi bi-building-gear"></i></span>
              <div>
                <div class="fw-semibold lh-sm">USJ Lab Booking</div>
                <small class="text-white-50" style="font-size: 0.72rem;">${getPortalLabel(role)}</small>
              </div>
            </div>
            <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close navigation"></button>
          </div>
          <div class="offcanvas-body d-flex flex-column p-0">
            <nav class="sidebar-nav">${navHtml}</nav>
            <div class="sidebar-footer">
              <a class="sidebar-link text-white-50 mb-1" href="/about.html">
                <i class="bi bi-info-circle"></i>
                <span>About System</span>
              </a>
              <button type="button" class="sidebar-link w-100 border-0 bg-transparent text-start text-white-50" data-logout-btn>
                <i class="bi bi-box-arrow-right"></i>
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      `;
    }

    const topbarMount = document.getElementById('topbarMount');
    if (topbarMount) {
      topbarMount.innerHTML = `
        <header class="app-topbar">
          <div class="d-flex align-items-center gap-2 min-w-0">
            <button
              class="btn btn-light border d-lg-none"
              type="button"
              data-bs-toggle="offcanvas"
              data-bs-target="#mobileSidebar"
              aria-controls="mobileSidebar"
              aria-label="Open navigation menu"
            >
              <i class="bi bi-list fs-5"></i>
            </button>
            <div class="text-truncate">
              <span class="fw-semibold text-truncate" style="color: var(--usj-navy);">${window.USJUI.escapeHtml(pageTitle)}</span>
              <span class="d-none d-md-inline text-muted small ms-2">| University of Sri Jayewardenepura</span>
            </div>
          </div>

          <div class="dropdown">
            <button
              class="btn btn-light border-0 bg-transparent d-flex align-items-center gap-2 dropdown-toggle"
              type="button"
              data-bs-toggle="dropdown"
              aria-expanded="false"
            >
              <span class="user-avatar">${window.USJUI.escapeHtml(initials)}</span>
              <span class="d-none d-sm-block text-start lh-sm">
                <span class="d-block fw-semibold small text-dark">${safeName}</span>
                <span class="d-block text-muted" style="font-size: 0.72rem;">${roleLabel}</span>
              </span>
            </button>
            <ul class="dropdown-menu dropdown-menu-end shadow-sm border">
              <li class="px-3 py-2 border-bottom">
                <div class="fw-semibold small">${safeName}</div>
                <div class="text-muted small text-truncate" style="max-width: 200px;">${safeEmail}</div>
              </li>
              <li>
                <a class="dropdown-item small py-2" href="${getProfilePath(role)}">
                  <i class="bi bi-person me-2"></i>My Profile
                </a>
              </li>
              <li>
                <a class="dropdown-item small py-2" href="/about.html">
                  <i class="bi bi-info-circle me-2"></i>About System
                </a>
              </li>
              <li><hr class="dropdown-divider my-1" /></li>
              <li>
                <button type="button" class="dropdown-item small py-2 text-danger" data-logout-btn>
                  <i class="bi bi-box-arrow-right me-2"></i>Sign Out
                </button>
              </li>
            </ul>
          </div>
        </header>
      `;
    }

    // Bind all logout controls
    document.querySelectorAll('[data-logout-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        btn.disabled = true;
        window.USJAuth.logoutUser();
      });
    });
  }

  /**
   * Convenience initializer for protected portal pages.
   */
  async function initProtectedPage(expectedRole, options = {}) {
    const user = await window.USJAuth.requirePageAuth(expectedRole);
    if (!user) return null;
    renderShell(user, options);
    return user;
  }

  return {
    renderShell,
    initProtectedPage,
  };
})();
