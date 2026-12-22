document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.USJLayout.initProtectedPage('admin', {
    activeKey: 'returns',
    pageTitle: 'Equipment Return Management',
  });
  if (!user) return;

  const statusFilter = document.getElementById('statusFilter');
  const overdueOnlyCheckbox = document.getElementById('overdueOnly');
  const tableBody = document.getElementById('returnsTableBody');
  const resultCount = document.getElementById('resultCount');

  const returnModal = new window.bootstrap.Modal(document.getElementById('returnModal'));
  const returnForm = document.getElementById('returnForm');
  const returnItemLabel = document.getElementById('returnItemLabel');
  const actualReturnDateInput = document.getElementById('actualReturnDate');
  const confirmReturnBtn = document.getElementById('confirmReturnBtn');

  let currentPage = 1;
  let pendingReturnId = null;
  const today = new Date().toISOString().split('T')[0];

  async function loadReturns(page = 1) {
    currentPage = page;
    window.USJAuth.clearAlert('pageAlert');
    tableBody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted small">Loading borrowings...</td></tr>';

    const params = new URLSearchParams({
      page: String(currentPage),
      limit: '15',
      status: statusFilter.value,
    });
    if (overdueOnlyCheckbox.checked) {
      params.set('status', 'approved');
      params.set('overdue', 'true');
    }

    try {
      const data = await window.USJApi.get(`/api/admin/equipment-bookings?${params.toString()}`);
      const rows = data.bookings || [];
      const total = data.pagination ? data.pagination.total : rows.length;
      resultCount.textContent = `${total} record${total === 1 ? '' : 's'}`;

      if (rows.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="6">${window.USJUI.renderEmptyState('bi-arrow-return-left', 'No matching equipment borrowings')}</td></tr>`;
        window.USJUI.renderPagination('paginationContainer', null, loadReturns);
        return;
      }

      tableBody.innerHTML = rows
        .map((b) => {
          const overdueBadge = Number(b.is_overdue) === 1
            ? ' <span class="status-badge status-rejected ms-1">Overdue</span>'
            : '';
          return `
            <tr>
              <td>
                <div class="fw-semibold">${window.USJUI.escapeHtml(b.equipment_name)}</div>
                <div class="small text-muted">Booking #${window.USJUI.escapeHtml(b.booking_id)} &middot; Qty: ${window.USJUI.escapeHtml(b.quantity)}</div>
              </td>
              <td>
                <div class="fw-medium">${window.USJUI.escapeHtml(b.requester_name)}</div>
                <div class="small text-muted text-capitalize">${window.USJUI.escapeHtml(b.requester_role)}</div>
              </td>
              <td class="small text-nowrap">${window.USJUI.formatDate(b.borrow_date)}</td>
              <td class="small text-nowrap">${window.USJUI.formatDate(b.expected_return_date)}${overdueBadge}</td>
              <td>${window.USJUI.renderStatusBadge(b.status)}${b.actual_return_date ? `<div class="small text-muted mt-1">Returned: ${window.USJUI.formatDate(b.actual_return_date)}</div>` : ''}</td>
              <td class="text-end text-nowrap">
                ${
                  b.status === 'approved'
                    ? `<button type="button" class="btn btn-sm btn-usj-primary" data-return-id="${b.booking_id}" data-return-label="${window.USJUI.escapeHtml(b.equipment_name)} (Qty: ${b.quantity})">
                         <i class="bi bi-check2-square me-1"></i>Record Return
                       </button>`
                    : '<span class="small text-muted">Completed</span>'
                }
              </td>
            </tr>
          `;
        })
        .join('');

      tableBody.querySelectorAll('[data-return-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          pendingReturnId = btn.dataset.returnId;
          returnItemLabel.textContent = btn.dataset.returnLabel;
          actualReturnDateInput.value = today;
          window.USJAuth.clearAlert('returnModalAlert');
          returnModal.show();
        });
      });

      window.USJUI.renderPagination('paginationContainer', data.pagination, loadReturns);
    } catch (err) {
      tableBody.innerHTML = '';
      window.USJAuth.showAlert('pageAlert', err.message || 'Failed to load borrowing records.', 'danger');
    }
  }

  returnForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!pendingReturnId) return;
    window.USJAuth.setButtonLoading(confirmReturnBtn, true, 'Saving...');
    try {
      const res = await window.USJApi.patch(`/api/admin/equipment-bookings/${encodeURIComponent(pendingReturnId)}/return`, {
        actual_return_date: actualReturnDateInput.value || today,
      });
      returnModal.hide();
      window.USJAuth.showAlert('pageAlert', res.message || 'Equipment return recorded.', 'success');
      await loadReturns(currentPage);
    } catch (err) {
      window.USJAuth.showAlert('returnModalAlert', err.message || 'Failed to record return.', 'danger');
    } finally {
      pendingReturnId = null;
      window.USJAuth.setButtonLoading(confirmReturnBtn, false);
    }
  });

  statusFilter.addEventListener('change', () => {
    if (statusFilter.value === 'returned') overdueOnlyCheckbox.checked = false;
    loadReturns(1);
  });
  overdueOnlyCheckbox.addEventListener('change', () => loadReturns(1));

  await loadReturns(1);
});
