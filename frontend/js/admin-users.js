document.addEventListener('DOMContentLoaded', async () => {
  const currentUser = await window.USJLayout.initProtectedPage('admin', {
    activeKey: 'users',
    pageTitle: 'User Management',
  });
  if (!currentUser) return;

  const searchInput = document.getElementById('searchInput');
  const roleFilter = document.getElementById('roleFilter');
  const statusFilter = document.getElementById('statusFilter');
  const filterForm = document.getElementById('filterForm');
  const resetBtn = document.getElementById('resetFiltersBtn');
  const tableBody = document.getElementById('usersTableBody');
  const resultCount = document.getElementById('resultCount');

  const createUserModalEl = document.getElementById('createUserModal');
  const createUserModal = new window.bootstrap.Modal(createUserModalEl);
  const createUserForm = document.getElementById('createUserForm');
  const createUserSubmitBtn = document.getElementById('createUserSubmitBtn');

  let currentPage = 1;

  async function loadUsers(page = 1) {
    currentPage = page;
    window.USJAuth.clearAlert('pageAlert');
    tableBody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted small">Loading users...</td></tr>';

    const params = new URLSearchParams({
      page: String(currentPage),
      limit: '15',
    });
    if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
    if (roleFilter.value) params.set('role', roleFilter.value);
    if (statusFilter.value) params.set('status', statusFilter.value);

    try {
      const data = await window.USJApi.get(`/api/admin/users?${params.toString()}`);
      const users = data.users || [];
      const total = data.pagination ? data.pagination.total : users.length;
      if (resultCount) resultCount.textContent = `${total} registered user${total === 1 ? '' : 's'}`;

      if (users.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="6">${window.USJUI.renderEmptyState('bi-people', 'No users matched your filters')}</td></tr>`;
        window.USJUI.renderPagination('paginationContainer', null, loadUsers);
        return;
      }

      tableBody.innerHTML = users
        .map((u) => {
          const isSelf = u.user_id === currentUser.user_id;
          return `
            <tr>
              <td>
                <div class="fw-semibold">${window.USJUI.escapeHtml(u.full_name)} ${isSelf ? '<span class="badge bg-light text-muted border ms-1">You</span>' : ''}</div>
                <div class="small text-muted">${window.USJUI.escapeHtml(u.email)}</div>
              </td>
              <td class="small">${window.USJUI.escapeHtml(u.department)}</td>
              <td><span class="role-badge role-badge-${window.USJUI.escapeHtml(u.role)}">${window.USJAuth.formatRoleLabel(u.role)}</span></td>
              <td>${window.USJUI.renderStatusBadge(u.account_status)}</td>
              <td class="small text-muted text-nowrap">${window.USJUI.formatDate(u.created_at)}</td>
              <td class="text-end text-nowrap">
                ${
                  isSelf
                    ? '<span class="small text-muted">Current account</span>'
                    : `
                      <select class="form-select form-select-sm d-inline-block w-auto" data-status-select="${u.user_id}" aria-label="Change account status">
                        <option value="active"${u.account_status === 'active' ? ' selected' : ''}>Active</option>
                        <option value="inactive"${u.account_status === 'inactive' ? ' selected' : ''}>Inactive</option>
                        <option value="suspended"${u.account_status === 'suspended' ? ' selected' : ''}>Suspended</option>
                      </select>
                    `
                }
              </td>
            </tr>
          `;
        })
        .join('');

      tableBody.querySelectorAll('[data-status-select]').forEach((select) => {
        select.addEventListener('change', async () => {
          const userId = select.dataset.statusSelect;
          const account_status = select.value;
          try {
            await window.USJApi.patch(`/api/admin/users/${encodeURIComponent(userId)}/status`, { account_status });
            window.USJAuth.showAlert('pageAlert', 'User account status updated.', 'success');
            await loadUsers(currentPage);
          } catch (err) {
            window.USJAuth.showAlert('pageAlert', err.message || 'Failed to update status.', 'danger');
            await loadUsers(currentPage);
          }
        });
      });

      window.USJUI.renderPagination('paginationContainer', data.pagination, loadUsers);
    } catch (err) {
      tableBody.innerHTML = '';
      window.USJAuth.showAlert('pageAlert', err.message || 'Failed to load users.', 'danger');
    }
  }

  createUserForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    window.USJAuth.clearAlert('modalAlert');

    const payload = {
      full_name: document.getElementById('newFullName').value.trim(),
      email: document.getElementById('newEmail').value.trim(),
      department: document.getElementById('newDepartment').value.trim(),
      role: document.getElementById('newRole').value,
      password: document.getElementById('newPassword').value,
    };

    window.USJAuth.setButtonLoading(createUserSubmitBtn, true, 'Creating...');
    try {
      const data = await window.USJApi.post('/api/admin/users', payload);
      createUserForm.reset();
      createUserModal.hide();
      window.USJAuth.showAlert('pageAlert', data.message || 'User created successfully.', 'success');
      await loadUsers(1);
    } catch (err) {
      window.USJAuth.showAlert('modalAlert', err.message || 'Failed to create user.', 'danger');
    } finally {
      window.USJAuth.setButtonLoading(createUserSubmitBtn, false);
    }
  });

  filterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadUsers(1);
  });
  roleFilter.addEventListener('change', () => loadUsers(1));
  statusFilter.addEventListener('change', () => loadUsers(1));
  resetBtn.addEventListener('click', () => {
    searchInput.value = '';
    roleFilter.value = '';
    statusFilter.value = '';
    loadUsers(1);
  });

  const initialStatus = new URLSearchParams(window.location.search).get('status');
  if (initialStatus && Array.from(statusFilter.options).some((opt) => opt.value === initialStatus)) {
    statusFilter.value = initialStatus;
  }

  await loadUsers(1);
});
