document.addEventListener('DOMContentLoaded', async () => {
  const role = document.body.dataset.requiredRole;
  const user = await window.USJLayout.initProtectedPage(role, {
    activeKey: 'lab-booking',
    pageTitle: 'Book a Laboratory',
  });
  if (!user) return;

  const labSelect = document.getElementById('labId');
  const bookingDateInput = document.getElementById('bookingDate');
  const startTimeInput = document.getElementById('startTime');
  const endTimeInput = document.getElementById('endTime');
  const purposeInput = document.getElementById('purpose');
  const descInput = document.getElementById('additionalDescription');
  const form = document.getElementById('labBookingForm');
  const submitBtn = document.getElementById('submitBtn');
  const availabilityPanel = document.getElementById('availabilityPanel');

  const today = new Date().toISOString().split('T')[0];
  bookingDateInput.min = today;
  bookingDateInput.value = today;

  const preselectedLabId = window.USJUI.getQueryParam('lab_id');

  async function loadLabs() {
    try {
      const data = await window.USJApi.get('/api/labs?status=available&limit=100');
      const labs = data.labs || [];
      labSelect.innerHTML = '<option value="">Select a laboratory...</option>';
      labs.forEach((lab) => {
        const opt = document.createElement('option');
        opt.value = lab.lab_id;
        opt.textContent = `${lab.lab_name} — ${lab.department} (${lab.capacity} seats)`;
        labSelect.appendChild(opt);
      });
      if (preselectedLabId) {
        labSelect.value = preselectedLabId;
      }
      await checkAvailability();
    } catch (err) {
      window.USJAuth.showAlert('formAlert', err.message || 'Failed to load laboratories.', 'danger');
    }
  }

  async function checkAvailability() {
    const labId = labSelect.value;
    const date = bookingDateInput.value;
    if (!labId || !date) {
      availabilityPanel.innerHTML = '<p class="text-muted small mb-0">Select a laboratory and date to view already approved time slots.</p>';
      return;
    }

    availabilityPanel.innerHTML = '<div class="text-muted small"><span class="spinner-border spinner-border-sm me-2"></span>Checking schedule...</div>';
    try {
      const data = await window.USJApi.get(
        `/api/lab-bookings/availability?lab_id=${encodeURIComponent(labId)}&date=${encodeURIComponent(date)}`
      );
      const slots = data.booked_slots || [];
      if (slots.length === 0) {
        availabilityPanel.innerHTML = `
          <div class="alert alert-success small mb-0">
            <i class="bi bi-check-circle me-1"></i>
            No approved bookings on <strong>${window.USJUI.formatDate(date)}</strong>. All time slots are currently open.
          </div>
        `;
      } else {
        availabilityPanel.innerHTML = `
          <div class="small text-muted mb-2">Approved occupied slots on <strong>${window.USJUI.formatDate(date)}</strong>:</div>
          <ul class="list-group list-group-flush border rounded">
            ${slots
              .map(
                (s) => `
                  <li class="list-group-item d-flex justify-content-between align-items-center small py-2">
                    <span class="fw-semibold text-danger">
                      <i class="bi bi-clock me-1"></i>${window.USJUI.formatTime(s.start_time)} – ${window.USJUI.formatTime(s.end_time)}
                    </span>
                    <span class="badge bg-light text-muted border">Reserved</span>
                  </li>
                `
              )
              .join('')}
          </ul>
        `;
      }
    } catch (err) {
      availabilityPanel.innerHTML = `<div class="alert alert-danger small mb-0">${window.USJUI.escapeHtml(err.message)}</div>`;
    }
  }

  labSelect.addEventListener('change', checkAvailability);
  bookingDateInput.addEventListener('change', checkAvailability);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    window.USJAuth.clearAlert('formAlert');

    const payload = {
      lab_id: Number(labSelect.value),
      booking_date: bookingDateInput.value,
      start_time: startTimeInput.value,
      end_time: endTimeInput.value,
      purpose: purposeInput.value.trim(),
      additional_description: descInput.value.trim(),
    };

    if (!payload.lab_id || !payload.booking_date || !payload.start_time || !payload.end_time || !payload.purpose) {
      window.USJAuth.showAlert('formAlert', 'Please fill in all required fields.', 'warning');
      return;
    }
    if (payload.end_time <= payload.start_time) {
      window.USJAuth.showAlert('formAlert', 'End time must be later than start time.', 'warning');
      return;
    }

    window.USJAuth.setButtonLoading(submitBtn, true, 'Submitting...');
    try {
      const data = await window.USJApi.post('/api/lab-bookings', payload);
      window.USJAuth.showAlert('formAlert', data.message || 'Booking request submitted!', 'success');
      purposeInput.value = '';
      descInput.value = '';
      await checkAvailability();
    } catch (err) {
      window.USJAuth.showAlert('formAlert', err.message || 'Failed to submit booking request.', 'danger');
    } finally {
      window.USJAuth.setButtonLoading(submitBtn, false);
    }
  });

  await loadLabs();
});
