(() => {
  'use strict';

  globalThis.mountGimbalViewThumbnails = (viewer, { capture, show, restore }) => {
    const thumbnails = viewer.parentElement.querySelector('.view-thumbnails');
    let selected = null;
    let previousView = null;

    function clear() {
      selected?.setAttribute('aria-pressed', 'false');
      selected = null;
      previousView = null;
    }

    for (const button of thumbnails.querySelectorAll('button')) {
      function toggleView() {
        if (button === selected) {
          const saved = previousView;
          clear();
          restore(saved);
          return;
        }
        previousView ??= capture();
        selected?.setAttribute('aria-pressed', 'false');
        selected = button;
        selected.setAttribute('aria-pressed', 'true');
        show(button.dataset.view);
      }

      let touchStart = null;
      button.addEventListener('touchstart', event => {
        touchStart = event.touches.length === 1 ? event.changedTouches[0] : null;
      }, { passive: true });
      button.addEventListener('touchend', event => {
        const start = touchStart;
        touchStart = null;
        const touch = event.changedTouches[0];
        if (!start || !event.cancelable || event.touches.length || touch.identifier !== start.identifier) return;
        if (Math.hypot(touch.clientX - start.clientX, touch.clientY - start.clientY) > 10) return;
        if (!button.contains(document.elementFromPoint(touch.clientX, touch.clientY))) return;
        // Handle the tap once even when a preceding canvas drag suppresses the synthesized click.
        event.preventDefault();
        toggleView();
      });
      button.addEventListener('click', toggleView);
    }

    thumbnails.hidden = false;
    return clear;
  };
})();
