document.addEventListener('DOMContentLoaded', async () => {
  const role = document.body.dataset.requiredRole;
  const user = await window.USJLayout.initProtectedPage(role, {
    activeKey: 'equipment',
    pageTitle: 'Equipment Details',
  });
  if (!user) return;

  const eqId = window.USJUI.getQueryParam('id');
  const container = document.getElementById('detailsContainer');

  if (!eqId) {
    container.innerHTML = window.USJUI.renderEmptyState('bi-exclamation-circle', 'Invalid equipment link', 'Please select an equipment item from the browse page.');
    return;
  }

  try {
    const data = await window.USJApi.get(`/api/equipment/${encodeURIComponent(eqId)}`);
    const eq = data.equipment;

    container.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <div class="small text-muted mb-1">Equipment ID: #${window.USJUI.escapeHtml(eq.equipment_id)} &middot; ${window.USJUI.escapeHtml(eq.category)}</div>
          <h1 class="h4 fw-bold mb-0" style="color: var(--usj-navy);">${window.USJUI.escapeHtml(eq.equipment_name)}</h1>
        </div>
        ${window.USJUI.renderStatusBadge(eq.status)}
      </div>

      <hr />

      <div class="row g-3 mb-4">
        <div class="col-sm-6 col-lg-3">
          <div class="p-3 bg-light rounded-3 border h-100">
            <div class="small text-muted">Total Quantity</div>
            <div class="fs-4 fw-bold" style="color: var(--usj-navy);">${window.USJUI.escapeHtml(eq.total_quantity)}</div>
          </div>
        </div>
        <div class="col-sm-6 col-lg-3">
          <div class="p-3 bg-light rounded-3 border h-100">
            <div class="small text-muted">Available Today</div>
            <div class="fs-4 fw-bold" style="color: var(--usj-teal);">${window.USJUI.escapeHtml(eq.available_quantity)}</div>
          </div>
        </div>
        <div class="col-sm-6 col-lg-3">
          <div class="p-3 bg-light rounded-3 border h-100">
            <div class="small text-muted mb-1">Condition</div>
            <div>${window.USJUI.renderStatusBadge(eq.condition)}</div>
          </div>
        </div>
        <div class="col-sm-6 col-lg-3">
          <div class="p-3 bg-light rounded-3 border h-100">
            <div class="small text-muted">Category</div>
            <div class="fw-semibold">${window.USJUI.escapeHtml(eq.category)}</div>
          </div>
        </div>
      </div>

      <div class="mb-3">
        <div class="small text-muted">Storage Location</div>
        <div class="fw-semibold"><i class="bi bi-geo-alt me-1" style="color: var(--usj-teal);"></i>${window.USJUI.escapeHtml(eq.location)}</div>
      </div>

      <div class="mb-4">
        <div class="small text-muted mb-1">Description</div>
        <p class="mb-0">${window.USJUI.escapeHtml(eq.description || 'No description provided for this item.')}</p>
      </div>

      ${
        eq.status === 'available' && Number(eq.total_quantity) > 0
          ? `<a href="/${role}/equipment-booking.html?equipment_id=${eq.equipment_id}" class="btn btn-usj-primary">
               <i class="bi bi-box-arrow-up-right me-2"></i>Request Equipment Borrowing
             </a>`
          : `<div class="alert alert-warning small mb-0">
               <i class="bi bi-exclamation-triangle me-1"></i>
               This equipment is currently unavailable for borrowing.
             </div>`
      }
    `;
  } catch (err) {
    container.innerHTML = '';
    window.USJAuth.showAlert('pageAlert', err.message || 'Failed to load equipment details.', 'danger');
  }
});
