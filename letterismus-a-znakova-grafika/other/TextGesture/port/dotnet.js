// Minimal .NET / GDI+ primitives needed by the port.
import { bindSpinnerButton } from '../../../../_runtime/winforms-updown.mjs';

export const f32 = Math.fround;

// System.Random (.NET Framework, Knuth subtractive generator), time seeded like `new Random`.
export class Random {
  constructor(seed) {
    // Browser uptime replaces Environment.TickCount; explicitly seeded sequences are unchanged.
    if (seed === undefined) seed = performance.now() | 0;
    seed |= 0;
    const MSEED = 161803398;
    this.SeedArray = new Array(56).fill(0);
    let subtraction = (seed === -2147483648) ? 2147483647 : Math.abs(seed);
    let mj = (MSEED - subtraction) | 0;
    this.SeedArray[55] = mj;
    let mk = 1;
    for (let i = 1; i < 55; i++) {
      const ii = (21 * i) % 55;
      this.SeedArray[ii] = mk;
      mk = (mj - mk) | 0;
      if (mk < 0) mk = (mk + 2147483647) | 0;
      mj = this.SeedArray[ii];
    }
    for (let k = 1; k < 5; k++) {
      for (let i = 1; i < 56; i++) {
        this.SeedArray[i] = (this.SeedArray[i] - this.SeedArray[1 + (i + 30) % 55]) | 0;
        if (this.SeedArray[i] < 0) this.SeedArray[i] = (this.SeedArray[i] + 2147483647) | 0;
      }
    }
    this.inext = 0; this.inextp = 21;
  }
  InternalSample() {
    let locINext = this.inext, locINextp = this.inextp;
    if (++locINext >= 56) locINext = 1;
    if (++locINextp >= 56) locINextp = 1;
    let ret = (this.SeedArray[locINext] - this.SeedArray[locINextp]) | 0;
    if (ret === 2147483647) ret--;
    if (ret < 0) ret = (ret + 2147483647) | 0;
    this.SeedArray[locINext] = ret;
    this.inext = locINext; this.inextp = locINextp;
    return ret;
  }
  Sample() { return this.InternalSample() * (1.0 / 2147483647); }
  Next(maxValue) {
    if (maxValue < 0) throw new RangeError("'maxValue' must be greater than zero.\nParameter name: maxValue");
    return Math.trunc(this.Sample() * maxValue);
  }
}

// Regular font metrics in design units from Windows GDI+ FontFamily.
const windowsFamilyMetrics = {
  'arial': [2048, 1854, 434, 2355],
  'arial black': [2048, 2254, 634, 2888],
  'calibri': [2048, 1950, 550, 2500],
  'cambria': [2048, 1946, 455, 2401],
  'candara': [2048, 1950, 550, 2500],
  'comic sans ms': [2048, 2257, 597, 2854],
  'consolas': [2048, 1884, 514, 2398],
  'constantia': [2048, 1950, 550, 2500],
  'corbel': [2048, 1950, 550, 2500],
  'courier new': [2048, 1705, 615, 2320],
  'franklin gothic medium': [2048, 1877, 445, 2322],
  'georgia': [2048, 1878, 449, 2327],
  'impact': [2048, 2066, 432, 2498],
  'lucida console': [2048, 1616, 432, 2048],
  'lucida sans unicode': [2048, 2246, 901, 3147],
  'microsoft sans serif': [2048, 1888, 430, 2318],
  'palatino linotype': [2048, 2150, 613, 2763],
  'segoe ui': [2048, 2210, 514, 2724],
  'tahoma': [2048, 2049, 423, 2472],
  'times new roman': [2048, 1825, 443, 2355],
  'trebuchet ms': [2048, 1923, 455, 2378],
  'verdana': [2048, 2059, 430, 2489],
};
const metricCache = new Map();
let mctx;
function measureContext() { return mctx ||= document.createElement('canvas').getContext('2d'); }
export function quoteFamily(f) { return /^(serif|sans-serif|monospace|cursive|fantasy)$/.test(f) ? f : `"${f}"`; }
export function familyMetrics(family) {
  let m = metricCache.get(family);
  if (m) return m;
  const key = family.toLowerCase();
  if (Object.hasOwn(windowsFamilyMetrics, key)) {
    const [em, ascent, descent, lineSpacing] = windowsFamilyMetrics[key];
    m = { ascent: ascent / em, descent: descent / em, lineSpacing: lineSpacing / em };
    metricCache.set(family, m);
    return m;
  }
  const mctx = measureContext();
  mctx.font = `1000px ${quoteFamily(family)}`;
  const t = mctx.measureText('Hxg');
  let asc = (t.fontBoundingBoxAscent ?? 905) / 1000, desc = (t.fontBoundingBoxDescent ?? 212) / 1000;
  // line gap (hhea) is not exposed by canvas: table for common families, 0 otherwise
  let gap = 0;
  if (/^(Liberation Sans|Helvetica)$/i.test(family)) gap = 67 / 2048;
  else if (/^Liberation Serif$/i.test(family)) gap = 87 / 2048;
  m = { ascent: asc, descent: desc, lineSpacing: asc + desc + gap };
  metricCache.set(family, m);
  return m;
}
export class Font {
  constructor(family, size) {
    this.family = family; this.size = f32(size);
    if (!(this.size > 0) || !Number.isFinite(this.size)) throw new Error('Parameter is not valid.');
  }
  get emPx() { return f32(this.size * 96 / 72); }
  get Height() { return Math.ceil(f32(familyMetrics(this.family).lineSpacing * this.emPx)); }
  get FontFamily() { return this.family; }
}

// Graphics.MeasureString in AntiAlias mode uses design advances with a
// 3% increase, rounded in design units before scaling to the device.
export function measureString(text, font) {
  if (text === '' || text === '\n' || text === '\r') return 0;
  const em = font.emPx;
  const designEm = windowsFamilyMetrics[font.family.toLowerCase()]?.[0] ?? 2048;
  const mctx = measureContext();
  mctx.font = `${designEm}px ${quoteFamily(font.family)}`;
  const advance = Math.round(mctx.measureText(text.trimEnd()).width * 1.03);
  return f32(advance * em / designEm + em / 3);
}
export const LEAD = (font) => f32(font.emPx / 6);

// Bitmap(filename) accepts GDI+ image formats, not every format a browser can decode.
export function bitmapFormat(bytes) {
  const b = bytes;
  if (b.length >= 3 && b[0] === 255 && b[1] === 216 && b[2] === 255) return { jpeg: true, indexed: false };
  if (b.length >= 26 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => b[i] === v)) {
    const palettePng = b[25] === 3;
    return { widePng: b[24] === 16, palettePng, indexed: palettePng };
  }
  if (b.length >= 6 && String.fromCharCode(...b.subarray(0, 6)).match(/^GIF8[79]a$/)) return { gif: true, indexed: true };
  if (b.length >= 30 && b[0] === 66 && b[1] === 77) {
    const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return { bmp: true, indexed: view.getUint16(view.getUint32(14, true) === 12 ? 24 : 28, true) <= 8 };
  }
  if (b.length >= 4 && ((b[0] === 73 && b[1] === 73 && b[2] === 42 && b[3] === 0) ||
    (b[0] === 77 && b[1] === 77 && b[2] === 0 && b[3] === 42))) return { tiff: true };
  if (b.length >= 4 && b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0) return { ico: true, indexed: false };
  throw new Error('Parameter is not valid.');
}

// NumericUpDown displays zero decimal places while retaining the edited value.
const maxDecimalMagnitude = Number((1n << 96n) - 1n);

export class NumericUpDown {
  constructor(min, max, value, onChange, readOnly = false) {
    this.min = min; this.max = max; this._v = value; this.onChange = onChange || null;
    const e = this.input = document.createElement('input');
    e.readOnly = readOnly;
    e.inputMode = 'decimal';
    e.setAttribute('role','spinbutton');
    e.setAttribute('aria-valuemin',min);
    e.setAttribute('aria-valuemax',max);
    this.Value = value;
    e.addEventListener('input', () => { this.editing = true; });
    e.addEventListener('blur', () => this.commit());
    const wrap = this.el = document.createElement('span'); wrap.className = 'numeric';
    const arrows = document.createElement('span'); arrows.className = 'arrows';
    const step = n => {
      this.commit();
      this.Value = Math.min(max, Math.max(min, this.Value + n));
    };
    for (const [text, n] of [['▲', 1], ['▼', -1]]) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = text;
      button.tabIndex = -1; button.setAttribute('aria-label', n > 0 ? 'Up' : 'Down');
      button.dataset.step = n;
      bindSpinnerButton(button, e, step);
      arrows.appendChild(button);
    }
    e.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { ev.preventDefault(); step(ev.key === 'ArrowUp' ? 1 : -1); }
    });
    let wheelRemainder=0;
    wrap.addEventListener('wheel', ev => {
      if(ev.ctrlKey||!ev.deltaY)return;
      ev.preventDefault();
      const mode=ev.deltaMode;
      // A Windows notch is 120 wheel units. The original property
      // controls use the runner's default three increments per notch.
      // Prefer Chromium's notch units and normalize standard deltas
      // when they are unavailable.
      wheelRemainder+=ev.wheelDeltaY||-ev.deltaY*(mode===1?40:mode===2?120:1.2);
      const increments=Math.trunc(wheelRemainder/40);
      if(increments){wheelRemainder-=increments*40;step(increments);}
    },{passive:false});
    wrap.append(e, arrows);
  }
  commit() {
    if(!this.editing)return;
    const text = this.input.value.trim();
    const match = /^([+-])?(\d[\d,]*(?:\.\d*)?|\.\d+)([+-])?$/.exec(text);
    let value = this.Value;
    if(match && !(match[1] && match[3])){
      const magnitude = Number(match[2].replaceAll(',',''));
      if(magnitude <= maxDecimalMagnitude){
        const signed = (match[1] || match[3]) === '-' ? -magnitude : magnitude;
        value = Math.min(this.max, Math.max(this.min,signed));
      }
    }
    this.Value = value;
  }
  get Value() { return this._v; }
  set Value(v) {
    if (!Number.isFinite(v) || v < this.min || v > this.max) throw new RangeError("'Value' should be between 'Minimum' and 'Maximum'.\nParameter name: Value");
    this.editing = false;
    this.input.value = Math.sign(v) * Math.round(Math.abs(v));
    this.input.setAttribute('aria-valuenow',v);
    if (v !== this._v) { this._v = v; if (this.onChange) this.onChange(this); }
  }
}
