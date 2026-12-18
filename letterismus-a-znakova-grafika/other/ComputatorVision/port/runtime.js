
// Delphi/Win32 primitives used by the eight units.
export const div = (a, b) => { if (!b) throw new Error('Division by zero'); return Math.trunc(a / b); };
export const mod = (a, b) => a - div(a, b) * b;
export function Round(x) {
  const n = Math.floor(x), f = x - n;
  return f === 0.5 ? (n % 2 === 0 ? n : n + 1) : Math.floor(x + 0.5);
}
export const Trunc = Math.trunc;
export function bindTrackbar(range, { line, page, vertical = false }) {
  const max = Number(range.max), first = 9, endInset = 10, thumbRadius = 3;
  const travel = box => (vertical ? box.height : box.width) - first - endInset;
  const center = box => first + Math.round(range.valueAsNumber * travel(box) / max);
  const coordinate = (point, box) => Math.trunc(vertical ? point.clientY - box.top : point.clientX - box.left);
  let gesture = null, timer;
  const setPosition = (value, notifyUnchanged = false) => {
    const previous = range.valueAsNumber;
    range.value = Math.max(0, Math.min(max, value));
    if (notifyUnchanged || range.valueAsNumber !== previous)
      range.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const pageSide = (point, box) => {
    const x = point.clientX - box.left, y = point.clientY - box.top;
    if (x < 0 || x >= box.width || y < 0 || y >= box.height) return 0;
    const offset = coordinate(point, box) - center(box);
    return Math.abs(offset) > thumbRadius ? Math.sign(offset) : 0;
  };
  const repeat = () => {
    if (!gesture) return;
    if (!range.getClientRects().length) { gesture = null; return; }
    if (pageSide(gesture.point, range.getBoundingClientRect()) === gesture.direction)
      setPosition(range.valueAsNumber + gesture.direction * page);
    timer = setTimeout(repeat, 500);
  };
  range.addEventListener('pointerdown', event => {
    if (event.button !== 0 || gesture) return;
    event.preventDefault();
    range.focus();
    range.setPointerCapture(event.pointerId);
    const box = range.getBoundingClientRect();
    const direction = pageSide(event, box);
    const offset = coordinate(event, box) - center(box);
    gesture = { id: event.pointerId, point: event, direction, offset };
    if (direction) {
      setPosition(range.valueAsNumber + direction * page);
      timer = setTimeout(repeat, 500);
    }
  });
  range.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    gesture.point = event;
    if (gesture.direction) return;
    const box = range.getBoundingClientRect();
    const thumb = coordinate(event, box) - gesture.offset;
    setPosition(Math.round((thumb - first) * max / travel(box)));
  });
  const finish = event => {
    if (gesture?.id !== event.pointerId) return;
    gesture = null;
    clearTimeout(timer);
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) range.addEventListener(type, finish);
  range.addEventListener('keydown', event => {
    const steps = { ArrowLeft: -line, ArrowRight: line, ArrowUp: -line, ArrowDown: line, PageUp: -page, PageDown: page };
    if (!Object.hasOwn(steps, event.key)) return;
    event.preventDefault();
    setPosition(range.valueAsNumber + steps[event.key], true);
  });
}
export class DelphiRandom {
  constructor(seed = 0) { this.RandSeed = seed | 0; }
  Random(range) {
    this.RandSeed = (Math.imul(this.RandSeed, 134775813) + 1) | 0;
    if (range === undefined) return (this.RandSeed >>> 0) / 4294967296;
    return Number((BigInt(this.RandSeed >>> 0) * BigInt(range >>> 0)) >> 32n) | 0;
  }
}
const decoder = new TextDecoder('windows-1250');
const encoding = new Map(Array.from({ length: 256 }, (_, i) => [decoder.decode(Uint8Array.of(i)), i]));
export function encode1250(s) { return Uint8Array.from(s, c => encoding.get(c) ?? 63); }
export function ansi(s) { return decoder.decode(encode1250(s)); }
export function memoLines(s) {
  if (!s) return [];
  const lines = s.replace(/\r\n|\r/g, '\n').split('\n');
  if (lines.at(-1) === '') lines.pop();
  return lines;
}
export const linesText = lines => lines.length ? lines.join('\r\n') + '\r\n' : '';
export const rgb = (r, g, b) => ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
export const channels = c => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255];
export function htmlbarva(c) {
  const v = (c >>> 0).toString(16).toUpperCase().padStart(6, '0');
  return v[4] + v[5] + v[2] + v[3] + v[0] + v[1];
}
export const cssColor = c => '#' + htmlbarva(c);
export const colorValue = s => rgb(...s.replace('#', '').match(/../g).map(v => parseInt(v, 16)));
export function zmenaodstinu(c, kolik) {
  return rgb(...channels(c).map(v => kolik < 128
    ? div(v * kolik + 255 * (128 - kolik), 128)
    : div(v * (255 - kolik), 128)));
}
export function pomer(c1, c2, slc1, slc2) {
  const a = channels(c1), b = channels(c2);
  return rgb(...a.map((v, i) => div(slc1 * v + slc2 * b[i], slc1 + slc2)));
}
// GDI reads COLORREF channels as eight bits. It copies a narrow pattern
// once into the lower bits, leaving any remaining low bits zero.
function expandChannel(value, max) {
  const bits = Math.log2(max + 1);
  if (bits >= 8) return value >>> (bits - 8);
  const high = value << (8 - bits);
  return high | (high >>> bits);
}
export function canvasColor(bitmap, color) {
  if (bitmap.palette) {
    const c = channels(color);
    let nearest = bitmap.palette[0], distance = Infinity;
    for (const entry of bitmap.palette) {
      const d = channels(entry).reduce((sum, v, i) => sum + (v - c[i]) ** 2, 0);
      if (d < distance) { nearest = entry; distance = d; }
    }
    return nearest;
  }
  if (bitmap.masks) return rgb(...channels(color).map((v, i) => {
    const mask = bitmap.masks[i];
    let shift = 0; while (!((mask >>> shift) & 1)) shift++;
    const max = mask >>> shift;
    return expandChannel(v >>> (8 - Math.log2(max + 1)), max);
  }));
  return color;
}
export function pixelsToRGBA(bitmap) {
  const out = new Uint8ClampedArray(bitmap.pixels.length * 4);
  bitmap.pixels.forEach((c, i) => out.set([...channels(c), 255], i * 4));
  return out;
}
export function blit(canvas, bitmap) {
  canvas.width = bitmap.width; canvas.height = bitmap.height;
  if (bitmap.width && bitmap.height) canvas.getContext('2d').putImageData(new ImageData(pixelsToRGBA(bitmap), bitmap.width, bitmap.height), 0, 0);
}
export function decodeOpenBMP(buffer) {
  const header = new DataView(buffer);
  if (header.byteLength >= 54 && header.getUint16(0, true) === 0x4d42 &&
      header.getUint32(14, true) >= 40 && header.getUint32(14, true) <= header.byteLength - 14) {
    const compression = header.getUint32(30, true), bits = header.getUint16(28, true);
    // The archived VCL Open workflow rejects these format codes.
    // Keep decodeBMP available for standalone DIB decoding.
    if ((compression === 1 && bits === 8) || (compression === 2 && bits === 4) ||
        (compression === 6 && [16, 32].includes(bits)))
      throw new Error('Stream read error.');
  }
  return decodeBMP(buffer);
}
export function decodeBMP(buffer) {
  const v = new DataView(buffer), invalid = () => { throw new Error('Bitmap image is not valid'); };
  if (v.byteLength < 26 || v.getUint16(0, true) !== 0x4d42) invalid();
  const start = v.getUint32(10, true), header = v.getUint32(14, true), core = header === 12;
  if (!core && (header < 40 || 14 + header > v.byteLength)) invalid();
  const width = core ? v.getUint16(18, true) : v.getInt32(18, true);
  const signedHeight = core ? v.getUint16(20, true) : v.getInt32(22, true);
  const height = Math.abs(signedHeight), bits = v.getUint16(core ? 24 : 28, true);
  const planes = v.getUint16(core ? 22 : 26, true), compression = core ? 0 : v.getUint32(30, true);
  if (width <= 0 || !height || planes !== 1 || ![1, 4, 8, 16, 24, 32].includes(bits) || ![0, 1, 2, 3, 6].includes(compression) || start > v.byteLength) invalid();
  if ((compression === 1 && bits !== 8) || (compression === 2 && bits !== 4) || ([3, 6].includes(compression) && ![16, 32].includes(bits))) invalid();
  const pixels = new Uint32Array(width * height), palette = [];
  const standardBGR = [0xff0000, 0xff00, 0xff];
  let paletteStart = 14 + header, masks = bits === 16 ? [0x7c00, 0x3e0, 0x1f] : standardBGR;
  if ([3, 6].includes(compression)) {
    const pos = header >= 52 ? 54 : 14 + header;
    if (pos + 12 > v.byteLength) invalid();
    masks = [0, 4, 8].map(i => v.getUint32(pos + i, true));
    if (header === 40) paletteStart += compression === 6 ? 16 : 12;
  }
  for (const mask of masks) {
    if (!mask || (bits === 16 && mask > 65535)) invalid();
    let shift = 0; while (!((mask >>> shift) & 1)) shift++;
    const run = mask >>> shift;
    if ((run & (run + 1)) !== 0) invalid();
  }
  if ((masks[0] & masks[1]) || (masks[1] & masks[2]) || (masks[0] & masks[2])) invalid();
  // Matching 32-bit layouts are copied straight into the Windows canvas.
  // The fourth byte is ignored for COLORREF, but survives that copy.
  const bgrx = bits === 32 && (compression === 0 ||
    (compression === 3 && masks.every((mask, i) => mask === standardBGR[i]))) ? new Uint8Array(width * height) : undefined;
  if (bits <= 8) {
    const count = core ? 1 << bits : v.getUint32(46, true) || 1 << bits, step = core ? 3 : 4;
    if (paletteStart + count * step > start) invalid();
    for (let i = 0; i < count; i++) {
      const p = paletteStart + i * step;
      palette.push(rgb(v.getUint8(p + 2), v.getUint8(p + 1), v.getUint8(p)));
    }
  }
  const set = (x, y, n) => { if (x >= width || y >= height || n >= palette.length) invalid(); pixels[(signedHeight < 0 ? y : height - 1 - y) * width + x] = palette[n]; };
  if (compression === 1 || compression === 2) {
    pixels.fill(palette[0]);
    let p = start, x = 0, y = 0;
    while (p + 1 < v.byteLength) {
      const n = v.getUint8(p++), value = v.getUint8(p++);
      if (n) { for (let i = 0; i < n; i++) set(x++, y, bits === 8 ? value : (value >>> (i % 2 ? 0 : 4)) & 15); }
      else if (value === 0) { x = 0; y++; }
      else if (value === 1) break;
      else if (value === 2) { if (p + 2 > v.byteLength) invalid(); x += v.getUint8(p++); y += v.getUint8(p++); }
      else {
        const bytes = bits === 8 ? value : Math.ceil(value / 2);
        if (p + bytes > v.byteLength) invalid();
        for (let i = 0; i < value; i++) set(x++, y, bits === 8 ? v.getUint8(p + i) : (v.getUint8(p + (i >> 1)) >>> (i % 2 ? 0 : 4)) & 15);
        p += (bytes + 1) & ~1;
      }
    }
  } else {
    const stride = Math.ceil(width * bits / 32) * 4;
    if (start + stride * height > v.byteLength) invalid();
    const extract = (c, mask) => {
      if (!mask) return 0;
      let shift = 0; while (!((mask >>> shift) & 1)) shift++;
      const max = mask >>> shift;
      return expandChannel((c & mask) >>> shift, max);
    };
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const p = start + y * stride + Math.floor(x * bits / 8), row = signedHeight < 0 ? y : height - 1 - y;
      let c;
      if (bits <= 8) {
        const index = (v.getUint8(p) >>> (8 - bits - (x * bits % 8))) & ((1 << bits) - 1);
        if (index >= palette.length) invalid(); c = palette[index];
      } else if (bits === 24) c = rgb(v.getUint8(p + 2), v.getUint8(p + 1), v.getUint8(p));
      else { const value = bits === 16 ? v.getUint16(p, true) : v.getUint32(p, true); c = rgb(...masks.map(m => extract(value, m))); }
      pixels[row * width + x] = c;
      if (bgrx) bgrx[row * width + x] = v.getUint8(p + 3);
    }
  }
  const bitmap = { width, height, pixels };
  if (bgrx) bitmap.bgrx = bgrx;
  if (bits === 1) bitmap.monochrome = true;
  if (bits <= 8) bitmap.palette = Uint32Array.from(palette);
  if (bits === 16) bitmap.masks = masks;
  return bitmap;
}
export function encodeBMP({ width, height, pixels, bgrx }, { bits = 24, highByte = 0 } = {}) {
  const step = bits / 8;
  const stride = Math.ceil(width * step / 4) * 4, out = new Uint8Array(54 + stride * height), v = new DataView(out.buffer);
  v.setUint16(0, 0x4d42, true); v.setUint32(2, out.length, true); v.setUint32(10, 54, true); v.setUint32(14, 40, true);
  v.setInt32(18, width, true); v.setInt32(22, height, true); v.setUint16(26, 1, true); v.setUint16(28, bits, true); v.setUint32(34, stride * height, true);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const c = channels(pixels[y * width + x]), p = 54 + (height - 1 - y) * stride + x * step;
    out.set([c[2], c[1], c[0]], p);
    if (step === 4) out[p + 3] = bgrx?.[y * width + x] ?? highByte;
  }
  return out;
}
