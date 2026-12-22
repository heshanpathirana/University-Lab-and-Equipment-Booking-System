document.addEventListener('DOMContentLoaded', async () => {
  const eqId = window.USJUI.getQueryParam('id');
  const isEdit = Boolean(eqId);

  const user = await window.USJLayout.initProtectedPage('admin', {
    activeKey: 'equipment',
    pageTitle: isEdit ? 'Edit Equipment' : 'Add Equipment',
  });
  if (!user) return;

  const formTitle = document.getElementById('formTitle');
  const submitBtn = document.getElementById('submitBtn');
  const form = document.getElementById('equipmentForm');

  const nameInput = document.getElementById('equipmentName');
  const categoryInput = document.getElementById('category');
  const totalQuantityInput = document.getElementById('totalQuantity');
  const conditionInput = document.getElementById('condition');
  const locationInput = document.getElementById('location');
  const statusInput = document.getElementById('status');
  const descriptionInput = document.getElementById('description');

  if (isEdit) {
    formTitle.textContent = 'Edit Equipment';
    submitBtn.textContent = 'Update Equipment';

    try {
      const data = await window.USJApi.get(`/api/equipment/${encodeURIComponent(eqId)}`);
      const eq = data.equipment;
      nameInput.value = eq.equipment_name || '';
      categoryInput.value = eq.category || '';
      totalQuantityInput.value = eq.total_quantity ?? 0;
      conditionInput.value = eq.condition || 'good';
      locationInput.value = eq.location || '';
      statusInput.value = eq.status || 'available';
      descriptionInput.value = eq.description || '';
    } catch (err) {
      window.USJAuth.showAlert('formAlert', err.message || 'Unable to load equipment record.', 'danger');
      submitBtn.disabled = true;
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    window.USJAuth.clearAlert('formAlert');

    const payload = {
      equipment_name: nameInput.value.trim(),
      category: categoryInput.value.trim(),
      total_quantity: Number(totalQuantityInput.value),
      condition: conditionInput.value,
      location: locationInput.value.trim(),
      status: statusInput.value,
      description: descriptionInput.value.trim(),
    };

    if (!payload.equipment_name || !payload.category || !payload.location || Number.isNaN(payload.total_quantity) || payload.total_quantity < 0) {
      window.USJAuth.showAlert('formAlert', 'Please complete all required fields with a valid quantity.', 'warning');
      return;
    }

    window.USJAuth.setButtonLoading(submitBtn, true, isEdit ? 'Updating...' : 'Saving...');

    try {
      if (isEdit) {
        await window.USJApi.put(`/api/equipment/${encodeURIComponent(eqId)}`, payload);
        window.USJAuth.showAlert('formAlert', 'Equipment updated successfully.', 'success');
      } else {
        await window.USJApi.post('/api/equipment', payload);
        window.location.href = '/admin/equipment.html';
        return;
      }
    } catch (err) {
      window.USJAuth.showAlert('formAlert', err.message || 'Failed to save equipment.', 'danger');
    } finally {
      window.USJAuth.setButtonLoading(submitBtn, false);
    }
  });
});
