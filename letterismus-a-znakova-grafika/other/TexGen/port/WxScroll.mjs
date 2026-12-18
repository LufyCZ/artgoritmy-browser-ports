import {bindScrollbar} from '../../../../_runtime/win32-scrollbar.mjs';

const unit = 10;
const detent = 120;
const pageUnits = pixels => Math.max(1, Math.floor(pixels / unit));

export function bindWxScroll(viewport, surface, image) {
  const pane = viewport.parentElement;
  const horizontal = pane.querySelector('.horizontal');
  const vertical = pane.querySelector('.vertical');
  const thickness = parseFloat(getComputedStyle(pane).getPropertyValue('--scrollbar-size'));
  let maxX = 0, maxY = 0, wheelRotation = 0;
  const position = () => [Math.round(viewport.scrollLeft / unit), Math.round(viewport.scrollTop / unit)];
  const scroll = (x, y) => {
    viewport.scrollLeft = Math.min(maxX, Math.max(0, x)) * unit;
    viewport.scrollTop = Math.min(maxY, Math.max(0, y)) * unit;
    syncHorizontal(viewport.scrollLeft / unit, maxX, pageUnits(viewport.clientWidth));
    syncVertical(viewport.scrollTop / unit, maxY, pageUnits(viewport.clientHeight));
  };
  const syncHorizontal = bindScrollbar(horizontal, x => scroll(x, position()[1]));
  const syncVertical = bindScrollbar(vertical, y => scroll(position()[0], y));

  viewport.addEventListener('scroll', () => scroll(...position()));
  viewport.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey) return;
    let [x, y] = position();
    const pageX = pageUnits(viewport.clientWidth), pageY = pageUnits(viewport.clientHeight);
    switch (event.key) {
      case 'ArrowLeft': x--; break;
      case 'ArrowRight': x++; break;
      case 'ArrowUp': y--; break;
      case 'ArrowDown': y++; break;
      case 'PageUp': y -= Math.floor(5 * pageY / 6); break;
      case 'PageDown': y += Math.floor(5 * pageY / 6); break;
      case 'Home': x = 0; if (event.ctrlKey) y = 0; break;
      case 'End':
        // wx uses truncated dimensions for End and rounded-up dimensions for the scrollbar range.
        x = Math.floor(image.width / unit) - pageX;
        if (event.ctrlKey) y = Math.floor(image.height / unit) - pageY;
        break;
      default: return;
    }
    event.preventDefault();
    scroll(x, y);
  });

  pane.addEventListener('wheel', event => {
    event.preventDefault();
    const distance = event.deltaY;
    if (!distance) return;
    const mode = event.deltaMode;
    const legacy = event.wheelDeltaY;
    const angle = Number.isFinite(legacy) && Math.sign(legacy) === -Math.sign(distance)
      ? legacy : -distance * (mode === 1 ? 40 : mode === 2 ? detent : 1.2);
    wheelRotation += angle;
    const notches = Math.trunc(wheelRotation / detent);
    wheelRotation -= notches * detent;
    if (!notches) return;
    const [x, y] = position();
    const offset = mode === 2 ? Math.sign(notches) * pageUnits(viewport.clientHeight) : notches * 3;
    scroll(x, y - offset);
  }, { passive: false });

  return () => {
    const [x, y] = position();
    const overflowX = image.width > pane.clientWidth;
    const overflowY = image.height > pane.clientHeight;
    horizontal.hidden = !(overflowX || (overflowY && image.width > pane.clientWidth - thickness));
    vertical.hidden = !(overflowY || (overflowX && image.height > pane.clientHeight - thickness));
    const { clientWidth, clientHeight } = viewport;
    maxX = image.width > clientWidth ? Math.max(0, Math.ceil(image.width / unit) - pageUnits(clientWidth)) : 0;
    maxY = image.height > clientHeight ? Math.max(0, Math.ceil(image.height / unit) - pageUnits(clientHeight)) : 0;
    // Keep the remaining part of the last scroll unit available without scaling the image.
    surface.style.width = `${maxX ? clientWidth + maxX * unit : image.width}px`;
    surface.style.height = `${maxY ? clientHeight + maxY * unit : image.height}px`;
    scroll(x, y);
  };
}
