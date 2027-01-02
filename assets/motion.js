// Scroll entrance and press feedback, shared by every page.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // Headings, pictures and text below the first screen rise into place once, in reading order.
  const items = [
    '.section h2', '.research-card > *', '.work-grid > .work-card', '.work-card--side > *', '.work-card--wide .work-media img', '.work-card--wide > .work-copy',
    '.contact-body', '.about-lead', '.about-facts > div',
    '.project-facts', '.detail > figure', '.detail-copy > div', '.build > header', '.build-photos > figure',
    '.pair-intro', '.devices > .reel', '.tests-title', '.tests > div',
    '.block > h2', '.block > .note', '.checks > div', '.cards > li', '.notes > div',
    '.topic > :not(.reasoning, .steps, .technical-layout)', '.reasoning > div', '.steps > li', '.technical-layout > *',
    '.next > a',
  ].join(',');
  const show = (element, delay) => {
    element.classList.remove('is-waiting');
    if (calm.matches || element.getBoundingClientRect().bottom < 0) return;
    element.animate([{ opacity: 0, translate: '0 20px' }, {}], { duration: 620, delay, easing: 'cubic-bezier(.2, .7, .2, 1)', fill: 'backwards' });
  };
  if (!calm.matches && 'IntersectionObserver' in window) {
    // The tall top margin also catches anything skipped over by a menu link.
    const watcher = new IntersectionObserver(entries => {
      entries.filter(entry => entry.isIntersecting && entry.target.matches('.is-waiting')).forEach((entry, order) => {
        watcher.unobserve(entry.target);
        show(entry.target, Math.min(order, 5) * 80);
      });
    }, { rootMargin: '100000px 0px -32px 0px' });
    for (const element of document.querySelectorAll(items)) {
      if (element.getBoundingClientRect().top < innerHeight) continue;
      element.classList.add('is-waiting');
      watcher.observe(element);
    }
    // Keyboard focus never lands on something still hidden.
    document.addEventListener('focusin', event => {
      const hidden = event.target.closest('.is-waiting');
      if (hidden) { watcher.unobserve(hidden); show(hidden, 0); }
    });
  }

  // Buttons sink slightly when pressed. A quick tap still holds long enough to be seen.
  const buttons = '.cta, .open-site, .lang-switch, .viewer-toolbar button, .view-thumbnails button, .lens-picker button, .lens-compare, .reel-toggle';
  document.addEventListener('pointerdown', event => {
    const button = event.button === 0 && event.target.closest(buttons);
    if (!button) return;
    const since = performance.now();
    button.classList.add('is-pressed');
    const release = () => {
      removeEventListener('pointerup', release);
      removeEventListener('pointercancel', release);
      setTimeout(() => button.classList.remove('is-pressed'), Math.max(0, 130 - (performance.now() - since)));
    };
    addEventListener('pointerup', release);
    addEventListener('pointercancel', release);
  });
})();
