document.addEventListener('DOMContentLoaded', async () => {
  // Smooth custom dot & trailing ring cursor (desktop fine pointer only)
  const isFinePointer = window.matchMedia('(pointer: fine) and (hover: hover)').matches;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (document.body.classList.contains('landing-custom-cursor') && isFinePointer && !prefersReducedMotion) {
    const dot = document.createElement('div');
    dot.className = 'usj-cursor-dot';
    dot.setAttribute('aria-hidden', 'true');

    const ring = document.createElement('div');
    ring.className = 'usj-cursor-ring';
    ring.setAttribute('aria-hidden', 'true');

    document.body.appendChild(ring);
    document.body.appendChild(dot);
    document.body.classList.add('custom-cursor-ready');

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let isVisible = false;

    const interactiveSelector = 'a, button, [role="button"], .facility-card, .landing-step-card, .role-card, .hero-stat-tile';

    const updateVisibility = (visible) => {
      isVisible = visible;
      dot.classList.toggle('is-visible', visible);
      ring.classList.toggle('is-visible', visible);
    };

    document.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;

      if (!isVisible) {
        ringX = mouseX;
        ringY = mouseY;
        ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
        updateVisibility(true);
      }
    });

    document.addEventListener('mouseleave', () => updateVisibility(false));
    document.addEventListener('mouseenter', () => {
      if (mouseX >= 0 && mouseY >= 0) updateVisibility(true);
    });

    document.addEventListener('mouseover', (e) => {
      const target = e.target && e.target.closest ? e.target.closest(interactiveSelector) : null;
      dot.classList.toggle('is-hover', Boolean(target));
      ring.classList.toggle('is-hover', Boolean(target));
    });

    document.addEventListener('mousedown', () => ring.classList.add('is-pressed'));
    document.addEventListener('mouseup', () => ring.classList.remove('is-pressed'));

    const animateRing = () => {
      ringX += (mouseX - ringX) * 0.16;
      ringY += (mouseY - ringY) * 0.16;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
      window.requestAnimationFrame(animateRing);
    };
    window.requestAnimationFrame(animateRing);
  }

  const setStat = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  try {
    const data = await window.USJApi.get('/api/dashboard/public-summary');
    if (data && data.summary) {
      setStat('statAvailableLabs', data.summary.available_labs);
      setStat('statDepartments', data.summary.departments);
      setStat('statEquipmentTypes', data.summary.equipment_types);
      setStat('statEquipmentUnits', data.summary.equipment_units);
    }
  } catch {
    // Keep neutral dashes gracefully if database is temporarily unavailable
    const note = document.getElementById('summaryNote');
    if (note) {
      note.textContent = 'Connect the MySQL database to display live resource counts.';
    }
  }
});
