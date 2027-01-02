/**
 * Smooth custom dot & trailing ring cursor for public landing pages.
 * Automatically disabled on touch devices and when prefers-reduced-motion is enabled.
 */
document.addEventListener('DOMContentLoaded', () => {
  const isFinePointer = window.matchMedia('(pointer: fine) and (hover: hover)').matches;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.body.classList.contains('landing-custom-cursor') || !isFinePointer || prefersReducedMotion) {
    return;
  }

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

  const interactiveSelector =
    'a, button, [role="button"], .facility-card, .landing-step-card, .role-card, .hero-stat-tile, .surface-card';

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
});
