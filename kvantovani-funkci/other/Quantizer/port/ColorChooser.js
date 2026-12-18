import {formatNumber} from './Config.js';
const f = Math.fround;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mul8 = (a, b) => { const t = a * b + 128; return (t + (t >> 8)) >> 8; };

export function parseColor(text) {
  const rgb = text.match(/^rgba?\(([^)]+)\)$/i);
  let values;
  if (rgb) {
    const parts = rgb[1].split(',').map(v => v.trim());
    values = parts.slice(0, 3).map(v => clamp(v.endsWith('%') ? parseFloat(v) / 100 : +v / 255, 0, 1));
    values.push(parts.length > 3 ? clamp(+parts[3], 0, 1) : 1);
  }
  else if (/^#[0-9a-f]{6}$/i.test(text)) values = [1, 3, 5].map(i => parseInt(text.slice(i, i + 2), 16) / 255);
  else if (/^#[0-9a-f]{3}$/i.test(text)) values = [1, 2, 3].map(i => parseInt(text[i] + text[i], 16) / 255);
  else if (/^#(?:[0-9a-f]{9}|[0-9a-f]{12})$/i.test(text)) {
    const digits = (text.length - 1) / 3;
    values = [0,1,2].map(i => parseInt(text.slice(1 + i * digits, 1 + (i + 1) * digits),16) / (16 ** digits - 1));
  }
  else if (typeof document !== 'undefined' && CSS.supports('color', text)) {
    const ctx = document.createElement('canvas').getContext('2d'); ctx.fillStyle = text;
    return parseColor(ctx.fillStyle);
  } else values = [0, 0, 0]; // Gdk::RGBA leaves its zero-initialized value when parsing fails.
  if (values.length === 3) values.push(1);
  return values;
}
export function colorMark(position, color) {
  const rgb = typeof color === 'string' ? parseColor(color) : color;
  return {position: f(position), color: rgb, contrast: 1 - (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) < 0.5 ? '#000' : '#fff'};
}

// libstdc++ std::sort: introsort partitioning followed by insertion sort, including equal-key order.
export function sortMarks(a) {
  const less = (x, y) => x.position < y.position;
  const swap = (i, j) => { [a[i], a[j]] = [a[j], a[i]]; };
  function heap(lo, hi) {
    const n = hi - lo;
    function adjust(hole, end, value) {
      const top = hole; let child = hole;
      while (child < Math.floor((end - 1) / 2)) {
        child = 2 * (child + 1);
        if (less(a[lo + child], a[lo + child - 1])) child--;
        a[lo + hole] = a[lo + child]; hole = child;
      }
      if (!(end & 1) && child === Math.floor((end - 2) / 2)) {
        child = 2 * (child + 1); a[lo + hole] = a[lo + child - 1]; hole = child - 1;
      }
      let parent = Math.floor((hole - 1) / 2);
      while (hole > top && less(a[lo + parent], value)) {
        a[lo + hole] = a[lo + parent]; hole = parent; parent = Math.floor((hole - 1) / 2);
      }
      a[lo + hole] = value;
    }
    for (let i = Math.floor((n - 2) / 2); i >= 0; i--) adjust(i, n, a[lo + i]);
    for (let i = n - 1; i > 0; i--) { const value = a[lo + i]; a[lo + i] = a[lo]; adjust(0, i, value); }
  }
  function loop(lo, hi, depth) {
    while (hi - lo > 16) {
      if (!depth--) { heap(lo, hi); return; }
      const x = lo + 1, y = lo + Math.floor((hi - lo) / 2), z = hi - 1;
      if (less(a[x], a[y])) {
        if (less(a[y], a[z])) swap(lo, y);
        else if (less(a[x], a[z])) swap(lo, z);
        else swap(lo, x);
      } else if (less(a[x], a[z])) swap(lo, x);
      else if (less(a[y], a[z])) swap(lo, z);
      else swap(lo, y);
      const pivot = a[lo]; let i = lo + 1, j = hi;
      for (;;) {
        while (less(a[i], pivot)) i++;
        do { j--; } while (less(pivot, a[j]));
        if (i >= j) break;
        swap(i++, j);
      }
      loop(i, hi, depth); hi = i;
    }
  }
  loop(0, a.length, 2 * Math.floor(Math.log2(a.length || 1)));
  for (let i = 1; i < a.length; i++) {
    const value = a[i]; let j = i;
    while (j > 0 && less(value, a[j - 1])) { a[j] = a[j - 1]; j--; }
    a[j] = value;
  }
  return a;
}

// Opaque PAD gradients follow the narrow scanline walker from Pixman 0.34.0
// (Keith Packard, Lars Knoll, Zack Rusin, SuSE and Red Hat; Pixman-LICENSE.txt).
function gradientCoefficients(left, right) {
  const lx = f(left.position / 65536), rx = f(right.position / 65536);
  const inverse = f(1 / f(rx - lx)), rgbScale = f(1 / 255);
  return left.channels.map((a, i) => {
    const b = right.channels[i];
    if (left === right) return [0, f(f(a + b) / 510)];
    const slope = f(f(f(b - a) * inverse) * rgbScale);
    const constant = f(f(f(f(a * rx) - f(b * lx)) * inverse) * rgbScale);
    return [slope, constant];
  });
}

export function drawGradient(data, width, colors) {
  if (!colors.length || width <= 0) return;
  const solid = colors.every(mark => mark.color.slice(0, 3).every((v, c) => v === colors[0].color[c]));
  const stops = colors.map(mark => ({
    position: Math.round(clamp(mark.position, 0, 1) * 65536),
    channels: mark.color.slice(0, 3).map(v => f(Math.round(v * 65535) * f(1 / 257))),
  })).sort((a, b) => a.position - b.position);
  const count = Math.min(width, data.length / 4);
  if (solid) {
    const rgba = [...colors[0].color.slice(0, 3).map(v => Math.round(v * 65535) >> 8), 255];
    for (let x = 0; x < count; x++) data.set(rgba, x * 4);
    return;
  }

  // Pixman truncates the first pixel center and each cumulative step
  // separately before running the float32 color interpolation.
  const start = Math.trunc(32768 / width), step = 65536 / width;
  let next = 0, span;
  for (let x = 0; x < count; x++) {
    const t = start + Math.trunc(step * x);
    const previous = next;
    while (next < stops.length && stops[next].position <= t) next++;
    if (!span || next !== previous) {
      span = gradientCoefficients(stops[Math.max(0, next - 1)], stops[Math.min(stops.length - 1, next)]);
    }
    const position = f(t / 65536);
    for (let c = 0; c < 3; c++) {
      const [slope, constant] = span[c];
      data[x * 4 + c] = Math.trunc(f(f(255 * f(f(slope * position) + constant)) + 0.5));
    }
    data[x * 4 + 3] = 255;
  }
}

export function drawSimple(data, width, colors) {
  if (!colors.length) return;
  const sorted = sortMarks(colors.slice()); let lastX = 0;
  for (let i = 0; i < sorted.length; i++) {
    let rectWidth = width;
    if (i !== sorted.length - 1) rectWidth = f(f(sorted[i].position + sorted[i + 1].position) / 2) * width;
    // The original passes the midpoint as rectangle WIDTH, rather than subtracting lastX.
    let left = lastX, right = lastX + rectWidth;
    if (right < left) [left, right] = [right, left];
    left = Math.round(left * 256) / 256; right = Math.round(right * 256) / 256;
    for (let x = Math.max(0, Math.floor(left)); x < Math.min(data.length / 4, Math.ceil(right)); x++) {
      const alpha = Math.min(255, Math.round(Math.max(0, Math.min(x + 1, right) - Math.max(x, left)) * 256));
      for (let c = 0; c < 3; c++) data[x * 4 + c] = mul8(Math.round(sorted[i].color[c] * 65535) >> 8, alpha) + mul8(data[x * 4 + c], 255 - alpha);
      data[x * 4 + 3] = alpha + mul8(data[x * 4 + 3], 255 - alpha);
    }
    if (i !== sorted.length - 1) lastX = rectWidth;
  }
}

export class ColorChooser {
  constructor(box, changed, chooseColor) {
    this.mTextureWidth = 256; this.mSimpleTexture = false;
    this.mColors = [colorMark(0, [0, 0, 0]), colorMark(1, [1, 1, 1])];
    this.mTextureSurface = new Uint8Array(256 * 4);
    this.changed = changed; this.chooseColor = chooseColor;
    this.canvas = document.createElement('canvas'); this.canvas.id = 'gradient'; this.canvas.height = 60;
    this.canvas.title = 'Color selector box. Left click the marks to change their color. Right click marks to delete them. Left click the color box to add new mark.';
    this.canvas.setAttribute('aria-label', this.canvas.title); this.canvas.tabIndex = 0;
    box.append(this.canvas);
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    this.canvas.addEventListener('pointerdown', e => this.mousePress(e));
    this.canvas.addEventListener('pointermove', e => this.mouseDrag(e));
    this.canvas.addEventListener('pointerup', e => this.mouseRelease(e));
    new ResizeObserver(() => this.samplerDraw()).observe(this.canvas);
    this.recalcTexture();
  }
  setTextureWidth(width) { this.mTextureWidth = width; }
  setSimpleMode(enable) {
    if (enable !== this.mSimpleTexture) { this.mSimpleTexture = enable; this.changeRedraw(); }
  }
  fromStr(file) {
    this.setTextureWidth(file.number('ColorChooser', 'TextureWidth', true));
    this.setSimpleMode(file.boolean('ColorChooser', 'SimpleColors'));
    this.mColors = [];
    for (const text of file.list('ColorChooser', 'Colors')) {
      const match = text.match(/^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s+(\S+)/i);
      this.mColors.push(colorMark(match ? +match[1] : 0, match ? match[2] : ''));
    }
    this.changeRedraw();
  }
  str() {
    return `[ColorChooser]\nTextureWidth=${this.mTextureWidth}\nSimpleColors=${this.mSimpleTexture}\nColors=${this.mColors.map(mark => {
      const rgb = mark.color.slice(0, 3).map(v => Math.floor(v * 255 + 0.5)).join(',');
      return `${formatNumber(mark.position, 6)} ${mark.color.length < 4 || mark.color[3] === 1 ? `rgb(${rgb})` : `rgba(${rgb},${formatNumber(mark.color[3], 6)})`};`;
    }).join('')}\n`;
  }
  recalcTexture() {
    (this.mSimpleTexture ? drawSimple : drawGradient)(this.mTextureSurface, this.mTextureWidth, this.mColors);
    // mRecalcTexture is never cleared in the original; drawing again on the existing surface is intentional.
  }
  textureSurface() { this.recalcTexture(); return this.mTextureSurface; }
  changeRedraw() { this.samplerDraw(); this.changed(); }
  samplerDraw() {
    const width = Math.max(1, Math.floor(this.canvas.clientWidth)), height = 60;
    this.canvas.width = width;
    const data = new Uint8Array(width * 4);
    (this.mSimpleTexture ? drawSimple : drawGradient)(data, width, this.mColors);
    const strip = document.createElement('canvas'); strip.width = width; strip.height = 1;
    strip.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data), width, 1), 0, 0);
    const ctx = this.canvas.getContext('2d'); ctx.drawImage(strip, 0, 0, width, height);
    for (const mark of this.mColors) {
      ctx.beginPath(); ctx.arc(this.markXPos(mark.position), height * 0.8, 10, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${mark.color.slice(0, 3).map(c => c * 255).join(',')},0.6)`; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = mark.contrast; ctx.stroke();
    }
  }
  markXPos(p) { return clamp(this.canvas.width * p, 10, this.canvas.width - 10); }
  getPosition(x) { return f(clamp(x, 0, this.canvas.width) / this.canvas.width); }
  point(e) { const r = this.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  mousePress(e) {
    this.canvas.setPointerCapture(e.pointerId);
    const [x, y] = this.point(e);
    this.mMarkMove = {started: true, xStart: x, yStart: y, selected: this.mColors.findIndex(m => Math.hypot(this.markXPos(m.position) - x, 48 - y) < 10), moved: false};
  }
  mouseDrag(e) {
    const m = this.mMarkMove; if (!m?.started) return;
    const [x, y] = this.point(e);
    if (Math.hypot(x - m.xStart, y - m.yStart) > 10) m.moved = true;
    if (m.moved && this.mColors[m.selected]) { this.mColors[m.selected].position = this.getPosition(x); this.changeRedraw(); }
  }
  async mouseRelease(e) {
    const m = this.mMarkMove; if (!m?.started) return;
    m.started = false;
    const mark = this.mColors[m.selected];
    if (mark && !m.moved) {
      if (e.button === 0) { const color = await this.chooseColor(mark.color); if (color) { mark.color = color; this.changeRedraw(); } }
      else { this.mColors.splice(m.selected, 1); this.changeRedraw(); }
    } else if (mark && m.moved && e.button === 0) { sortMarks(this.mColors); this.changeRedraw(); }
    else if (!mark && !m.moved && e.button === 0) {
      const [x] = this.point(e), color = await this.chooseColor();
      if (color) { this.mColors.push(colorMark(this.getPosition(x), color)); this.changeRedraw(); }
    }
  }
}
