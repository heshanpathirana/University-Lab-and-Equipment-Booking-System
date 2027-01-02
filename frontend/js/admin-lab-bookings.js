document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.USJLayout.initProtectedPage('admin', {
    activeKey: 'lab-bookings',
    pageTitle: 'Laboratory Booking Requests',
  });
  if (!user) return;

  const searchInput = document.getElementById('searchInput');
  const statusFilter = document.getElementById('statusFilter');
  const dateFilter = document.getElementById('dateFilter');
  const filterForm = document.getElementById('filterForm');
  const resetBtn = document.getElementById('resetFiltersBtn');
  const tableBody = document.getElementById('bookingsTableBody');
  const resultCount = document.getElementById('resultCount');

  const detailsModal = new window.bootstrap.Modal(document.getElementById('detailsModal'));
  const detailsBody = document.getElementById('detailsModalBody');
  const rejectModal = new window.bootstrap.Modal(document.getElementById('rejectModal'));
  const rejectForm = document.getElementById('rejectForm');
  const rejectReasonInput = document.getElementById('rejectionReason');
  const rejectSubmitBtn = document.getElementById('rejectSubmitBtn');

  let currentPage = 1;
  let pendingRejectId = null;

  async function loadBookings(page = 1) {
    currentPage = page;
    window.USJAuth.clearAlert('pageAlert');
    tableBody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-muted small">Loading requests...</td></tr>';

    const params = new URLSearchParams({ page: String(currentPage), limit: '15' });
    if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
    if (statusFilter.value) params.set('status', statusFilter.value);
    if (dateFilter.value) params.set('date', dateFilter.value);

    try {
      const data = await window.USJApi.get(`/api/admin/lab-bookings?${params.toString()}`);
      const rows = data.bookings || [];
      const total = data.pagination ? data.pagination.total : rows.length;
      resultCount.textContent = `${total} laboratory booking request${total === 1 ? '' : 's'}`;

      if (rows.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="7">${window.USJUI.renderEmptyState('bi-calendar-check', 'No booking requests found')}</td></tr>`;
        window.USJUI.renderPagination('paginationContainer', null, loadBookings);
        return;
      }

      tableBody.innerHTML = rows
        .map((b) => `
          <tr>
            <td class="small text-muted">#${window.USJUI.escapeHtml(b.booking_id)}</td>
            <td>
              <div class="fw-semibold">${window.USJUI.escapeHtml(b.requester_name)}</div>
              <div class="small text-muted text-capitalize">${window.USJUI.escapeHtml(b.requester_role)}</div>
            </td>
            <td>
              <div class="fw-medium">${window.USJUI.escapeHtml(b.lab_name)}</div>
              <div class="small text-muted">${window.USJUI.escapeHtml(b.purpose)}</div>
            </td>
            <td class="small text-nowrap">${window.USJUI.formatDate(b.booking_date)}</td>
            <td class="small text-nowrap">${window.USJUI.formatTime(b.start_time)} – ${window.USJUI.formatTime(b.end_time)}</td>
            <td>${window.USJUI.renderStatusBadge(b.status)}</td>
            <td class="text-end text-nowrap">
              <button type="button" class="btn btn-sm btn-light border me-1" data-view-id="${b.booking_id}" title="View details">
                <i class="bi bi-eye"></i>
              </button>
              ${
                b.status === 'pending'
                  ? `
                    <button type="button" class="btn btn-sm btn-success me-1" data-approve-id="${b.booking_id}" title="Approve">
                      <i class="bi bi-check-lg"></i>
                    </button>
                    <button type="button" class="btn btn-sm btn-danger" data-reject-id="${b.booking_id}" title="Reject">
                      <i class="bi bi-x-lg"></i>
                    </button>
                  `
                  : b.status === 'approved'
                    ? `
                      <button type="button" class="btn btn-sm btn-outline-danger" data-cancel-id="${b.booking_id}" title="Cancel approved booking">
                        Cancel
                      </button>
                    `
                    : ''
              }
            </td>
          </tr>
        `)
        .join('');

      tableBody.querySelectorAll('[data-view-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const b = rows.find((x) => String(x.booking_id) === btn.dataset.viewId);
          if (!b) return;
          detailsBody.innerHTML = `
            <div class="row g-2 small">
              <div class="col-6"><span class="text-muted d-block">Booking ID</span><strong>#${b.booking_id}</strong></div>
              <div class="col-6"><span class="text-muted d-block">Status</span>${window.USJUI.renderStatusBadge(b.status)}</div>
              <div class="col-6"><span class="text-muted d-block">Requester</span><strong>${window.USJUI.escapeHtml(b.requester_name)}</strong> (${window.USJUI.escapeHtml(b.requester_role)})</div>
              <div class="col-6"><span class="text-muted d-block">Email</span>${window.USJUI.escapeHtml(b.requester_email)}</div>
              <div class="col-12"><span class="text-muted d-block">Laboratory</span><strong>${window.USJUI.escapeHtml(b.lab_name)}</strong> — ${window.USJUI.escapeHtml(b.lab_location)}</div>
              <div class="col-6"><span class="text-muted d-block">Date</span>${window.USJUI.formatDate(b.booking_date)}</div>
              <div class="col-6"><span class="text-muted d-block">Time</span>${window.USJUI.formatTime(b.start_time)} – ${window.USJUI.formatTime(b.end_time)}</div>
              <div class="col-12"><span class="text-muted d-block">Purpose</span>${window.USJUI.escapeHtml(b.purpose)}</div>
              <div class="col-12"><span class="text-muted d-block">Additional Description</span>${window.USJUI.escapeHtml(b.additional_description || '—')}</div>
              ${b.rejection_reason ? `<div class="col-12"><div class="alert alert-danger py-2 mb-0"><strong>Rejection Reason:</strong> ${window.USJUI.escapeHtml(b.rejection_reason)}</div></div>` : ''}
              ${b.approver_name ? `<div class="col-12"><span class="text-muted">Reviewed by:</span> <strong>${window.USJUI.escapeHtml(b.approver_name)}</strong></div>` : ''}
            </div>
          `;
          detailsModal.show();
        });
      });

      tableBody.querySelectorAll('[data-approve-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            const res = await window.USJApi.patch(`/api/admin/lab-bookings/${encodeURIComponent(btn.dataset.approveId)}/approve`);
            window.USJAuth.showAlert('pageAlert', res.message || 'Booking approved.', 'success');
            await loadBookings(currentPage);
          } catch (err) {
            window.USJAuth.showAlert('pageAlert', err.message || 'Failed to approve booking.', 'danger');
            btn.disabled = false;
          }
        });
      });

      tableBody.querySelectorAll('[data-reject-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          pendingRejectId = btn.dataset.rejectId;
          rejectReasonInput.value = '';
          window.USJAuth.clearAlert('rejectModalAlert');
          rejectModal.show();
        });
      });

      tableBody.querySelectorAll('[data-cancel-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            const res = await window.USJApi.patch(`/api/lab-bookings/${encodeURIComponent(btn.dataset.cancelId)}/cancel`);
            window.USJAuth.showAlert('pageAlert', res.message || 'Approved booking cancelled.', 'success');
            await loadBookings(currentPage);
          } catch (err) {
            window.USJAuth.showAlert('pageAlert', err.message || 'Failed to cancel booking.', 'danger');
            btn.disabled = false;
          }
        });
      });

      window.USJUI.renderPagination('paginationContainer', data.pagination, loadBookings);
    } catch (err) {
      tableBody.innerHTML = '';
      window.USJAuth.showAlert('pageAlert', err.message || 'Failed to load lab bookings.', 'danger');
    }
  }

  rejectForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!pendingRejectId) return;
    const rejection_reason = rejectReasonInput.value.trim();
    if (rejection_reason.length < 3) {
      window.USJAuth.showAlert('rejectModalAlert', 'Please enter a rejection reason (at least 3 characters).', 'warning');
      return;
    }

    window.USJAuth.setButtonLoading(rejectSubmitBtn, true, 'Rejecting...');
    try {
      const res = await window.USJApi.patch(`/api/admin/lab-bookings/${encodeURIComponent(pendingRejectId)}/reject`, {
        rejection_reason,
      });
      rejectModal.hide();
      window.USJAuth.showAlert('pageAlert', res.message || 'Booking rejected.', 'success');
      await loadBookings(currentPage);
    } catch (err) {
      window.USJAuth.showAlert('rejectModalAlert', err.message || 'Failed to reject booking.', 'danger');
    } finally {
      pendingRejectId = null;
      window.USJAuth.setButtonLoading(rejectSubmitBtn, false);
    }
  });

  filterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadBookings(1);
  });
  statusFilter.addEventListener('change', () => loadBookings(1));
  dateFilter.addEventListener('change', () => loadBookings(1));
  resetBtn.addEventListener('click', () => {
    searchInput.value = '';
    statusFilter.value = '';
    dateFilter.value = '';
    loadBookings(1);
  });

  const initialStatus = new URLSearchParams(window.location.search).get('status');
  if (initialStatus && Array.from(statusFilter.options).some((opt) => opt.value === initialStatus)) {
    statusFilter.value = initialStatus;
  }

  await loadBookings(1);
});
