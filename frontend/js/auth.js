/**
 * Shared authentication, UI alert, and role-guard utilities.
 */
window.USJAuth = (function () {
  function getDashboardPath(role) {
    switch (role) {
      case 'admin':
        return '/admin/dashboard.html';
      case 'lecturer':
        return '/lecturer/dashboard.html';
      case 'student':
      default:
        return '/student/dashboard.html';
    }
  }

  function formatRoleLabel(role) {
    switch (role) {
      case 'admin':
        return 'Administrator';
      case 'lecturer':
        return 'Lecturer';
      case 'student':
      default:
        return 'Student';
    }
  }

  function showAlert(containerId, message, type = 'danger') {
    const container = document.getElementById(containerId);
    if (!container) return;

    const iconMap = {
      success: 'bi-check-circle-fill',
      danger: 'bi-exclamation-triangle-fill',
      warning: 'bi-exclamation-circle-fill',
      info: 'bi-info-circle-fill',
    };

    const wrapper = document.createElement('div');
    wrapper.className = `alert alert-${type} d-flex align-items-start gap-2 py-2 px-3 small`;
    wrapper.setAttribute('role', 'alert');

    const icon = document.createElement('i');
    icon.className = `bi ${iconMap[type] || iconMap.info} flex-shrink-0 mt-1`;

    const text = document.createElement('div');
    text.textContent = message;

    wrapper.appendChild(icon);
    wrapper.appendChild(text);

    container.innerHTML = '';
    container.appendChild(wrapper);
  }

  function clearAlert(containerId) {
    const container = document.getElementById(containerId);
    if (container) container.innerHTML = '';
  }

  function setButtonLoading(button, isLoading, loadingText = 'Please wait...') {
    if (!button) return;
    if (isLoading) {
      button.dataset.originalHtml = button.innerHTML;
      button.disabled = true;
      button.innerHTML = `<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>${loadingText}`;
    } else {
      button.disabled = false;
      if (button.dataset.originalHtml) {
        button.innerHTML = button.dataset.originalHtml;
      }
    }
  }

  function attachPasswordToggle(inputId, buttonId) {
    const input = document.getElementById(inputId);
    const btn = document.getElementById(buttonId);
    if (!input || !btn) return;

    btn.addEventListener('click', () => {
      const isPassword = input.type === 'password';
      input.type = isPassword ? 'text' : 'password';
      const icon = btn.querySelector('i');
      if (icon) {
        icon.className = isPassword ? 'bi bi-eye-slash' : 'bi bi-eye';
      }
      btn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
    });
  }

  async function getCurrentUser() {
    try {
      const data = await window.USJApi.get('/api/auth/me');
      return data.user || null;
    } catch {
      return null;
    }
  }

  async function redirectIfAuthenticated() {
    const user = await getCurrentUser();
    if (user) {
      window.location.replace(getDashboardPath(user.role));
    }
  }

  /**
   * Verify authenticated session and role on protected pages (secondary check;
   * backend middleware always enforces access control server-side).
   */
  async function requirePageAuth(expectedRole) {
    const user = await getCurrentUser();
    if (!user) {
      window.location.replace('/login.html');
      return null;
    }
    if (expectedRole && user.role !== expectedRole) {
      window.location.replace(getDashboardPath(user.role));
      return null;
    }
    return user;
  }

  async function logoutUser() {
    try {
      await window.USJApi.post('/api/auth/logout');
    } finally {
      window.location.replace('/login.html');
    }
  }

  return {
    getDashboardPath,
    formatRoleLabel,
    showAlert,
    clearAlert,
    setButtonLoading,
    attachPasswordToggle,
    getCurrentUser,
    redirectIfAuthenticated,
    requirePageAuth,
    logoutUser,
  };
})();
