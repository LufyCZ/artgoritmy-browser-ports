// WinForms TrackBar input rules. Keep the range element for accessibility
// and for direct updates from the form's numeric fields and parameter files.
export function bindTrackbar(range, largeChange) {
  const min = Number(range.min), max = Number(range.max);
  const value = () => range.valueAsNumber;
  const setValue = next => {
    next = Math.max(min, Math.min(max, next));
    if (next === value()) return;
    range.valueAsNumber = next;
    range.dispatchEvent(new Event('input', { bubbles: true }));
  };
  range.addEventListener('keydown', event => {
    let next;
    switch (event.key) {
      case 'ArrowLeft': case 'ArrowUp': next = value() - 1; break;
      case 'ArrowRight': case 'ArrowDown': next = value() + 1; break;
      case 'PageUp': next = value() - largeChange; break;
      case 'PageDown': next = value() + largeChange; break;
      case 'Home': next = min; break;
      case 'End': next = max; break;
      default: return;
    }
    event.preventDefault();
    setValue(next);
  });
  let wheel = 0;
  range.addEventListener('wheel', event => {
    if (event.ctrlKey || !event.deltaY) return;
    event.preventDefault();
    // Windows sends three small changes for a 120-unit detent. A conventional
    // browser wheel reports 100 CSS pixels or three lines for that gesture.
    const detent = event.deltaMode === 1 ? 3 : event.deltaMode === 2 ? 1 : 100;
    wheel -= event.deltaY / detent;
    const steps = Math.trunc(wheel);
    if (steps) {
      wheel -= steps;
      setValue(value() + steps * 3);
    }
  }, { passive: false });

  const start = 13;
  const position = event => {
    const bounds = range.getBoundingClientRect();
    const travel = bounds.width - 27;
    const center = start + Math.round((value() - min) * travel / (max - min));
    return { x: Math.floor(event.clientX - bounds.left), y: event.clientY - bounds.top, travel, center };
  };
  const overChannel = ({ x, y, travel }) => x > 8 && x < travel + 19 && y >= 1 && y < 20;
  let gesture;
  const page = () => {
    const point = gesture.point;
    const center = start + Math.round((value() - min) * point.travel / (max - min));
    if (overChannel(point) && Math.abs(point.x - center) > 5)
      setValue(value() + (point.x > center ? largeChange : -largeChange));
  };
  function finish() {
    clearInterval(gesture?.repeat);
    gesture = undefined;
  }
  range.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    range.focus({ preventScroll: true });
    const point = position(event);
    const onThumb = point.y >= 1 && point.y < 20 && Math.abs(point.x - point.center) <= 5;
    if (!onThumb && !overChannel(point)) return;
    range.setPointerCapture(event.pointerId);
    gesture = { id: event.pointerId, point, offset: onThumb ? point.x - point.center : null };
    if (!onThumb) {
      page();
      gesture.repeat = setInterval(page, 500);
    }
  });
  range.addEventListener('pointermove', event => {
    if (event.pointerId !== gesture?.id) return;
    const point = gesture.point = position(event);
    if (gesture.offset !== null)
      setValue(min + Math.round((point.x - gesture.offset - start) * (max - min) / point.travel));
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    range.addEventListener(type, event => {
      if (event.pointerId === gesture?.id) finish();
    });
  }
  range.addEventListener('blur', finish);
}
