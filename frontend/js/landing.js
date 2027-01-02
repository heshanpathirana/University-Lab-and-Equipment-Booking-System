document.addEventListener('DOMContentLoaded', async () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Frosted sticky navbar scroll state + top scroll progress bar
  const navbar = document.querySelector('.usj-navbar-frosted');
  const scrollProgressBar = document.getElementById('scrollProgressBar');
  const syncScrollUI = () => {
    if (navbar) {
      navbar.classList.toggle('is-scrolled', window.scrollY > 18);
    }
    if (scrollProgressBar) {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const percent = scrollable > 0 ? Math.min((window.scrollY / scrollable) * 100, 100) : 0;
      scrollProgressBar.style.width = `${percent}%`;
    }
  };
  syncScrollUI();
  window.addEventListener('scroll', syncScrollUI, { passive: true });

  // Subtle hero stats panel tilt/parallax on fine desktop pointers
  const heroSection = document.querySelector('.hero-section');
  const heroPanel = document.querySelector('.hero-stats-panel');
  const isFinePointer = window.matchMedia('(pointer: fine) and (hover: hover)').matches;
  if (heroSection && heroPanel && isFinePointer && !prefersReducedMotion) {
    heroSection.addEventListener('mousemove', (e) => {
      const rect = heroSection.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width - 0.5;
      const relY = (e.clientY - rect.top) / rect.height - 0.5;
      heroPanel.style.transform = `translate3d(${relX * 10}px, ${relY * 8}px, 0)`;
    });
    heroSection.addEventListener('mouseleave', () => {
      heroPanel.style.transform = 'translate3d(0, 0, 0)';
    });
  }

  // Interactive "How It Works" step highlight with gentle auto-cycle
  const stepCards = Array.from(document.querySelectorAll('[data-step-index]'));
  const stepsProgress = document.getElementById('howStepsProgress');
  if (stepCards.length > 0) {
    let activeStep = 0;
    let isStepHovered = false;

    const setActiveStep = (index) => {
      activeStep = index;
      stepCards.forEach((card, i) => {
        card.classList.toggle('is-active-step', i === index);
      });
      if (stepsProgress) {
        const pct = stepCards.length > 1 ? (index / (stepCards.length - 1)) * 100 : 100;
        stepsProgress.style.width = `${pct}%`;
      }
    };

    setActiveStep(0);

    stepCards.forEach((card, i) => {
      card.addEventListener('mouseenter', () => {
        isStepHovered = true;
        setActiveStep(i);
      });
      card.addEventListener('mouseleave', () => {
        isStepHovered = false;
      });
    });

    if (!prefersReducedMotion) {
      setInterval(() => {
        if (!document.hidden && !isStepHovered) {
          setActiveStep((activeStep + 1) % stepCards.length);
        }
      }, 3200);
    }
  }

  // Scroll reveal animations via IntersectionObserver
  const revealEls = document.querySelectorAll('[data-reveal]');
  if (revealEls.length > 0) {
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-revealed'));
    } else {
      const revealObserver = new IntersectionObserver(
        (entries, observer) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const delay = Number(entry.target.dataset.revealDelay || 0);
            if (delay > 0) {
              entry.target.style.transitionDelay = `${delay}ms`;
            }
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          });
        },
        { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
      );
      revealEls.forEach((el) => revealObserver.observe(el));
    }
  }

  // Animated live counters
  const previousStats = {};
  const animateStat = (id, rawValue) => {
    const el = document.getElementById(id);
    if (!el) return;

    const target = Number(rawValue);
    if (!Number.isFinite(target)) {
      el.textContent = rawValue;
      return;
    }

    const hadPrevious = Object.prototype.hasOwnProperty.call(previousStats, id);
    const startVal = hadPrevious ? previousStats[id] : 0;
    previousStats[id] = target;

    if (hadPrevious && startVal === target) {
      el.textContent = target;
      return;
    }

    if (hadPrevious && startVal !== target && !prefersReducedMotion) {
      el.classList.remove('stat-value-pulse');
      // Force reflow so repeat updates retrigger the pulse
      void el.offsetWidth;
      el.classList.add('stat-value-pulse');
    }

    if (prefersReducedMotion) {
      el.textContent = target;
      return;
    }

    const duration = hadPrevious ? 550 : 900;
    const startTime = performance.now();

    const tick = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      // Smooth ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (target - startVal) * eased);
      el.textContent = current;
      if (progress < 1) {
        window.requestAnimationFrame(tick);
      } else {
        el.textContent = target;
      }
    };

    window.requestAnimationFrame(tick);
  };

  const defaultSummaryNote = 'Sign in to view detailed schedules, capacities, and availability.';
  const POLL_INTERVAL_MS = 30000;
  let isFetchingSummary = false;

  async function loadPublicSummary() {
    if (isFetchingSummary) return;
    isFetchingSummary = true;
    const note = document.getElementById('summaryNote');
    try {
      const data = await window.USJApi.get('/api/dashboard/public-summary');
      if (data && data.summary) {
        animateStat('statAvailableLabs', data.summary.available_labs);
        animateStat('statDepartments', data.summary.departments);
        animateStat('statEquipmentTypes', data.summary.equipment_types);
        animateStat('statEquipmentUnits', data.summary.equipment_units);
        if (note) note.textContent = defaultSummaryNote;
      }
    } catch {
      // Keep neutral dashes gracefully if database is temporarily unavailable
      if (note) {
        note.textContent = 'Connect the MySQL database to display live resource counts.';
      }
    } finally {
      isFetchingSummary = false;
    }
  }

  await loadPublicSummary();

  setInterval(() => {
    if (!document.hidden) {
      loadPublicSummary();
    }
  }, POLL_INTERVAL_MS);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      loadPublicSummary();
    }
  });
});
