document.addEventListener('DOMContentLoaded', async () => {
  const labId = window.USJUI.getQueryParam('id');
  const isEdit = Boolean(labId);

  const user = await window.USJLayout.initProtectedPage('admin', {
    activeKey: 'labs',
    pageTitle: isEdit ? 'Edit Laboratory' : 'Add Laboratory',
  });
  if (!user) return;

  const formTitle = document.getElementById('formTitle');
  const submitBtn = document.getElementById('submitBtn');
  const form = document.getElementById('labForm');

  const labNameInput = document.getElementById('labName');
  const departmentInput = document.getElementById('department');
  const locationInput = document.getElementById('location');
  const capacityInput = document.getElementById('capacity');
  const statusInput = document.getElementById('status');
  const imageUrlInput = document.getElementById('imageUrl');
  const descriptionInput = document.getElementById('description');

  if (isEdit) {
    formTitle.textContent = 'Edit Laboratory';
    submitBtn.textContent = 'Update Laboratory';

    try {
      const data = await window.USJApi.get(`/api/labs/${encodeURIComponent(labId)}`);
      const lab = data.lab;
      labNameInput.value = lab.lab_name || '';
      departmentInput.value = lab.department || '';
      locationInput.value = lab.location || '';
      capacityInput.value = lab.capacity || '';
      statusInput.value = lab.status || 'available';
      imageUrlInput.value = lab.image_url || '';
      descriptionInput.value = lab.description || '';
    } catch (err) {
      window.USJAuth.showAlert('formAlert', err.message || 'Unable to load laboratory record.', 'danger');
      submitBtn.disabled = true;
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    window.USJAuth.clearAlert('formAlert');

    const payload = {
      lab_name: labNameInput.value.trim(),
      department: departmentInput.value.trim(),
      location: locationInput.value.trim(),
      capacity: Number(capacityInput.value),
      status: statusInput.value,
      image_url: imageUrlInput.value.trim(),
      description: descriptionInput.value.trim(),
    };

    if (!payload.lab_name || !payload.department || !payload.location || !payload.capacity || payload.capacity < 1) {
      window.USJAuth.showAlert('formAlert', 'Please complete all required fields with a valid capacity.', 'warning');
      return;
    }

    window.USJAuth.setButtonLoading(submitBtn, true, isEdit ? 'Updating...' : 'Saving...');

    try {
      if (isEdit) {
        await window.USJApi.put(`/api/labs/${encodeURIComponent(labId)}`, payload);
        window.USJAuth.showAlert('formAlert', 'Laboratory updated successfully.', 'success');
      } else {
        await window.USJApi.post('/api/labs', payload);
        window.location.href = '/admin/labs.html';
        return;
      }
    } catch (err) {
      window.USJAuth.showAlert('formAlert', err.message || 'Failed to save laboratory.', 'danger');
    } finally {
      window.USJAuth.setButtonLoading(submitBtn, false);
    }
  });
});
