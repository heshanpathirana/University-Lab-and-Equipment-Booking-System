document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.USJLayout.initProtectedPage('admin', {
    activeKey: 'equipment',
    pageTitle: 'Equipment Management',
  });
  if (!user) return;

  const searchInput = document.getElementById('searchInput');
  const categoryFilter = document.getElementById('categoryFilter');
  const statusFilter = document.getElementById('statusFilter');
  const filterForm = document.getElementById('filterForm');
  const resetBtn = document.getElementById('resetFiltersBtn');
  const tableBody = document.getElementById('equipmentTableBody');
  const resultCount = document.getElementById('resultCount');

  const deactivateModalEl = document.getElementById('deactivateModal');
  const deactivateModal = new window.bootstrap.Modal(deactivateModalEl);
  const confirmDeactivateBtn = document.getElementById('confirmDeactivateBtn');
  const deactivateEqName = document.getElementById('deactivateEqName');

  const quantityModalEl = document.getElementById('quantityModal');
  const quantityModal = new window.bootstrap.Modal(quantityModalEl);
  const quantityForm = document.getElementById('quantityForm');
  const quantityEqName = document.getElementById('quantityEqName');
  const newTotalQuantityInput = document.getElementById('newTotalQuantity');
  const saveQuantityBtn = document.getElementById('saveQuantityBtn');

  let currentPage = 1;
  let pendingDeactivateId = null;
  let pendingQuantityId = null;

  async function loadCategories() {
    try {
      const data = await window.USJApi.get('/api/equipment/categories');
      categoryFilter.innerHTML = '<option value="">All Categories</option>';
      (data.categories || []).forEach((cat) => {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        categoryFilter.appendChild(option);
      });
    } catch {
      // Non-fatal
    }
  }

  async function loadEquipment(page = 1) {
    currentPage = page;
    window.USJAuth.clearAlert('pageAlert');
    tableBody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-muted small">Loading equipment...</td></tr>';

    const params = new URLSearchParams({
      page: String(currentPage),
      limit: '10',
    });
    if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
    if (categoryFilter.value) params.set('category', categoryFilter.value);
    if (statusFilter.value) params.set('status', statusFilter.value);

    try {
      const data = await window.USJApi.get(`/api/equipment?${params.toString()}`);
      const items = data.equipment || [];
      const total = data.pagination ? data.pagination.total : items.length;
      if (resultCount) resultCount.textContent = `${total} equipment item${total === 1 ? '' : 's'}`;

      if (items.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="7">${window.USJUI.renderEmptyState('bi-cpu', 'No equipment found', 'Add a new equipment item or clear your filters.')}</td></tr>`;
        window.USJUI.renderPagination('paginationContainer', null, loadEquipment);
        return;
      }

      tableBody.innerHTML = items
        .map(
          (eq) => `
            <tr>
              <td class="text-muted small">#${window.USJUI.escapeHtml(eq.equipment_id)}</td>
              <td>
                <div class="fw-semibold">${window.USJUI.escapeHtml(eq.equipment_name)}</div>
                <div class="small text-muted">${window.USJUI.escapeHtml(eq.location)}</div>
              </td>
              <td class="small">${window.USJUI.escapeHtml(eq.category)}</td>
              <td class="text-nowrap">
                <strong>${window.USJUI.escapeHtml(eq.available_quantity)}</strong>
                <span class="text-muted small">/ ${window.USJUI.escapeHtml(eq.total_quantity)}</span>
              </td>
              <td>${window.USJUI.renderStatusBadge(eq.condition)}</td>
              <td>${window.USJUI.renderStatusBadge(eq.status)}</td>
              <td class="text-end text-nowrap">
                <button type="button" class="btn btn-sm btn-light border me-1" data-qty-id="${eq.equipment_id}" data-qty-name="${window.USJUI.escapeHtml(eq.equipment_name)}" data-qty-val="${eq.total_quantity}" title="Update quantity">
                  <i class="bi bi-boxes"></i>
                </button>
                <a href="/admin/equipment-form.html?id=${eq.equipment_id}" class="btn btn-sm btn-light border me-1" title="Edit equipment">
                  <i class="bi bi-pencil"></i>
                </a>
                ${
                  eq.status !== 'inactive'
                    ? `<button type="button" class="btn btn-sm btn-outline-danger" data-deactivate-id="${eq.equipment_id}" data-deactivate-name="${window.USJUI.escapeHtml(eq.equipment_name)}" title="Deactivate equipment">
                         <i class="bi bi-slash-circle"></i>
                       </button>`
                    : `<button type="button" class="btn btn-sm btn-outline-success" data-reactivate-id="${eq.equipment_id}" title="Reactivate equipment">
                         <i class="bi bi-arrow-repeat"></i>
                       </button>`
                }
              </td>
            </tr>
          `
        )
        .join('');

      tableBody.querySelectorAll('[data-qty-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          pendingQuantityId = btn.dataset.qtyId;
          quantityEqName.textContent = btn.dataset.qtyName;
          newTotalQuantityInput.value = btn.dataset.qtyVal;
          window.USJAuth.clearAlert('quantityModalAlert');
          quantityModal.show();
        });
      });

      tableBody.querySelectorAll('[data-deactivate-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          pendingDeactivateId = btn.dataset.deactivateId;
          deactivateEqName.textContent = btn.dataset.deactivateName;
          deactivateModal.show();
        });
      });

      tableBody.querySelectorAll('[data-reactivate-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const eqId = btn.dataset.reactivateId;
          btn.disabled = true;
          try {
            await window.USJApi.patch(`/api/equipment/${encodeURIComponent(eqId)}/status`, { status: 'available' });
            window.USJAuth.showAlert('pageAlert', 'Equipment reactivated and set to available.', 'success');
            await loadEquipment(currentPage);
          } catch (err) {
            window.USJAuth.showAlert('pageAlert', err.message || 'Failed to reactivate equipment.', 'danger');
            btn.disabled = false;
          }
        });
      });

      window.USJUI.renderPagination('paginationContainer', data.pagination, loadEquipment);
    } catch (err) {
      tableBody.innerHTML = '';
      window.USJAuth.showAlert('pageAlert', err.message || 'Failed to load equipment.', 'danger');
    }
  }

  quantityForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!pendingQuantityId) return;
    window.USJAuth.clearAlert('quantityModalAlert');
    const total_quantity = Number(newTotalQuantityInput.value);
    if (Number.isNaN(total_quantity) || total_quantity < 0) {
      window.USJAuth.showAlert('quantityModalAlert', 'Please enter a valid non-negative quantity.', 'warning');
      return;
    }

    window.USJAuth.setButtonLoading(saveQuantityBtn, true, 'Updating...');
    try {
      await window.USJApi.patch(`/api/equipment/${encodeURIComponent(pendingQuantityId)}/quantity`, { total_quantity });
      quantityModal.hide();
      window.USJAuth.showAlert('pageAlert', 'Equipment quantity updated successfully.', 'success');
      await loadEquipment(currentPage);
    } catch (err) {
      window.USJAuth.showAlert('quantityModalAlert', err.message || 'Failed to update quantity.', 'danger');
    } finally {
      window.USJAuth.setButtonLoading(saveQuantityBtn, false);
    }
  });

  confirmDeactivateBtn.addEventListener('click', async () => {
    if (!pendingDeactivateId) return;
    window.USJAuth.setButtonLoading(confirmDeactivateBtn, true, 'Deactivating...');
    try {
      await window.USJApi.delete(`/api/equipment/${encodeURIComponent(pendingDeactivateId)}`);
      deactivateModal.hide();
      window.USJAuth.showAlert('pageAlert', 'Equipment deactivated successfully.', 'success');
      await loadEquipment(currentPage);
    } catch (err) {
      deactivateModal.hide();
      window.USJAuth.showAlert('pageAlert', err.message || 'Failed to deactivate equipment.', 'danger');
    } finally {
      pendingDeactivateId = null;
      window.USJAuth.setButtonLoading(confirmDeactivateBtn, false);
    }
  });

  filterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadEquipment(1);
  });
  categoryFilter.addEventListener('change', () => loadEquipment(1));
  statusFilter.addEventListener('change', () => loadEquipment(1));
  resetBtn.addEventListener('click', () => {
    searchInput.value = '';
    categoryFilter.value = '';
    statusFilter.value = '';
    loadEquipment(1);
  });

  await loadCategories();
  await loadEquipment(1);
});
