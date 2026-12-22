document.addEventListener('DOMContentLoaded', async () => {
  const role = document.body.dataset.requiredRole;
  const user = await window.USJLayout.initProtectedPage(role, {
    activeKey: 'labs',
    pageTitle: 'Laboratory Details',
  });
  if (!user) return;

  const labId = window.USJUI.getQueryParam('id');
  const container = document.getElementById('detailsContainer');

  if (!labId) {
    container.innerHTML = window.USJUI.renderEmptyState('bi-exclamation-circle', 'Invalid laboratory link', 'Please select a laboratory from the browse page.');
    return;
  }

  try {
    const data = await window.USJApi.get(`/api/labs/${encodeURIComponent(labId)}`);
    const lab = data.lab;

    const media = lab.image_url
      ? `<img src="${window.USJUI.escapeHtml(lab.image_url)}" alt="${window.USJUI.escapeHtml(lab.lab_name)}" />`
      : '<i class="bi bi-building"></i>';

    container.innerHTML = `
      <div class="row g-4">
        <div class="col-lg-5">
          <div class="details-hero-media border">${media}</div>
        </div>
        <div class="col-lg-7">
          <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
            <div>
              <div class="small text-muted mb-1">Laboratory ID: #${window.USJUI.escapeHtml(lab.lab_id)}</div>
              <h1 class="h4 fw-bold mb-0" style="color: var(--usj-navy);">${window.USJUI.escapeHtml(lab.lab_name)}</h1>
            </div>
            ${window.USJUI.renderStatusBadge(lab.status)}
          </div>

          <hr />

          <div class="row g-3 mb-4">
            <div class="col-sm-6">
              <div class="small text-muted">Department</div>
              <div class="fw-semibold">${window.USJUI.escapeHtml(lab.department)}</div>
            </div>
            <div class="col-sm-6">
              <div class="small text-muted">Capacity</div>
              <div class="fw-semibold">${window.USJUI.escapeHtml(lab.capacity)} seats</div>
            </div>
            <div class="col-12">
              <div class="small text-muted">Location</div>
              <div class="fw-semibold"><i class="bi bi-geo-alt me-1" style="color: var(--usj-teal);"></i>${window.USJUI.escapeHtml(lab.location)}</div>
            </div>
          </div>

          <div class="mb-4">
            <div class="small text-muted mb-1">Description</div>
            <p class="mb-0">${window.USJUI.escapeHtml(lab.description || 'No description provided for this laboratory.')}</p>
          </div>

          ${
            lab.status === 'available'
              ? `<a href="/${role}/lab-booking.html?lab_id=${lab.lab_id}" class="btn btn-usj-primary">
                   <i class="bi bi-calendar-plus me-2"></i>Request Laboratory Booking
                 </a>`
              : `<div class="alert alert-warning small mb-0">
                   <i class="bi bi-exclamation-triangle me-1"></i>
                   This laboratory is currently marked as <strong>${window.USJUI.escapeHtml(window.USJUI.formatLabel(lab.status))}</strong> and cannot be booked right now.
                 </div>`
          }
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = '';
    window.USJAuth.showAlert('pageAlert', err.message || 'Failed to load laboratory details.', 'danger');
  }
});
