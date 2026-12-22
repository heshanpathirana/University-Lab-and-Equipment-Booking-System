document.addEventListener('DOMContentLoaded', async () => {
  const role = document.body.dataset.requiredRole;
  const user = await window.USJLayout.initProtectedPage(role, {
    activeKey: 'equipment-booking',
    pageTitle: 'Borrow Equipment',
  });
  if (!user) return;

  const eqSelect = document.getElementById('equipmentId');
  const quantityInput = document.getElementById('quantity');
  const borrowDateInput = document.getElementById('borrowDate');
  const returnDateInput = document.getElementById('expectedReturnDate');
  const purposeInput = document.getElementById('purpose');
  const descInput = document.getElementById('additionalDescription');
  const form = document.getElementById('equipmentBookingForm');
  const submitBtn = document.getElementById('submitBtn');
  const availabilityPanel = document.getElementById('availabilityPanel');

  const today = new Date().toISOString().split('T')[0];
  borrowDateInput.min = today;
  returnDateInput.min = today;
  borrowDateInput.value = today;
  returnDateInput.value = today;

  const preselectedId = window.USJUI.getQueryParam('equipment_id');

  async function loadEquipment() {
    try {
      const data = await window.USJApi.get('/api/equipment?status=available&limit=100');
      const items = data.equipment || [];
      eqSelect.innerHTML = '<option value="">Select equipment...</option>';
      items.forEach((item) => {
        const opt = document.createElement('option');
        opt.value = item.equipment_id;
        opt.textContent = `${item.equipment_name} — ${item.category} (Stock: ${item.total_quantity})`;
        eqSelect.appendChild(opt);
      });
      if (preselectedId) {
        eqSelect.value = preselectedId;
      }
      await checkAvailability();
    } catch (err) {
      window.USJAuth.showAlert('formAlert', err.message || 'Failed to load equipment list.', 'danger');
    }
  }

  async function checkAvailability() {
    const eqId = eqSelect.value;
    const borrowDate = borrowDateInput.value;
    const returnDate = returnDateInput.value;

    if (!eqId || !borrowDate || !returnDate) {
      availabilityPanel.innerHTML = '<p class="text-muted small mb-0">Select equipment and borrowing dates to check available stock.</p>';
      return;
    }
    if (returnDate < borrowDate) {
      availabilityPanel.innerHTML = '<div class="alert alert-warning small mb-0">Expected return date cannot be earlier than borrow date.</div>';
      return;
    }

    availabilityPanel.innerHTML = '<div class="text-muted small"><span class="spinner-border spinner-border-sm me-2"></span>Checking stock availability...</div>';
    try {
      const params = new URLSearchParams({
        equipment_id: eqId,
        borrow_date: borrowDate,
        expected_return_date: returnDate,
      });
      const data = await window.USJApi.get(`/api/equipment-bookings/availability?${params.toString()}`);
      const isAvail = data.available_quantity > 0;
      availabilityPanel.innerHTML = `
        <div class="alert ${isAvail ? 'alert-success' : 'alert-danger'} small mb-2">
          <i class="bi ${isAvail ? 'bi-check-circle' : 'bi-exclamation-triangle'} me-1"></i>
          <strong>${data.available_quantity}</strong> unit(s) available for the selected dates.
        </div>
        <div class="small text-muted">
          Total Stock: <strong>${data.total_quantity}</strong> &middot;
          Already Reserved: <strong>${data.reserved_quantity}</strong>
        </div>
      `;
    } catch (err) {
      availabilityPanel.innerHTML = `<div class="alert alert-danger small mb-0">${window.USJUI.escapeHtml(err.message)}</div>`;
    }
  }

  eqSelect.addEventListener('change', checkAvailability);
  borrowDateInput.addEventListener('change', () => {
    if (returnDateInput.value < borrowDateInput.value) {
      returnDateInput.value = borrowDateInput.value;
    }
    returnDateInput.min = borrowDateInput.value;
    checkAvailability();
  });
  returnDateInput.addEventListener('change', checkAvailability);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    window.USJAuth.clearAlert('formAlert');

    const payload = {
      equipment_id: Number(eqSelect.value),
      quantity: Number(quantityInput.value),
      borrow_date: borrowDateInput.value,
      expected_return_date: returnDateInput.value,
      purpose: purposeInput.value.trim(),
      additional_description: descInput.value.trim(),
    };

    if (!payload.equipment_id || !payload.quantity || payload.quantity < 1 || !payload.borrow_date || !payload.expected_return_date || !payload.purpose) {
      window.USJAuth.showAlert('formAlert', 'Please complete all required fields with a valid quantity.', 'warning');
      return;
    }
    if (payload.expected_return_date < payload.borrow_date) {
      window.USJAuth.showAlert('formAlert', 'Expected return date cannot be earlier than borrow date.', 'warning');
      return;
    }

    window.USJAuth.setButtonLoading(submitBtn, true, 'Submitting...');
    try {
      const data = await window.USJApi.post('/api/equipment-bookings', payload);
      window.USJAuth.showAlert('formAlert', data.message || 'Borrowing request submitted!', 'success');
      purposeInput.value = '';
      descInput.value = '';
      await checkAvailability();
    } catch (err) {
      window.USJAuth.showAlert('formAlert', err.message || 'Failed to submit borrowing request.', 'danger');
    } finally {
      window.USJAuth.setButtonLoading(submitBtn, false);
    }
  });

  await loadEquipment();
});
