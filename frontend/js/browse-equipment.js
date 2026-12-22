document.addEventListener('DOMContentLoaded', async () => {
  const role = document.body.dataset.requiredRole;
  const user = await window.USJLayout.initProtectedPage(role, {
    activeKey: 'equipment',
    pageTitle: 'Browse Equipment',
  });
  if (!user) return;

  const searchInput = document.getElementById('searchInput');
  const categoryFilter = document.getElementById('categoryFilter');
  const statusFilter = document.getElementById('statusFilter');
  const filterForm = document.getElementById('filterForm');
  const resetBtn = document.getElementById('resetFiltersBtn');
  const grid = document.getElementById('equipmentGrid');
  const resultCount = document.getElementById('resultCount');

  let currentPage = 1;

  async function loadCategories() {
    try {
      const data = await window.USJApi.get('/api/equipment/categories');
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
    grid.innerHTML = `
      <div class="col-12 text-center py-5 text-muted">
        <div class="spinner-border spinner-border-sm me-2" role="status"></div>Loading equipment...
      </div>
    `;

    const params = new URLSearchParams({
      page: String(currentPage),
      limit: '9',
    });
    if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
    if (categoryFilter.value) params.set('category', categoryFilter.value);
    if (statusFilter.value) params.set('status', statusFilter.value);

    try {
      const data = await window.USJApi.get(`/api/equipment?${params.toString()}`);
      const items = data.equipment || [];
      const total = data.pagination ? data.pagination.total : items.length;
      if (resultCount) resultCount.textContent = `${total} equipment item${total === 1 ? '' : 's'} found`;

      if (items.length === 0) {
        grid.innerHTML = `<div class="col-12 surface-card">${window.USJUI.renderEmptyState('bi-cpu', 'No equipment matched your filters', 'Try adjusting your search query or filters.')}</div>`;
        window.USJUI.renderPagination('paginationContainer', null, loadEquipment);
        return;
      }

      grid.innerHTML = items
        .map(
          (eq) => `
            <div class="col-md-6 col-xl-4">
              <div class="resource-card">
                <div class="resource-card-body">
                  <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <span class="badge bg-light text-dark border small fw-medium">${window.USJUI.escapeHtml(eq.category)}</span>
                    ${window.USJUI.renderStatusBadge(eq.status)}
                  </div>
                  <h2 class="h6 fw-bold mb-2" style="color: var(--usj-navy);">
                    ${window.USJUI.escapeHtml(eq.equipment_name)}
                  </h2>
                  <div class="resource-meta"><i class="bi bi-geo-alt"></i><span>${window.USJUI.escapeHtml(eq.location)}</span></div>
                  <div class="resource-meta">
                    <i class="bi bi-box-seam"></i>
                    <span>Available: <strong>${window.USJUI.escapeHtml(eq.available_quantity)}</strong> / ${window.USJUI.escapeHtml(eq.total_quantity)}</span>
                  </div>
                  <div class="resource-meta mb-3">
                    <i class="bi bi-wrench"></i>
                    <span>Condition: ${window.USJUI.renderStatusBadge(eq.condition)}</span>
                  </div>
                  <p class="small text-muted mb-3 flex-grow-1">
                    ${window.USJUI.escapeHtml((eq.description || 'No description provided.').slice(0, 100))}${eq.description && eq.description.length > 100 ? '...' : ''}
                  </p>
                  <a href="/${role}/equipment-details.html?id=${eq.equipment_id}" class="btn btn-sm btn-usj-outline w-100 mt-auto">
                    <i class="bi bi-eye me-1"></i>View Details
                  </a>
                </div>
              </div>
            </div>
          `
        )
        .join('');

      window.USJUI.renderPagination('paginationContainer', data.pagination, loadEquipment);
    } catch (err) {
      grid.innerHTML = '';
      window.USJAuth.showAlert('pageAlert', err.message || 'Failed to load equipment.', 'danger');
    }
  }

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
