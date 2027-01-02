document.addEventListener('DOMContentLoaded', async () => {
  const role = document.body.dataset.requiredRole;
  const user = await window.USJLayout.initProtectedPage(role, {
    activeKey: 'dashboard',
    pageTitle: 'Dashboard',
  });
  if (!user) return;

  const greetingEl = document.getElementById('welcomeName');
  if (greetingEl) greetingEl.textContent = user.full_name;
  const deptEl = document.getElementById('welcomeDept');
  if (deptEl) deptEl.textContent = user.department;

  const setStat = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  try {
    const data = await window.USJApi.get('/api/dashboard/stats');
    const s = data.stats || {};
    setStat('statTotal', s.total_requests ?? 0);
    setStat('statPending', s.pending_requests ?? 0);
    setStat('statApproved', s.approved_requests ?? 0);
    setStat('statRejected', s.rejected_requests ?? 0);

    // Recent booking requests
    const recentBody = document.getElementById('recentBookingsBody');
    if (recentBody) {
      if (!data.recent_bookings || data.recent_bookings.length === 0) {
        recentBody.innerHTML = `<tr><td colspan="4">${window.USJUI.renderEmptyState('bi-calendar-x', 'No booking requests yet', 'Use Book a Laboratory or Borrow Equipment to submit a request.')}</td></tr>`;
      } else {
        recentBody.innerHTML = data.recent_bookings
          .map((b) => {
            const typeLabel = b.booking_type === 'lab' ? 'Laboratory' : 'Equipment';
            const when = b.booking_type === 'lab'
              ? `${window.USJUI.formatDate(b.start_date)} (${window.USJUI.formatTime(b.start_time)}–${window.USJUI.formatTime(b.end_time)})`
              : `${window.USJUI.formatDate(b.start_date)} (Qty: ${window.USJUI.escapeHtml(b.quantity)})`;
            return `
              <tr>
                <td>
                  <div class="fw-semibold">${window.USJUI.escapeHtml(b.resource_name)}</div>
                  <div class="small text-muted">${typeLabel}</div>
                </td>
                <td class="text-nowrap small">${when}</td>
                <td>${window.USJUI.renderStatusBadge(b.status)}</td>
                <td class="text-muted small text-nowrap">${window.USJUI.formatDate(b.created_at)}</td>
              </tr>
            `;
          })
          .join('');
      }
    }

    // Upcoming approved bookings
    const upcomingContainer = document.getElementById('upcomingBookingsList');
    if (upcomingContainer) {
      if (!data.upcoming_bookings || data.upcoming_bookings.length === 0) {
        upcomingContainer.innerHTML = window.USJUI.renderEmptyState(
          'bi-calendar-check',
          'No upcoming approved bookings',
          'Approved reservations will appear here.'
        );
      } else {
        upcomingContainer.innerHTML = data.upcoming_bookings
          .map((b) => {
            const icon = b.booking_type === 'lab' ? 'bi-building' : 'bi-cpu';
            const meta = b.booking_type === 'lab'
              ? `${window.USJUI.formatDate(b.start_date)} · ${window.USJUI.formatTime(b.start_time)}`
              : `From ${window.USJUI.formatDate(b.start_date)} · Qty ${window.USJUI.escapeHtml(b.quantity)}`;
            return `
              <div class="d-flex align-items-center justify-content-between gap-2 py-2 border-bottom">
                <div class="d-flex align-items-center gap-2 min-w-0 flex-grow-1 overflow-hidden">
                  <span class="stat-icon stat-icon-teal" style="width: 36px; height: 36px; font-size: 1rem;">
                    <i class="bi ${icon}"></i>
                  </span>
                  <div class="min-w-0 flex-grow-1 overflow-hidden">
                    <div class="fw-semibold small text-truncate">${window.USJUI.escapeHtml(b.resource_name)}</div>
                    <div class="text-muted text-truncate" style="font-size: 0.78rem;">${meta}</div>
                  </div>
                </div>
                ${window.USJUI.renderStatusBadge(b.status)}
              </div>
            `;
          })
          .join('');
      }
    }

    // Recently added labs
    const labsContainer = document.getElementById('recentLabsList');
    if (labsContainer) {
      if (!data.recent_labs || data.recent_labs.length === 0) {
        labsContainer.innerHTML = window.USJUI.renderEmptyState('bi-building', 'No laboratories added yet');
      } else {
        labsContainer.innerHTML = data.recent_labs
          .map(
            (lab) => `
              <a href="/${role}/lab-details.html?id=${lab.lab_id}" class="d-flex align-items-center justify-content-between gap-2 py-2 border-bottom text-decoration-none text-dark">
                <div class="min-w-0 flex-grow-1 overflow-hidden">
                  <div class="fw-semibold small text-truncate">${window.USJUI.escapeHtml(lab.lab_name)}</div>
                  <div class="text-muted text-truncate" style="font-size: 0.78rem;">
                    ${window.USJUI.escapeHtml(lab.department)} &middot; Capacity ${window.USJUI.escapeHtml(lab.capacity)}
                  </div>
                </div>
                ${window.USJUI.renderStatusBadge(lab.status)}
              </a>
            `
          )
          .join('');
      }
    }

    // Available equipment summary
    const eqContainer = document.getElementById('availableEquipmentList');
    if (eqContainer) {
      if (!data.available_equipment || data.available_equipment.length === 0) {
        eqContainer.innerHTML = window.USJUI.renderEmptyState('bi-cpu', 'No available equipment found');
      } else {
        eqContainer.innerHTML = data.available_equipment
          .map(
            (eq) => `
              <a href="/${role}/equipment-details.html?id=${eq.equipment_id}" class="d-flex align-items-center justify-content-between gap-2 py-2 border-bottom text-decoration-none text-dark">
                <div class="min-w-0 flex-grow-1 overflow-hidden">
                  <div class="fw-semibold small text-truncate">${window.USJUI.escapeHtml(eq.equipment_name)}</div>
                  <div class="text-muted text-truncate" style="font-size: 0.78rem;">
                    ${window.USJUI.escapeHtml(eq.category)} &middot; ${window.USJUI.escapeHtml(eq.available_quantity)}/${window.USJUI.escapeHtml(eq.total_quantity)} available
                  </div>
                </div>
                ${window.USJUI.renderStatusBadge(eq.condition)}
              </a>
            `
          )
          .join('');
      }
    }
  } catch (err) {
    window.USJAuth.showAlert('dashboardAlert', err.message || 'Failed to load dashboard data.', 'danger');
  }
});
