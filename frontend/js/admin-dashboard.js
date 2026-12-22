document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.USJLayout.initProtectedPage('admin', {
    activeKey: 'dashboard',
    pageTitle: 'Admin Dashboard',
  });
  if (!user) return;

  const setStat = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  try {
    const data = await window.USJApi.get('/api/dashboard/stats');
    const s = data.stats || {};
    setStat('statUsers', s.total_users ?? 0);
    setStat('statLabs', s.total_labs ?? 0);
    setStat('statEquipment', s.total_equipment_items ?? 0);
    setStat('statPending', s.pending_requests ?? 0);
    setStat('statApproved', s.approved_bookings ?? 0);
    setStat('statRejected', s.rejected_bookings ?? 0);

    // Recent booking requests
    const recentBody = document.getElementById('recentBookingsBody');
    if (recentBody) {
      if (!data.recent_bookings || data.recent_bookings.length === 0) {
        recentBody.innerHTML = `<tr><td colspan="5">${window.USJUI.renderEmptyState('bi-inbox', 'No booking requests yet', 'Incoming student and lecturer requests will appear here.')}</td></tr>`;
      } else {
        recentBody.innerHTML = data.recent_bookings
          .map((b) => {
            const typeLabel = b.booking_type === 'lab' ? 'Lab' : 'Equipment';
            const when = b.booking_type === 'lab'
              ? `${window.USJUI.formatDate(b.start_date)} ${window.USJUI.formatTime(b.start_time)}`
              : `${window.USJUI.formatDate(b.start_date)} (Qty ${window.USJUI.escapeHtml(b.quantity)})`;
            return `
              <tr>
                <td>
                  <div class="fw-semibold">${window.USJUI.escapeHtml(b.requester_name)}</div>
                  <div class="small text-muted text-capitalize">${window.USJUI.escapeHtml(b.requester_role)}</div>
                </td>
                <td>
                  <div class="fw-medium">${window.USJUI.escapeHtml(b.resource_name)}</div>
                  <div class="small text-muted">${typeLabel}</div>
                </td>
                <td class="small text-nowrap">${when}</td>
                <td>${window.USJUI.renderStatusBadge(b.status)}</td>
                <td class="small text-muted text-nowrap">${window.USJUI.formatDate(b.created_at)}</td>
              </tr>
            `;
          })
          .join('');
      }
    }

    // Laboratory usage summary
    const labSummaryBody = document.getElementById('labSummaryBody');
    if (labSummaryBody) {
      if (!data.lab_summary || data.lab_summary.length === 0) {
        labSummaryBody.innerHTML = `<tr><td colspan="4">${window.USJUI.renderEmptyState('bi-building', 'No laboratories added yet')}</td></tr>`;
      } else {
        labSummaryBody.innerHTML = data.lab_summary
          .map(
            (lab) => `
              <tr>
                <td>
                  <div class="fw-semibold">${window.USJUI.escapeHtml(lab.lab_name)}</div>
                  <div class="small text-muted">${window.USJUI.escapeHtml(lab.department)}</div>
                </td>
                <td class="small">${window.USJUI.escapeHtml(lab.capacity)}</td>
                <td class="fw-semibold">${window.USJUI.escapeHtml(lab.total_bookings)}</td>
                <td>${window.USJUI.renderStatusBadge(lab.status)}</td>
              </tr>
            `
          )
          .join('');
      }
    }

    // Equipment availability summary
    const eqSummaryBody = document.getElementById('equipmentSummaryBody');
    if (eqSummaryBody) {
      if (!data.equipment_summary || data.equipment_summary.length === 0) {
        eqSummaryBody.innerHTML = `<tr><td colspan="4">${window.USJUI.renderEmptyState('bi-cpu', 'No equipment items added yet')}</td></tr>`;
      } else {
        eqSummaryBody.innerHTML = data.equipment_summary
          .map(
            (eq) => `
              <tr>
                <td>
                  <div class="fw-semibold">${window.USJUI.escapeHtml(eq.equipment_name)}</div>
                  <div class="small text-muted">${window.USJUI.escapeHtml(eq.category)}</div>
                </td>
                <td class="fw-semibold">${window.USJUI.escapeHtml(eq.available_quantity)}</td>
                <td class="small text-muted">${window.USJUI.escapeHtml(eq.total_quantity)}</td>
                <td>${window.USJUI.renderStatusBadge(eq.status)}</td>
              </tr>
            `
          )
          .join('');
      }
    }
  } catch (err) {
    window.USJAuth.showAlert('dashboardAlert', err.message || 'Failed to load dashboard statistics.', 'danger');
  }
});
