document.addEventListener('DOMContentLoaded', async () => {
  const role = document.body.dataset.requiredRole;
  const user = await window.USJLayout.initProtectedPage(role, {
    activeKey: 'my-bookings',
    pageTitle: 'My Bookings',
  });
  if (!user) return;

  const labStatusFilter = document.getElementById('labStatusFilter');
  const labBody = document.getElementById('myLabBookingsBody');
  const eqStatusFilter = document.getElementById('eqStatusFilter');
  const eqBody = document.getElementById('myEquipmentBookingsBody');

  async function loadLabBookings(page = 1) {
    labBody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted small">Loading...</td></tr>';
    const params = new URLSearchParams({ page: String(page), limit: '15' });
    if (labStatusFilter.value) params.set('status', labStatusFilter.value);

    try {
      const data = await window.USJApi.get(`/api/lab-bookings/my?${params.toString()}`);
      const rows = data.bookings || [];
      if (rows.length === 0) {
        labBody.innerHTML = `<tr><td colspan="5">${window.USJUI.renderEmptyState('bi-calendar-x', 'No laboratory bookings found')}</td></tr>`;
        window.USJUI.renderPagination('labPagination', null, loadLabBookings);
        return;
      }

      labBody.innerHTML = rows
        .map((b) => `
          <tr>
            <td>
              <div class="fw-semibold">${window.USJUI.escapeHtml(b.lab_name)}</div>
              <div class="small text-muted">${window.USJUI.escapeHtml(b.purpose)}</div>
              ${b.rejection_reason ? `<div class="small text-danger mt-1"><strong>Reason:</strong> ${window.USJUI.escapeHtml(b.rejection_reason)}</div>` : ''}
            </td>
            <td class="small text-nowrap">${window.USJUI.formatDate(b.booking_date)}</td>
            <td class="small text-nowrap">${window.USJUI.formatTime(b.start_time)} – ${window.USJUI.formatTime(b.end_time)}</td>
            <td>${window.USJUI.renderStatusBadge(b.status)}</td>
            <td class="text-end">
              ${
                b.status === 'pending' || b.status === 'approved'
                  ? `<button type="button" class="btn btn-sm btn-outline-danger" data-cancel-lab="${b.booking_id}">Cancel</button>`
                  : '<span class="small text-muted">—</span>'
              }
            </td>
          </tr>
        `)
        .join('');

      labBody.querySelectorAll('[data-cancel-lab]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            await window.USJApi.patch(`/api/lab-bookings/${encodeURIComponent(btn.dataset.cancelLab)}/cancel`);
            window.USJAuth.showAlert('pageAlert', 'Laboratory booking cancelled.', 'success');
            await loadLabBookings(page);
          } catch (err) {
            window.USJAuth.showAlert('pageAlert', err.message || 'Failed to cancel booking.', 'danger');
            btn.disabled = false;
          }
        });
      });

      window.USJUI.renderPagination('labPagination', data.pagination, loadLabBookings);
    } catch (err) {
      labBody.innerHTML = '';
      window.USJAuth.showAlert('pageAlert', err.message || 'Failed to load lab bookings.', 'danger');
    }
  }

  async function loadEquipmentBookings(page = 1) {
    eqBody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted small">Loading...</td></tr>';
    const params = new URLSearchParams({ page: String(page), limit: '15' });
    if (eqStatusFilter.value) params.set('status', eqStatusFilter.value);

    try {
      const data = await window.USJApi.get(`/api/equipment-bookings/my?${params.toString()}`);
      const rows = data.bookings || [];
      if (rows.length === 0) {
        eqBody.innerHTML = `<tr><td colspan="6">${window.USJUI.renderEmptyState('bi-cpu', 'No equipment bookings found')}</td></tr>`;
        window.USJUI.renderPagination('eqPagination', null, loadEquipmentBookings);
        return;
      }

      eqBody.innerHTML = rows
        .map((b) => `
          <tr>
            <td>
              <div class="fw-semibold">${window.USJUI.escapeHtml(b.equipment_name)}</div>
              <div class="small text-muted">${window.USJUI.escapeHtml(b.purpose)}</div>
              ${b.rejection_reason ? `<div class="small text-danger mt-1"><strong>Reason:</strong> ${window.USJUI.escapeHtml(b.rejection_reason)}</div>` : ''}
            </td>
            <td class="fw-semibold">${window.USJUI.escapeHtml(b.quantity)}</td>
            <td class="small text-nowrap">${window.USJUI.formatDate(b.borrow_date)} – ${window.USJUI.formatDate(b.expected_return_date)}</td>
            <td class="small text-nowrap">${b.actual_return_date ? window.USJUI.formatDate(b.actual_return_date) : '—'}</td>
            <td>${window.USJUI.renderStatusBadge(b.status)}</td>
            <td class="text-end">
              ${
                b.status === 'pending'
                  ? `<button type="button" class="btn btn-sm btn-outline-danger" data-cancel-eq="${b.booking_id}">Cancel</button>`
                  : '<span class="small text-muted">—</span>'
              }
            </td>
          </tr>
        `)
        .join('');

      eqBody.querySelectorAll('[data-cancel-eq]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            await window.USJApi.patch(`/api/equipment-bookings/${encodeURIComponent(btn.dataset.cancelEq)}/cancel`);
            window.USJAuth.showAlert('pageAlert', 'Equipment booking cancelled.', 'success');
            await loadEquipmentBookings(page);
          } catch (err) {
            window.USJAuth.showAlert('pageAlert', err.message || 'Failed to cancel booking.', 'danger');
            btn.disabled = false;
          }
        });
      });

      window.USJUI.renderPagination('eqPagination', data.pagination, loadEquipmentBookings);
    } catch (err) {
      eqBody.innerHTML = '';
      window.USJAuth.showAlert('pageAlert', err.message || 'Failed to load equipment bookings.', 'danger');
    }
  }

  labStatusFilter.addEventListener('change', () => loadLabBookings(1));
  eqStatusFilter.addEventListener('change', () => loadEquipmentBookings(1));

  await Promise.all([loadLabBookings(1), loadEquipmentBookings(1)]);
});
