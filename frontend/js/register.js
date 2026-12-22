document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('registerForm');
  const fullNameInput = document.getElementById('fullName');
  const emailInput = document.getElementById('email');
  const departmentInput = document.getElementById('department');
  const passwordInput = document.getElementById('password');
  const confirmPasswordInput = document.getElementById('confirmPassword');
  const submitBtn = document.getElementById('registerSubmitBtn');

  const ruleLength = document.getElementById('ruleLength');
  const ruleUpper = document.getElementById('ruleUpper');
  const ruleLower = document.getElementById('ruleLower');
  const ruleNumber = document.getElementById('ruleNumber');
  const ruleMatch = document.getElementById('ruleMatch');

  window.USJAuth.attachPasswordToggle('password', 'toggleRegPassword');
  window.USJAuth.attachPasswordToggle('confirmPassword', 'toggleRegConfirmPassword');
  window.USJAuth.redirectIfAuthenticated();

  function setRuleState(el, passed) {
    if (!el) return;
    el.classList.toggle('valid', passed);
    const icon = el.querySelector('i');
    if (icon) {
      icon.className = passed ? 'bi bi-check-circle-fill' : 'bi bi-circle';
    }
  }

  function updatePasswordChecklist() {
    const pw = passwordInput.value;
    const confirmPw = confirmPasswordInput.value;

    const checks = {
      length: pw.length >= 8 && pw.length <= 72,
      upper: /[A-Z]/.test(pw),
      lower: /[a-z]/.test(pw),
      number: /\d/.test(pw),
      match: pw.length > 0 && pw === confirmPw,
    };

    setRuleState(ruleLength, checks.length);
    setRuleState(ruleUpper, checks.upper);
    setRuleState(ruleLower, checks.lower);
    setRuleState(ruleNumber, checks.number);
    setRuleState(ruleMatch, checks.match);

    return Object.values(checks).every(Boolean);
  }

  passwordInput.addEventListener('input', updatePasswordChecklist);
  confirmPasswordInput.addEventListener('input', updatePasswordChecklist);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    window.USJAuth.clearAlert('registerAlert');

    const full_name = fullNameInput.value.trim();
    const email = emailInput.value.trim();
    const department = departmentInput.value.trim();
    const password = passwordInput.value;
    const confirm_password = confirmPasswordInput.value;

    if (!full_name || !email || !department || !password || !confirm_password) {
      window.USJAuth.showAlert('registerAlert', 'Please complete all required fields.', 'warning');
      return;
    }

    if (!updatePasswordChecklist()) {
      window.USJAuth.showAlert(
        'registerAlert',
        'Please ensure your password meets all listed requirements and matches.',
        'warning'
      );
      return;
    }

    window.USJAuth.setButtonLoading(submitBtn, true, 'Creating account...');

    try {
      const data = await window.USJApi.post('/api/auth/register', {
        full_name,
        email,
        department,
        password,
        confirm_password,
      });

      const target = data.redirectUrl || window.USJAuth.getDashboardPath(data.user.role);
      window.location.replace(target);
    } catch (err) {
      window.USJAuth.showAlert(
        'registerAlert',
        err.message || 'Registration failed. Please check your details and try again.',
        'danger'
      );
      window.USJAuth.setButtonLoading(submitBtn, false);
    }
  });
});
