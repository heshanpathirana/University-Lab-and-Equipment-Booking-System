document.addEventListener('DOMContentLoaded', async () => {
  const role = document.body.dataset.requiredRole;
  const user = await window.USJLayout.initProtectedPage(role, {
    activeKey: 'labs',
    pageTitle: 'Browse Laboratories',
  });
  if (!user) return;

  const searchInput = document.getElementById('searchInput');
  const departmentFilter = document.getElementById('departmentFilter');
  const statusFilter = document.getElementById('statusFilter');
  const filterForm = document.getElementById('filterForm');
  const resetBtn = document.getElementById('resetFiltersBtn');
  const grid = document.getElementById('labsGrid');
  const resultCount = document.getElementById('resultCount');

  let currentPage = 1;

  async function loadDepartments() {
    try {
      const data = await window.USJApi.get('/api/labs/departments');
      (data.departments || []).forEach((dept) => {
        const option = document.createElement('option');
        option.value = dept;
        option.textContent = dept;
        departmentFilter.appendChild(option);
      });
    } catch {
      // Non-fatal; department filter falls back to All
    }
  }

  function renderBanner(lab) {
    if (lab.image_url) {
      return `<img src="${window.USJUI.escapeHtml(lab.image_url)}" alt="${window.USJUI.escapeHtml(lab.lab_name)}" loading="lazy" />`;
    }
    return '<i class="bi bi-building"></i>';
  }

  async function loadLabs(page = 1) {
    currentPage = page;
    window.USJAuth.clearAlert('pageAlert');
    grid.innerHTML = `
      <div class="col-12 text-center py-5 text-muted">
        <div class="spinner-border spinner-border-sm me-2" role="status"></div>Loading laboratories...
      </div>
    `;

    const params = new URLSearchParams({
      page: String(currentPage),
      limit: '9',
    });
    if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
    if (departmentFilter.value) params.set('department', departmentFilter.value);
    if (statusFilter.value) params.set('status', statusFilter.value);

    try {
      const data = await window.USJApi.get(`/api/labs?${params.toString()}`);
      const labs = data.labs || [];
      const total = data.pagination ? data.pagination.total : labs.length;
      if (resultCount) resultCount.textContent = `${total} laborator${total === 1 ? 'y' : 'ies'} found`;

      if (labs.length === 0) {
        grid.innerHTML = `<div class="col-12 surface-card">${window.USJUI.renderEmptyState('bi-building-slash', 'No laboratories matched your filters', 'Try adjusting your search query or filters.')}</div>`;
        window.USJUI.renderPagination('paginationContainer', null, loadLabs);
        return;
      }

      grid.innerHTML = labs
        .map(
          (lab) => `
            <div class="col-md-6 col-xl-4">
              <div class="resource-card">
                <div class="resource-card-banner">${renderBanner(lab)}</div>
                <div class="resource-card-body">
                  <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <h2 class="h6 fw-bold mb-0" style="color: var(--usj-navy);">
                      ${window.USJUI.escapeHtml(lab.lab_name)}
                    </h2>
                    ${window.USJUI.renderStatusBadge(lab.status)}
                  </div>
                  <div class="resource-meta"><i class="bi bi-diagram-3"></i><span>${window.USJUI.escapeHtml(lab.department)}</span></div>
                  <div class="resource-meta"><i class="bi bi-geo-alt"></i><span>${window.USJUI.escapeHtml(lab.location)}</span></div>
                  <div class="resource-meta mb-3"><i class="bi bi-people"></i><span>Capacity: ${window.USJUI.escapeHtml(lab.capacity)} seats</span></div>
                  <p class="small text-muted mb-3 flex-grow-1">
                    ${window.USJUI.escapeHtml((lab.description || 'No description provided.').slice(0, 110))}${lab.description && lab.description.length > 110 ? '...' : ''}
                  </p>
                  <a href="/${role}/lab-details.html?id=${lab.lab_id}" class="btn btn-sm btn-usj-outline w-100 mt-auto">
                    <i class="bi bi-eye me-1"></i>View Details
                  </a>
                </div>
              </div>
            </div>
          `
        )
        .join('');

      window.USJUI.renderPagination('paginationContainer', data.pagination, loadLabs);
    } catch (err) {
      grid.innerHTML = '';
      window.USJAuth.showAlert('pageAlert', err.message || 'Failed to load laboratories.', 'danger');
    }
  }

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
