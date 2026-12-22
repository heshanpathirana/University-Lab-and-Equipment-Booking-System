document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.USJLayout.initProtectedPage('admin', {
    activeKey: 'reports',
    pageTitle: 'Reports & Analytics',
  });
  if (!user) return;

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  function renderBarChart(containerId, items, total) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (!total || total === 0) {
      el.innerHTML = window.USJUI.renderEmptyState('bi-bar-chart', 'No booking data yet');
      return;
    }

    el.innerHTML = items
      .map((item) => {
        const pct = Math.round((item.value / total) * 100);
        return `
          <div class="mb-3">
            <div class="d-flex justify-content-between small mb-1">
              <span class="fw-medium">${window.USJUI.escapeHtml(item.label)}</span>
              <span class="text-muted"><strong>${item.value}</strong> (${pct}%)</span>
            </div>
            <div class="progress" style="height: 10px;">
              <div class="progress-bar ${item.colorClass}" role="progressbar" style="width: ${pct}%;" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"></div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  async function loadReports() {
    window.USJAuth.clearAlert('pageAlert');
    try {
      const data = await window.USJApi.get('/api/reports/summary');
      const lab = data.totals.lab_bookings;
      const eq = data.totals.equipment_bookings;

      setText('generatedAt', `Generated ${new Date(data.generated_at).toLocaleString()}`);
      setText('repLabTotal', lab.total);
      setText('repEqTotal', eq.total);
      setText('repBorrowed', data.totals.currently_borrowed_count);
      setText('repOverdue', data.totals.overdue_count);

      renderBarChart(
        'labStatusChart',
        [
          { label: 'Pending', value: lab.pending, colorClass: 'bg-warning' },
          { label: 'Approved', value: lab.approved, colorClass: 'bg-success' },
          { label: 'Rejected', value: lab.rejected, colorClass: 'bg-danger' },
          { label: 'Cancelled', value: lab.cancelled, colorClass: 'bg-secondary' },
        ],
        lab.total
      );

      renderBarChart(
        'eqStatusChart',
        [
          { label: 'Pending', value: eq.pending, colorClass: 'bg-warning' },
          { label: 'Approved (Borrowed)', value: eq.approved, colorClass: 'bg-success' },
          { label: 'Returned', value: eq.returned, colorClass: 'bg-info' },
          { label: 'Rejected', value: eq.rejected, colorClass: 'bg-danger' },
          { label: 'Cancelled', value: eq.cancelled, colorClass: 'bg-secondary' },
        ],
        eq.total
      );

      const topLabsBody = document.getElementById('topLabsBody');
      if (!data.top_labs || data.top_labs.length === 0) {
        topLabsBody.innerHTML = `<tr><td colspan="3">${window.USJUI.renderEmptyState('bi-building', 'No laboratories found')}</td></tr>`;
      } else {
        topLabsBody.innerHTML = data.top_labs
          .map(
            (l) => `
              <tr>
                <td class="fw-semibold">${window.USJUI.escapeHtml(l.lab_name)}</td>
                <td class="small text-muted">${window.USJUI.escapeHtml(l.department)}</td>
                <td class="text-end fw-bold">${window.USJUI.escapeHtml(l.booking_count)}</td>
              </tr>
            `
          )
          .join('');
      }

      const topEqBody = document.getElementById('topEquipmentBody');
      if (!data.top_equipment || data.top_equipment.length === 0) {
        topEqBody.innerHTML = `<tr><td colspan="4">${window.USJUI.renderEmptyState('bi-cpu', 'No equipment found')}</td></tr>`;
      } else {
        topEqBody.innerHTML = data.top_equipment
          .map(
            (e) => `
              <tr>
                <td class="fw-semibold">${window.USJUI.escapeHtml(e.equipment_name)}</td>
                <td class="small text-muted">${window.USJUI.escapeHtml(e.category)}</td>
                <td class="text-end fw-bold">${window.USJUI.escapeHtml(e.request_count)}</td>
                <td class="text-end small text-muted">${window.USJUI.escapeHtml(e.total_units_requested)}</td>
              </tr>
            `
          )
          .join('');
      }

      const activityBody = document.getElementById('activityByDateBody');
      if (!data.activity_by_date || data.activity_by_date.length === 0) {
        activityBody.innerHTML = `<tr><td colspan="3">${window.USJUI.renderEmptyState('bi-calendar-event', 'No booking activity recorded yet')}</td></tr>`;
      } else {
        activityBody.innerHTML = data.activity_by_date
          .map(
            (row) => `
              <tr>
                <td class="small text-nowrap">${window.USJUI.formatDate(row.activity_date)}</td>
                <td class="text-end fw-semibold">${window.USJUI.escapeHtml(row.lab_bookings)}</td>
                <td class="text-end fw-semibold">${window.USJUI.escapeHtml(row.equipment_bookings)}</td>
              </tr>
            `
          )
          .join('');
      }

      const borrowedBody = document.getElementById('currentlyBorrowedBody');
      if (!data.currently_borrowed || data.currently_borrowed.length === 0) {
        borrowedBody.innerHTML = `<tr><td colspan="4">${window.USJUI.renderEmptyState('bi-check-circle', 'No equipment currently borrowed')}</td></tr>`;
      } else {
        borrowedBody.innerHTML = data.currently_borrowed
          .map((item) => {
            const overdue = Number(item.is_overdue) === 1
              ? ' <span class="status-badge status-rejected ms-1">Overdue</span>'
              : '';
            return `
              <tr>
                <td class="fw-semibold">${window.USJUI.escapeHtml(item.equipment_name)}</td>
                <td>
                  <div class="small fw-medium">${window.USJUI.escapeHtml(item.borrower_name)}</div>
                  <div class="text-muted text-capitalize" style="font-size: 0.75rem;">${window.USJUI.escapeHtml(item.borrower_role)}</div>
                </td>
                <td class="fw-semibold">${window.USJUI.escapeHtml(item.quantity)}</td>
                <td class="small text-nowrap">${window.USJUI.formatDate(item.expected_return_date)}${overdue}</td>
              </tr>
            `;
          })
          .join('');
      }
    } catch (err) {
      window.USJAuth.showAlert('pageAlert', err.message || 'Failed to load reports.', 'danger');
    }
  }

  document.getElementById('refreshBtn').addEventListener('click', loadReports);
  document.getElementById('printBtn').addEventListener('click', () => window.print());

  await loadReports();
});
