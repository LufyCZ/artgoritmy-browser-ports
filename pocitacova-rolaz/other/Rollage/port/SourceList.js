import { awtListKeyPosition, listPosition } from './AwtListKeys.js';

const ROW = 19;
const GUTTER = 17;
const ARROW = 12;
const UNIT = 10;
const WHEEL_UNITS = 3;

export class SourceListScroll {
  constructor(frame, list) {
    this.frame = frame;
    this.list = list;
    this.value = 0;
    this.originFrame = 0;
    this.extent = this.total = 0;
    this.metricsContext = document.createElement('canvas').getContext('2d');
    this.bar = document.createElement('div');
    this.bar.className = 'source-list-hbar';
    this.bar.setAttribute('role', 'scrollbar');
    this.bar.setAttribute('aria-orientation', 'horizontal');
    this.bar.setAttribute('aria-label', 'Image names');
    this.bar.setAttribute('aria-controls', list.id);
    this.bar.setAttribute('aria-valuemin', '0');
    this.bar.hidden = true;
    this.thumb = document.createElement('div');
    this.thumb.className = 'source-list-thumb';
    this.bar.append(this.thumb);
    frame.append(this.bar);

    this.bar.addEventListener('pointerdown', event => this.begin(event));
    this.bar.addEventListener('pointermove', event => this.move(event));
    this.bar.addEventListener('pointerup', event => {
      if (event.pointerId === this.gesture?.pointer) {
        if (this.gesture.moved) this.move(event);
        this.end();
      }
    });
    for (const kind of ['pointercancel', 'lostpointercapture']) {
      this.bar.addEventListener(kind, event => { if (event.pointerId === this.gesture?.pointer) this.end(); });
    }
    for (const kind of ['keydown', 'pointerdown']) {
      list.addEventListener(kind, () => this.settleOrigin());
    }
    frame.addEventListener('wheel', event => this.wheel(event), { passive: false });
    bindSourceList(list, this);
  }

  reset() {
    this.end();
    const list = this.list, ctx = this.metricsContext;
    const font = getComputedStyle(list);
    ctx.font = `${font.fontSize} ${font.fontFamily}`;
    ctx.fontKerning = 'none';
    const advances = new Map();
    const integerWidth = label => {
      let sum = 0;
      for (const char of label) {
        if (!advances.has(char)) advances.set(char, Math.round(ctx.measureText(char).width));
        sum += advances.get(char);
      }
      return sum;
    };
    let longest = 0;
    for (const option of list.options) {
      const label = option.textContent;
      // The AWT simple-text path uses integer glyph advances. Leave shaping
      // intact for complex text instead of treating code points as glyphs.
      const width = /^[\x20-\x7e]*$/.test(label) ? integerWidth(label) : Math.round(ctx.measureText(label).width);
      longest = Math.max(longest, width);
    }
    const width = this.frame.clientWidth, height = this.frame.clientHeight;
    let vertical = list.options.length > Math.floor((height - 4) / ROW);
    const horizontal = longest > width - 6 - (vertical ? GUTTER : 0);
    vertical = list.options.length > Math.floor((height - 4 - (horizontal ? GUTTER : 0)) / ROW);
    this.frame.toggleAttribute('data-wide', horizontal);
    this.frame.toggleAttribute('data-tall', vertical);
    this.extent = width - 6 - (vertical ? GUTTER : 0);
    this.total = Math.max(this.extent, longest);
    this.bar.hidden = !horizontal;
    this.set(0);
    list.scrollTop = 0;
    // Chromium can queue a reveal of the selected option on the following
    // frame. AWT keeps the selection even when it is offscreen. Restore the
    // origin before either paint, unless the user starts a new action.
    cancelAnimationFrame(this.originFrame);
    this.originFrame = requestAnimationFrame(() => {
      list.scrollTop = 0;
      this.originFrame = requestAnimationFrame(() => this.settleOrigin());
    });
  }

  settleOrigin() {
    if (!this.originFrame) return;
    cancelAnimationFrame(this.originFrame);
    this.originFrame = 0;
    this.list.scrollTop = 0;
  }

  wheel(event) {
    const mode = event.deltaMode;
    const delta = event.deltaY || event.deltaX;
    if (event.defaultPrevented || event.ctrlKey || !delta) return;
    this.settleOrigin();
    const pages = mode === WheelEvent.DOM_DELTA_PAGE;
    // Pixel-mode events do not reliably carry a physical notch count.
    const steps = mode === WheelEvent.DOM_DELTA_PIXEL ? Math.sign(delta) * WHEEL_UNITS : Math.trunc(delta);
    // The XAWT list gives the vertical bar priority even with Shift held.
    if (this.frame.hasAttribute('data-tall')) {
      const { top, lastTop, pageRows } = listPosition(this.list, ROW, this.list.options.length);
      const rows = steps * (pages ? pageRows : 1);
      this.list.scrollTop = Math.max(0, Math.min(lastTop, top + rows)) * ROW;
    } else if (!this.bar.hidden) {
      this.set(this.value + steps * (pages ? this.extent : UNIT));
    } else return;
    event.preventDefault();
  }

  bounds() {
    const width = this.bar.clientWidth;
    const scale = (width - 2 * ARROW - 1) / this.total;
    const length = Math.max(5, Math.round(this.extent * scale));
    const factor = length === 5 && this.extent * scale < 5 ?
      (width - 2 * ARROW - 6) / (this.total - this.extent) : scale;
    return { start: ARROW + Math.round(this.value * factor), length, width };
  }

  set(value) {
    const maximum = this.total - this.extent;
    this.value = Math.max(0, Math.min(maximum, value));
    this.list.style.setProperty('--source-list-pan', `${-this.value}px`);
    this.bar.setAttribute('aria-valuemax', String(maximum));
    this.bar.setAttribute('aria-valuenow', String(this.value));
    if (!this.bar.hidden) {
      const { start, length } = this.bounds();
      this.thumb.style.left = `${start}px`;
      this.thumb.style.width = `${length}px`;
    }
  }

  begin(event) {
    if (event.button !== 0 || this.gesture) return;
    event.preventDefault();
    this.settleOrigin();
    this.list.focus({ preventScroll: true });
    const { start, length, width } = this.bounds();
    const x = event.clientX - this.bar.getBoundingClientRect().left;
    const step = x < ARROW ? -UNIT : x >= width - ARROW ? UNIT :
      x < start ? -this.extent : x >= start + length ? this.extent : 0;
    this.gesture = { pointer: event.pointerId, step, grab: x - start, moved: false };
    this.bar.setPointerCapture(event.pointerId);
    if (step) {
      this.set(this.value + step);
      const repeat = () => {
        const previous = this.value;
        this.set(this.value + step);
        if (previous !== this.value) this.timer = setTimeout(repeat, 100);
      };
      this.timer = setTimeout(repeat, 500);
    }
  }

  move(event) {
    const g = this.gesture;
    if (!g || g.pointer !== event.pointerId || g.step) return;
    g.moved = true;
    const x = event.clientX - this.bar.getBoundingClientRect().left;
    const scale = (this.bar.clientWidth - 2 * ARROW) / this.total;
    this.set(Math.trunc((x - ARROW - g.grab) / scale));
  }

  end() {
    clearTimeout(this.timer);
    const pointer = this.gesture?.pointer;
    this.gesture = null;
    if (pointer != null && this.bar.hasPointerCapture(pointer)) this.bar.releasePointerCapture(pointer);
  }
}

// Keep the native browser listbox for pointer selection and accessibility,
// but use the original single-selection AWT keyboard rules.
function bindSourceList(list, horizontal) {
  list.addEventListener('keydown', event => {
    if (event.isComposing || event.altKey || event.metaKey) return;
    const { key } = event;
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown',
      'Home', 'End', 'Enter', 'Delete', 'Backspace'].includes(key) && key.length !== 1) return;
    event.preventDefault();
    const last = list.options.length - 1;
    if (last < 0) return;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      horizontal.set(horizontal.value + (key === 'ArrowLeft' ? -UNIT : UNIT));
      return;
    }

    const rowHeight = list.options[0].getBoundingClientRect().height;
    if (!rowHeight) return;
    const selected = list.selectedIndex;
    const position = listPosition(list, rowHeight, list.options.length);
    const movement = awtListKeyPosition(event, selected, last, position);
    if (!movement) return;
    const { next, nextTop } = movement;

    if (next !== selected) list.selectedIndex = next;
    list.scrollTop = nextTop * rowHeight;
    if (next !== selected) {
      list.dispatchEvent(new Event('input', { bubbles: true }));
      list.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
}
