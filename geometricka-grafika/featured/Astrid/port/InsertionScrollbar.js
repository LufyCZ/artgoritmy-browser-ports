import {bindScrollbar} from '../../../../_runtime/win32-scrollbar.mjs';

export function bindInsertionScrollbar(strip, bar) {
  const disabled = () => bar.getAttribute('aria-disabled') === 'true';
  bar.addEventListener('pointerdown', event => {
    if (!disabled()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  });

  const update = bindScrollbar(bar, position => {
    if (disabled()) return;
    strip.scrollLeft = position;
    sync();
  }, {lineStep: 5});

  function sync() {
    const width = strip.clientWidth;
    if (width) update(strip.scrollLeft, strip.scrollWidth - width, width);
  }
  strip.addEventListener('scroll', sync);
  new ResizeObserver(sync).observe(strip);

  strip.parentElement.addEventListener('wheel', event => {
    if (disabled() || event.ctrlKey ||
      event.shiftKey || event.altKey || event.metaKey || strip.scrollWidth <= strip.clientWidth) return;
    if (event.deltaX && strip.contains(event.target)) return;
    const delta = event.deltaX || event.deltaY;
    if (!delta) return;
    event.preventDefault();
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 40 :
      event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? strip.clientWidth : 1;
    strip.scrollLeft += delta * unit;
  }, {passive: false});
}
