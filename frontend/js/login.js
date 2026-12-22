document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('loginForm');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const submitBtn = document.getElementById('loginSubmitBtn');

  window.USJAuth.attachPasswordToggle('password', 'toggleLoginPassword');
  window.USJAuth.redirectIfAuthenticated();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    window.USJAuth.clearAlert('loginAlert');

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      window.USJAuth.showAlert('loginAlert', 'Please enter both your email address and password.', 'warning');
      return;
    }

    window.USJAuth.setButtonLoading(submitBtn, true, 'Signing in...');

    try {
      const data = await window.USJApi.post('/api/auth/login', { email, password });
      const target = data.redirectUrl || window.USJAuth.getDashboardPath(data.user.role);
      window.location.replace(target);
    } catch (err) {
      window.USJAuth.showAlert('loginAlert', err.message || 'Login failed. Please try again.', 'danger');
      window.USJAuth.setButtonLoading(submitBtn, false);
    }
  });
});
