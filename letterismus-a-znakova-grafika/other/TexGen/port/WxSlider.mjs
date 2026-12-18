const trackInset = 8;
const thumbWidth = 11;
const wheelNotch = 120;

export function bindWxSlider(slider) {
  const minimum = Number(slider.min);
  const maximum = Number(slider.max);
  const range = maximum - minimum;
  const pageStep = Math.floor(range / 10);
  const wheelStep = Math.floor(range / 50);
  let wheelRemainder = 0;
  let pointer = null;

  function setValue(value) {
    const next = Math.max(minimum, Math.min(maximum, value));
    if (next === slider.valueAsNumber) return;
    slider.valueAsNumber = next;
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  }

  slider.addEventListener('keydown', event => {
    const change = {
      ArrowUp: -1,
      ArrowDown: 1,
      PageUp: -pageStep,
      PageDown: pageStep,
    }[event.key];
    if (change === undefined) return;
    event.preventDefault();
    setValue(slider.valueAsNumber + change);
  });

  slider.addEventListener('wheel', event => {
    if (event.ctrlKey || event.shiftKey || !event.deltaY || event.deltaX) return;
    event.preventDefault();
    const mode = event.deltaMode;
    const unit = mode === WheelEvent.DOM_DELTA_LINE ? 40
      : mode === WheelEvent.DOM_DELTA_PAGE ? wheelNotch : 1;
    wheelRemainder += event.deltaY * unit;
    const notches = Math.trunc(wheelRemainder / wheelNotch);
    wheelRemainder -= notches * wheelNotch;
    setValue(slider.valueAsNumber + notches * wheelStep);
  }, { passive: false });

  function thumbAt(x, y) {
    const bounds = slider.getBoundingClientRect();
    const travel = bounds.width - 2 * trackInset - thumbWidth;
    const thumbLeft = trackInset + Math.round((slider.valueAsNumber - minimum) * travel / range);
    const relativeX = x - bounds.left;
    const relativeY = y - bounds.top;
    const onThumb = relativeX >= thumbLeft && relativeX < thumbLeft + thumbWidth
      && relativeY >= 2 && relativeY < 21;
    const onChannel = relativeX >= trackInset + thumbWidth / 2
      && relativeX < bounds.width - trackInset - thumbWidth / 2 && relativeY >= 4 && relativeY < 16;
    const direction = onChannel && !onThumb ? Math.sign(relativeX - thumbLeft) : 0;
    return { onThumb, direction, offset: relativeX - thumbLeft };
  }

  slider.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    slider.focus({ preventScroll: true });
    const target = thumbAt(event.clientX, event.clientY);
    if (!target.onThumb && !target.direction) return;

    pointer = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      offset: target.onThumb ? target.offset : null, timer: null,
    };
    slider.setPointerCapture(event.pointerId);
    if (target.onThumb) return;

    setValue(slider.valueAsNumber + target.direction * pageStep);
    pointer.timer = setInterval(() => {
      if (thumbAt(pointer.x, pointer.y).direction === target.direction) {
        setValue(slider.valueAsNumber + target.direction * pageStep);
      }
    }, 500);
  });

  slider.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (pointer.offset === null) return;
    const bounds = slider.getBoundingClientRect();
    const travel = bounds.width - 2 * trackInset - thumbWidth;
    const left = event.clientX - bounds.left - pointer.offset - trackInset;
    setValue(minimum + Math.round(left * range / travel));
  });
  slider.addEventListener('lostpointercapture', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    clearInterval(pointer.timer);
    pointer = null;
  });
}
