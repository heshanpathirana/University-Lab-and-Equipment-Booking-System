document.addEventListener('DOMContentLoaded', async () => {
  const role = document.body.dataset.requiredRole;
  const user = await window.USJLayout.initProtectedPage(role, {
    activeKey: 'profile',
    pageTitle: role === 'admin' ? 'Admin Profile' : 'My Profile',
  });
  if (!user) return;

  const fullNameInput = document.getElementById('fullName');
  const emailInput = document.getElementById('email');
  const departmentInput = document.getElementById('department');
  const roleDisplay = document.getElementById('roleDisplay');
  const statusDisplay = document.getElementById('statusDisplay');
  const joinedDisplay = document.getElementById('joinedDisplay');
  const profileForm = document.getElementById('profileForm');
  const profileSaveBtn = document.getElementById('profileSaveBtn');

  const passwordForm = document.getElementById('passwordForm');
  const currentPasswordInput = document.getElementById('currentPassword');
  const newPasswordInput = document.getElementById('newPassword');
  const confirmPasswordInput = document.getElementById('confirmPassword');
  const passwordSaveBtn = document.getElementById('passwordSaveBtn');

  function populateUser(u) {
    fullNameInput.value = u.full_name || '';
    emailInput.value = u.email || '';
    departmentInput.value = u.department || '';
    if (roleDisplay) roleDisplay.innerHTML = `<span class="role-badge role-badge-${window.USJUI.escapeHtml(u.role)}">${window.USJAuth.formatRoleLabel(u.role)}</span>`;
    if (statusDisplay) statusDisplay.innerHTML = window.USJUI.renderStatusBadge(u.account_status);
    if (joinedDisplay) joinedDisplay.textContent = window.USJUI.formatDate(u.created_at);
  }

  populateUser(user);

  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    window.USJAuth.clearAlert('profileAlert');
    const full_name = fullNameInput.value.trim();
    const department = departmentInput.value.trim();

    if (!full_name || !department) {
      window.USJAuth.showAlert('profileAlert', 'Full name and department are required.', 'warning');
      return;
    }

    window.USJAuth.setButtonLoading(profileSaveBtn, true, 'Saving...');
    try {
      const data = await window.USJApi.put('/api/auth/me', { full_name, department });
      populateUser(data.user);
      window.USJLayout.renderShell(data.user, {
        activeKey: 'profile',
        pageTitle: role === 'admin' ? 'Admin Profile' : 'My Profile',
      });
      window.USJAuth.showAlert('profileAlert', data.message || 'Profile updated successfully.', 'success');
    } catch (err) {
      window.USJAuth.showAlert('profileAlert', err.message || 'Failed to update profile.', 'danger');
    } finally {
      window.USJAuth.setButtonLoading(profileSaveBtn, false);
    }
  });

  passwordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    window.USJAuth.clearAlert('passwordAlert');
    const current_password = currentPasswordInput.value;
    const new_password = newPasswordInput.value;
    const confirm_password = confirmPasswordInput.value;

    if (!current_password || !new_password || !confirm_password) {
      window.USJAuth.showAlert('passwordAlert', 'Please fill in all password fields.', 'warning');
      return;
    }
    if (new_password !== confirm_password) {
      window.USJAuth.showAlert('passwordAlert', 'New passwords do not match.', 'warning');
      return;
    }

    window.USJAuth.setButtonLoading(passwordSaveBtn, true, 'Updating...');
    try {
      const data = await window.USJApi.patch('/api/auth/password', {
        current_password,
        new_password,
        confirm_password,
      });
      passwordForm.reset();
      window.USJAuth.showAlert('passwordAlert', data.message || 'Password updated successfully.', 'success');
    } catch (err) {
      window.USJAuth.showAlert('passwordAlert', err.message || 'Failed to update password.', 'danger');
    } finally {
      window.USJAuth.setButtonLoading(passwordSaveBtn, false);
    }
  });
});
