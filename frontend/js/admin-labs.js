document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.USJLayout.initProtectedPage('admin', {
    activeKey: 'labs',
    pageTitle: 'Laboratory Management',
  });
  if (!user) return;

  const searchInput = document.getElementById('searchInput');
  const departmentFilter = document.getElementById('departmentFilter');
  const statusFilter = document.getElementById('statusFilter');
  const filterForm = document.getElementById('filterForm');
  const resetBtn = document.getElementById('resetFiltersBtn');
  const tableBody = document.getElementById('labsTableBody');
  const resultCount = document.getElementById('resultCount');

  const deactivateModalEl = document.getElementById('deactivateModal');
  const deactivateModal = new window.bootstrap.Modal(deactivateModalEl);
  const confirmDeactivateBtn = document.getElementById('confirmDeactivateBtn');
  const deactivateLabName = document.getElementById('deactivateLabName');

  let currentPage = 1;
  let pendingDeactivateId = null;

  async function loadDepartments() {
    try {
      const data = await window.USJApi.get('/api/labs/departments');
      departmentFilter.innerHTML = '<option value="">All Departments</option>';
      (data.departments || []).forEach((dept) => {
        const option = document.createElement('option');
        option.value = dept;
        option.textContent = dept;
        departmentFilter.appendChild(option);
      });
    } catch {
      // Non-fatal
    }
  }

  async function loadLabs(page = 1) {
    currentPage = page;
    window.USJAuth.clearAlert('pageAlert');
    tableBody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted small">Loading laboratories...</td></tr>';

    const params = new URLSearchParams({
      page: String(currentPage),
      limit: '10',
    });
    if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
    if (departmentFilter.value) params.set('department', departmentFilter.value);
    if (statusFilter.value) params.set('status', statusFilter.value);

    try {
      const data = await window.USJApi.get(`/api/labs?${params.toString()}`);
      const labs = data.labs || [];
      const total = data.pagination ? data.pagination.total : labs.length;
      if (resultCount) resultCount.textContent = `${total} total laborator${total === 1 ? 'y' : 'ies'}`;

      if (labs.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="6">${window.USJUI.renderEmptyState('bi-building', 'No laboratories found', 'Add a new laboratory or clear your filters.')}</td></tr>`;
        window.USJUI.renderPagination('paginationContainer', null, loadLabs);
        return;
      }

      tableBody.innerHTML = labs
        .map(
          (lab) => `
            <tr>
              <td class="text-muted small">#${window.USJUI.escapeHtml(lab.lab_id)}</td>
              <td>
                <div class="fw-semibold">${window.USJUI.escapeHtml(lab.lab_name)}</div>
                <div class="small text-muted">${window.USJUI.escapeHtml(lab.location)}</div>
              </td>
              <td class="small">${window.USJUI.escapeHtml(lab.department)}</td>
              <td>${window.USJUI.escapeHtml(lab.capacity)}</td>
              <td>${window.USJUI.renderStatusBadge(lab.status)}</td>
              <td class="text-end text-nowrap">
                <a href="/admin/lab-form.html?id=${lab.lab_id}" class="btn btn-sm btn-light border me-1" title="Edit laboratory">
                  <i class="bi bi-pencil"></i>
                </a>
                ${
                  lab.status !== 'inactive'
                    ? `<button type="button" class="btn btn-sm btn-outline-danger" data-deactivate-id="${lab.lab_id}" data-deactivate-name="${window.USJUI.escapeHtml(lab.lab_name)}" title="Deactivate laboratory">
                         <i class="bi bi-slash-circle"></i>
                       </button>`
                    : `<button type="button" class="btn btn-sm btn-outline-success" data-reactivate-id="${lab.lab_id}" title="Reactivate laboratory">
                         <i class="bi bi-arrow-repeat"></i>
                       </button>`
                }
              </td>
            </tr>
          `
        )
        .join('');

      tableBody.querySelectorAll('[data-deactivate-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          pendingDeactivateId = btn.dataset.deactivateId;
          deactivateLabName.textContent = btn.dataset.deactivateName;
          deactivateModal.show();
        });
      });

      tableBody.querySelectorAll('[data-reactivate-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const labId = btn.dataset.reactivateId;
          btn.disabled = true;
          try {
            await window.USJApi.patch(`/api/labs/${encodeURIComponent(labId)}/status`, { status: 'available' });
            window.USJAuth.showAlert('pageAlert', 'Laboratory reactivated and set to available.', 'success');
            await loadLabs(currentPage);
          } catch (err) {
            window.USJAuth.showAlert('pageAlert', err.message || 'Failed to reactivate laboratory.', 'danger');
            btn.disabled = false;
          }
        });
      });

      window.USJUI.renderPagination('paginationContainer', data.pagination, loadLabs);
    } catch (err) {
      tableBody.innerHTML = '';
      window.USJAuth.showAlert('pageAlert', err.message || 'Failed to load laboratories.', 'danger');
    }
  }

  confirmDeactivateBtn.addEventListener('click', async () => {
    if (!pendingDeactivateId) return;
    window.USJAuth.setButtonLoading(confirmDeactivateBtn, true, 'Deactivating...');
    try {
      await window.USJApi.delete(`/api/labs/${encodeURIComponent(pendingDeactivateId)}`);
      deactivateModal.hide();
      window.USJAuth.showAlert('pageAlert', 'Laboratory deactivated successfully.', 'success');
      await loadLabs(currentPage);
    } catch (err) {
      deactivateModal.hide();
      window.USJAuth.showAlert('pageAlert', err.message || 'Failed to deactivate laboratory.', 'danger');
    } finally {
      pendingDeactivateId = null;
      window.USJAuth.setButtonLoading(confirmDeactivateBtn, false);
    }
  });

  filterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadLabs(1);
  });
  departmentFilter.addEventListener('change', () => loadLabs(1));
  statusFilter.addEventListener('change', () => loadLabs(1));
  resetBtn.addEventListener('click', () => {
    searchInput.value = '';
    departmentFilter.value = '';
    statusFilter.value = '';
    loadLabs(1);
  });

  await loadDepartments();
  await loadLabs(1);
});
