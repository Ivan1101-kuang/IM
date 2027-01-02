// Photo slideshows: one frame per project, with a list below that follows along and can be clicked.
for (const reel of document.querySelectorAll('.reel')) {
  const slides = [...reel.querySelectorAll('.slide')];
  const tabs = [...reel.querySelectorAll('.tab')];
  const frame = reel.querySelector('.frame');
  const toggle = reel.querySelector('.reel-toggle');
  let at = 0;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const noteToggle = reel.querySelector('.note-toggle');
  let visible = false;
  let reading = false;

  function update() {
    const running = playing && visible && !reading;
    reel.classList.toggle('is-running', running);
    toggle.classList.toggle('is-playing', playing);
    toggle.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow');
    slides.forEach((slide, i) => {
      const video = slide.querySelector('video');
      if (!video) return;
      if (running && i === at) video.play().catch(() => {});
      else video.pause();
    });
  }
  function show(next) {
    at = (next + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.classList.toggle('is-on', i === at);
      slide.setAttribute('aria-hidden', String(i !== at));
    });
    tabs.forEach((tab, i) => {
      tab.classList.toggle('is-on', i === at);
      tab.querySelector('button').setAttribute('aria-current', String(i === at));
    });
    const video = slides[at].querySelector('video');
    if (video) video.currentTime = 0;
    update();
  }

  // The progress line is the clock, so pausing it pauses the slideshow.
  reel.addEventListener('animationend', event => {
    if (event.animationName === 'reel-progress') show(at + 1);
  });
  tabs.forEach((tab, i) => tab.querySelector('button').addEventListener('click', () => { if (i !== at) show(i); }));
  toggle.addEventListener('click', () => { playing = !playing; update(); });

  // Photo notes stay open, and the slideshow waits, while someone is reading.
  if (noteToggle) {
    const read = open => {
      reading = open;
      frame.classList.toggle('is-noted', open);
      noteToggle.setAttribute('aria-expanded', String(open));
      noteToggle.setAttribute('aria-label', open ? 'Hide description' : 'Show description');
      update();
    };
    let hovering = false;
    frame.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') { hovering = true; read(true); } });
    frame.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') { hovering = false; read(false); } });
    noteToggle.addEventListener('click', () => { if (!hovering) read(!reading); });
    noteToggle.addEventListener('blur', () => { if (!hovering && reading) read(false); });
    noteToggle.hidden = false;
  }

  let startX = 0, startY = 0;
  frame.addEventListener('touchstart', event => { ({ clientX: startX, clientY: startY } = event.touches[0]); }, { passive: true });
  frame.addEventListener('touchend', event => {
    const dx = event.changedTouches[0].clientX - startX;
    const dy = event.changedTouches[0].clientY - startY;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) show(at + (dx < 0 ? 1 : -1));
  }, { passive: true });

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }, { threshold: .35 }).observe(frame);
  toggle.hidden = false;
  show(0);
}
