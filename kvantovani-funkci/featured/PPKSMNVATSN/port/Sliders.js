// WPF track clicks page by LargeChange; only a thumb drag moves continuously.
export function sliderBehavior(input, large = 1, small = 0.1, snap = false, vertical = false, moveToPoint = false) {
  const tick = snap === true ? 1 : snap || 0;
  const set = value => {
    const previous = input.value;
    input.value = String(Math.max(Number(input.min), Math.min(Number(input.max), tick ? Number(input.min) + Math.round((value - Number(input.min)) / tick) * tick : value)));
    if (!moveToPoint || previous !== input.value) input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  input.addEventListener('keydown', e => {
    const value = Number(input.value);
    const steps = { ArrowLeft: -small, ArrowDown: -small, ArrowRight: small, ArrowUp: small, PageDown: -large, PageUp: large };
    if (e.key in steps) { e.preventDefault(); set(value + (tick ? Math.sign(steps[e.key]) * Math.max(tick, Math.abs(steps[e.key])) : steps[e.key])); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); set(Number(e.key === 'Home' ? input.min : input.max)); }
  });
  // These are the Windows defaults used by the original WPF RepeatButton.
  const repeatDelay = 500, repeatInterval = 33;
  let drag = null, pagePress = null, timer = null;
  const point = e => vertical ? -e.clientY : e.clientX;
  const track = () => {
    const box = input.getBoundingClientRect();
    const half = vertical ? 6 : parseFloat(getComputedStyle(input).getPropertyValue('--slider-thumb-width')) / 2;
    const length = (vertical ? box.height : Math.round(box.width)) - 2 * half;
    const start = (vertical ? -box.bottom : Math.round(box.left)) + half;
    return {box,start,length,half};
  };
  const thumbAt = ({start,length}) =>
    start + length * (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min));
  const pageSide = (e,geometry) => {
    const {box,half} = geometry;
    if (e.clientX < box.left || e.clientX >= box.right || e.clientY < box.top || e.clientY >= box.bottom) return 0;
    const offset = point(e) - thumbAt(geometry);
    return Math.abs(offset) > half ? Math.sign(offset) : 0;
  };
  const repeat = () => {
    if (!pagePress || input.disabled || !input.isConnected) return;
    if (pageSide(pagePress.event,track()) === pagePress.direction)
      set(Number(input.value) + pagePress.direction * large);
    timer = setTimeout(repeat,repeatInterval);
  };

  input.addEventListener('pointerdown', e => {
    if (input.disabled || e.button !== 0 || drag || pagePress) return;
    e.preventDefault();
    input.focus();
    const geometry = track(), {start,length} = geometry;
    const min = Number(input.min), max = Number(input.max);
    const direction = pageSide(e,geometry);
    if (!direction) {
      drag = {id:e.pointerId,point:point(e),value:Number(input.value)};
    } else if (moveToPoint) {
      // The WPF spectrum jumps once on a track click and captures only
      // a press that started on the thumb.
      set(min + (point(e) - start) / length * (max - min));
      return;
    } else {
      pagePress = {id:e.pointerId,event:e,direction};
      set(Number(input.value) + direction * large);
      timer = setTimeout(repeat,repeatDelay);
    }
    input.setPointerCapture(e.pointerId);
  });
  input.addEventListener('pointermove', e => {
    if (pagePress?.id === e.pointerId) pagePress.event = e;
    if (drag?.id !== e.pointerId) return;
    const {length} = track();
    const range = Number(input.max) - Number(input.min);
    set(drag.value + (point(e) - drag.point) * range / length);
  });
  const finish = e => {
    if (drag?.id === e.pointerId) drag = null;
    if (pagePress?.id === e.pointerId) {
      pagePress = null;
      clearTimeout(timer);
    }
  };
  for (const type of ['pointerup','pointercancel','lostpointercapture'])
    input.addEventListener(type,finish);
}
