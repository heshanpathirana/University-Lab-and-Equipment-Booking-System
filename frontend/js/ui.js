/**
 * Shared UI helpers: safe escaping, status badges, pagination, formatting.
 */
window.USJUI = (function () {
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatLabel(value) {
    if (!value) return '—';
    return String(value)
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function renderStatusBadge(status) {
    const safeStatus = escapeHtml((status || 'unknown').toLowerCase());
    return `<span class="status-badge status-${safeStatus}">${escapeHtml(formatLabel(status))}</span>`;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
    if (Number.isNaN(d.getTime())) return escapeHtml(dateStr);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function formatTime(timeStr) {
    if (!timeStr) return '—';
    const [h, m] = String(timeStr).split(':');
    const hour = Number(h);
    if (Number.isNaN(hour)) return escapeHtml(timeStr);
    const suffix = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 === 0 ? 12 : hour % 12;
    return `${displayHour}:${m || '00'} ${suffix}`;
  }

  function getInitials(fullName) {
    if (!fullName) return 'U';
    const parts = String(fullName).trim().split(/\s+/);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  }

  function getQueryParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  function renderPagination(containerId, pagination, onPageChange) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!pagination || pagination.totalPages <= 1) {
      container.innerHTML = '';
      return;
    }

    const { page, totalPages } = pagination;
    const ul = document.createElement('ul');
    ul.className = 'pagination pagination-sm justify-content-center mb-0 mt-3';

    const createItem = (label, targetPage, disabled, active) => {
      const li = document.createElement('li');
      li.className = `page-item${disabled ? ' disabled' : ''}${active ? ' active' : ''}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'page-link';
      btn.textContent = label;
      if (!disabled && !active) {
        btn.addEventListener('click', () => onPageChange(targetPage));
      }
      li.appendChild(btn);
      return li;
    };

    ul.appendChild(createItem('Previous', page - 1, page <= 1, false));

    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, page + 2);
    for (let p = start; p <= end; p += 1) {
      ul.appendChild(createItem(String(p), p, false, p === page));
    }

    ul.appendChild(createItem('Next', page + 1, page >= totalPages, false));

    container.innerHTML = '';
    container.appendChild(ul);
  }

  function renderEmptyState(iconClass, title, subtitle = '') {
    return `
      <div class="empty-state">
        <i class="bi ${escapeHtml(iconClass)}"></i>
        <div class="fw-semibold text-dark">${escapeHtml(title)}</div>
        ${subtitle ? `<div class="small mt-1">${escapeHtml(subtitle)}</div>` : ''}
      </div>
    `;
  }

  return {
    escapeHtml,
    formatLabel,
    renderStatusBadge,
    formatDate,
    formatTime,
    getInitials,
    getQueryParam,
    renderPagination,
    renderEmptyState,
  };
})();
