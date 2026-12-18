import {bindScrollbar} from '../../../../_runtime/win32-scrollbar.mjs';

export function bindPreviewScrollbars(panel, image) {
  const frame = panel.parentElement;
  const horizontal = frame.querySelector('.horizontal');
  const vertical = frame.querySelector('.vertical');
  const thickness = parseFloat(getComputedStyle(frame).getPropertyValue('--scrollbar-size'));
  const syncHorizontal = bindScrollbar(horizontal, x => {
    panel.scrollLeft = x;
    sync();
  }, {lineStep:5});
  const syncVertical = bindScrollbar(vertical, y => {
    panel.scrollTop = y;
    sync();
  }, {lineStep:5});

  function sync() {
    const {clientWidth,clientHeight,scrollWidth,scrollHeight,scrollLeft,scrollTop} = panel;
    syncHorizontal(scrollLeft, scrollWidth-clientWidth, clientWidth);
    syncVertical(scrollTop, scrollHeight-clientHeight, clientHeight);
  }

  function layout() {
    const {clientWidth,clientHeight} = frame;
    const wide = image.width > clientWidth;
    const tall = image.height > clientHeight;
    horizontal.hidden = !(wide || (tall && image.width > clientWidth-thickness));
    vertical.hidden = !(tall || (wide && image.height > clientHeight-thickness));
    sync();
  }

  panel.addEventListener('scroll', sync);
  const observer = new ResizeObserver(layout);
  observer.observe(frame);
  observer.observe(image);
  layout();
}
