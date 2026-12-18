const firstRepeatDelay = 400;
const repeatInterval = 64;

export function bindScrollbar(bar, change, {lineStep=1, moveLine, roundDragOrigin=false, inclusiveThumbPage=false}={}) {
  const vertical = bar.classList.contains('vertical');
  const track = bar.querySelector('.scroll-track');
  const thumb = track.querySelector('.scroll-thumb');
  let value = 0, maximum = 0, page = 1, start = 0, travel = 0, size = 0;
  let press, timer;
  const along = event => vertical ? event.clientY : event.clientX;
  const across = event => vertical ? event.clientX : event.clientY;
  const trackStart = () => vertical ? track.getBoundingClientRect().top : track.getBoundingClientRect().left;
  const lineIncrement = typeof lineStep === 'function' ? lineStep : () => lineStep;

  function update(position, max, visibleUnits) {
    value = position;
    maximum = max;
    page = visibleUnits;
    const length = vertical ? track.clientHeight : track.clientWidth;
    // Some VCL forms include the final pixel in SCROLLINFO.nPage but use
    // the visible client size for page clicks.
    const thumbPage = inclusiveThumbPage ? page + 1 : page;
    size = Math.min(length, Math.max(8, Math.round(length * thumbPage / (thumbPage + maximum))));
    travel = length - size;
    start = maximum ? Math.round(travel * value / maximum) : 0;
    thumb.style[vertical ? 'top' : 'left'] = `${start}px`;
    thumb.style[vertical ? 'height' : 'width'] = `${size}px`;
    bar.setAttribute('aria-valuemax', maximum);
    bar.setAttribute('aria-valuenow', value);
  }

  function partAt(position) {
    const offset = position - trackStart();
    const length = travel + size;
    if (offset < 0) return 'back';
    if (offset >= length) return 'forward';
    if (offset < start) return 'page-back';
    if (offset >= start + size) return 'page-forward';
    return 'thumb';
  }

  function step() {
    if(moveLine&&(press.part==='back'||press.part==='forward'))moveLine(press.step);
    else change(value + press.step);
  }

  function repeat(delay) {
    timer = setTimeout(() => {
      if (!press) return;
      if (press.inside && partAt(press.along) === press.part) step();
      repeat(repeatInterval);
    }, delay);
  }

  bar.addEventListener('pointerdown', event => {
    if (event.button !== 0 || press) return;
    const position = along(event);
    const part = partAt(position);
    event.preventDefault();
    bar.setPointerCapture(event.pointerId);
    press = {id:event.pointerId, part, along:position, inside:true};
    if (part === 'thumb') {
      press.offset = position - trackStart() - start;
      // Some Win32 scrollbars restore the value represented by the saved thumb pixel.
      press.original = roundDragOrigin && travel ? Math.round(start * maximum / travel) : value;
      return;
    }
    press.step = (part.startsWith('page') ? page : lineIncrement()) * (part.endsWith('back') ? -1 : 1);
    step();
    repeat(firstRepeatDelay);
  });

  bar.addEventListener('pointermove', event => {
    if (event.pointerId !== press?.id) return;
    const bounds = bar.getBoundingClientRect();
    press.along = along(event);
    const cross = across(event);
    const low = vertical ? bounds.left : bounds.top;
    const high = vertical ? bounds.right : bounds.bottom;
    press.inside = event.clientX >= bounds.left && event.clientX < bounds.right &&
      event.clientY >= bounds.top && event.clientY < bounds.bottom;
    if (press.part !== 'thumb' || !travel) return;
    const acrossMargin = 8 * (high - low);
    const alongMargin = 2 * (high - low);
    const first = vertical ? bounds.top : bounds.left;
    const last = vertical ? bounds.bottom : bounds.right;
    // The inflated Win32 drag rectangle includes its top and left edges.
    const outside = cross < low - acrossMargin || cross >= high + acrossMargin ||
      press.along < first - alongMargin || press.along >= last + alongMargin;
    const offset = press.along - trackStart() - press.offset;
    change(outside ? press.original : Math.round(offset * maximum / travel));
  });

  function release(event) {
    if (event.pointerId !== press?.id) return;
    clearTimeout(timer);
    press = undefined;
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    bar.addEventListener(event, release);
  }
  return update;
}
