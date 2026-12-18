// Delphi/VCL primitives used by the recovered application.
export function Round(x) {
  if (!Number.isFinite(x)) throw new Error('Invalid floating point operation.');
  const n = Math.floor(x), fraction = x - n;
  return fraction < .5 ? n : fraction > .5 ? n + 1 : n % 2 === 0 ? n : n + 1;
}

// Integer ratios avoid a double-rounding difference at x87 half-way cases.
export function percentage(count, area) {
  if (!area) throw new Error('Invalid floating point operation.');
  const numerator = BigInt(count) * 100n, denominator = BigInt(area);
  const q = numerator / denominator, r = numerator % denominator;
  return Number(q + (r * 2n > denominator || (r * 2n === denominator && q % 2n) ? 1n : 0n));
}

export function StrToInt(value) {
  const s = String(value).trim();
  const hex = /^([+-]?)(?:\$|0x)([\da-f]+)$/i.exec(s);
  let n = hex ? parseInt(hex[2], 16) * (hex[1] === '-' ? -1 : 1) : /^[+-]?\d+$/.test(s) ? Number(s) : NaN;
  if (hex && hex[1] !== '-' && n <= 0xffffffff) n |= 0;
  if (!Number.isInteger(n) || n < -2147483648 || n > 2147483647)
    throw new Error(`'${value}' is not a valid integer value`);
  return n;
}

export const decodeAnsi = bytes => new TextDecoder('windows-1250').decode(bytes);
const ansi = new Map(Array.from({length: 256}, (_, i) => [decodeAnsi(Uint8Array.of(i)), i]));
export const encodeAnsi = text => Uint8Array.from(Array.from(text, c => ansi.get(c) ?? 63));
export const ansiText = text => decodeAnsi(encodeAnsi(text));
export const clWindowText = -16777208;
export const colorString = n => n === clWindowText ? '#000000' : `#${[n & 255, n >>> 8 & 255, n >>> 16 & 255].map(v => v.toString(16).padStart(2, '0')).join('')}`;
export const colorValue = s => parseInt(s.slice(1, 3), 16) | parseInt(s.slice(3, 5), 16) << 8 | parseInt(s.slice(5, 7), 16) << 16;

export function whiteBitmap(width, height) {
  return {width, height, data: new Uint8ClampedArray(width * height * 4).fill(255)};
}

export function setPixel(image, x, y, color) {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return;
  const p = (y * image.width + x) * 4;
  image.data[p] = color & 255;
  image.data[p + 1] = color >>> 8 & 255;
  image.data[p + 2] = color >>> 16 & 255;
  image.data[p + 3] = 255;
}

export function getPixel(image, x, y) {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return -1;
  const p = (y * image.width + x) * 4;
  return image.data[p] | image.data[p + 1] << 8 | image.data[p + 2] << 16;
}

// GDI's cosmetic pen excludes the endpoint and resolves a half-pixel
// toward the smaller minor-axis coordinate, independent of direction.
export function LineTo(image, x, y, x2, y2, color) {
  const dx = Math.abs(x2 - x), dy = Math.abs(y2 - y), sx = x < x2 ? 1 : -1, sy = y < y2 ? 1 : -1;
  const horizontal = dx >= dy;
  const major = horizontal ? dx : dy, minor = horizontal ? dy : dx;
  const tie = (horizontal ? sy : sx) < 0 ? 1 : 0;
  const origin = horizontal ? x : y, step = horizontal ? sx : sy;
  const extent = horizontal ? image.width : image.height;
  const first = Math.max(0, step > 0 ? -origin : origin - extent + 1);
  const last = Math.min(major, step > 0 ? extent - origin : origin + 1);
  if (first >= last) return;
  let error = 2 * minor - major;
  if (first > 0) {
    // Keep the original accumulator phase when the first part is offscreen.
    const advance = 2n * BigInt(first) * BigInt(minor), span = 2n * BigInt(major);
    const offset = (advance + BigInt(major - 1 + tie)) / span;
    error += Number(advance - offset * span);
    x += sx * (horizontal ? first : Number(offset));
    y += sy * (horizontal ? Number(offset) : first);
  }
  for (let i = first; i < last; i++) {
    setPixel(image, x, y, color);
    if (error + tie > 0) {
      if (horizontal) y += sy;
      else x += sx;
      error -= 2 * major;
    }
    error += 2 * minor;
    if (horizontal) x += sx;
    else y += sy;
  }
}

export function Rectangle(image, left, top, right, bottom, color) {
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++)
    setPixel(image, x, y, x === left || x === right - 1 || y === top || y === bottom - 1 ? color : 0xffffff);
}

export function encodeBMP(image, bits = 24) {
  const pixelStride = bits / 8;
  const stride = (image.width * pixelStride + 3) & ~3;
  const bytes = new Uint8Array(54 + stride * image.height), v = new DataView(bytes.buffer);
  v.setUint16(0, 0x4d42, true); v.setUint32(2, bytes.length, true); v.setUint32(10, 54, true);
  v.setUint32(14, 40, true); v.setInt32(18, image.width, true); v.setInt32(22, image.height, true);
  v.setUint16(26, 1, true); v.setUint16(28, bits, true); v.setUint32(34, stride * image.height, true);
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
    const p = (y * image.width + x) * 4, q = 54 + (image.height - 1 - y) * stride + x * pixelStride;
    bytes[q] = image.data[p + 2]; bytes[q + 1] = image.data[p + 1]; bytes[q + 2] = image.data[p];
    if (bits === 32) bytes[q + 3] = image.data[p + 3];
  }
  return bytes;
}

export function decodeBMP(bytes) {
  try {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (v.getUint16(0, true) !== 0x4d42) throw 0;
    const offset = v.getUint32(10, true), header = v.getUint32(14, true), core = header === 12;
    const width = core ? v.getUint16(18, true) : v.getInt32(18, true);
    const signedHeight = core ? v.getUint16(20, true) : v.getInt32(22, true), height = Math.abs(signedHeight);
    const bits = v.getUint16(core ? 24 : 28, true), compression = core ? 0 : v.getUint32(30, true);
    if ((!core && header < 40) || v.getUint16(core ? 22 : 26, true) !== 1 || width <= 0 || height <= 0 || ![1, 4, 8, 16, 24, 32].includes(bits) || compression > 3) throw 0;
    if (width * height > 0x1fffffff) throw new Error('Out of resources');
    const image = whiteBitmap(width, height), palette = [], paletteStride = core ? 3 : 4;
    const colors = bits <= 8 ? (core ? 1 << bits : v.getUint32(46, true) || 1 << bits) : 0;
    if ((colors && colors > 1 << bits) || offset < 14 + header + colors * paletteStride || offset > bytes.length || (compression === 3 && bits !== 16 && bits !== 32)) throw 0;
    for (let i = 0; i < colors; i++) {
      const p = 14 + header + i * paletteStride;
      palette.push(v.getUint8(p + 2) | v.getUint8(p + 1) << 8 | v.getUint8(p) << 16);
    }
    if (compression === 1 || compression === 2) {
      if (bits !== (compression === 1 ? 8 : 4)) throw 0;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) setPixel(image, x, y, palette[0]);
      let p = offset, x = 0, y = height - 1;
      const pixel = index => { if (palette[index] === undefined) throw 0; setPixel(image, x++, y, palette[index]); };
      while (p < bytes.length) {
        if (p + 2 > bytes.length) throw 0;
        const count = bytes[p++], value = bytes[p++];
        if (count) for (let i = 0; i < count; i++) pixel(bits === 8 ? value : (i % 2 ? value & 15 : value >>> 4));
        else if (value === 0) { x = 0; y--; }
        else if (value === 1) break;
        else if (value === 2) { if (p + 2 > bytes.length) throw 0; x += bytes[p++]; y -= bytes[p++]; }
        else {
          const n = bits === 8 ? value : Math.ceil(value / 2);
          if (p + n > bytes.length) throw 0;
          for (let i = 0; i < value; i++) pixel(bits === 8 ? bytes[p + i] : i % 2 ? bytes[p + (i >>> 1)] & 15 : bytes[p + (i >>> 1)] >>> 4);
          p += n + (n & 1);
        }
      }
      return image;
    }
    const masks = compression === 3 ? [0, 1, 2].map(i => v.getUint32(54 + 4 * i, true)) : bits === 16 ? [0x7c00, 0x3e0, 31] : [0xff0000, 0xff00, 255];
    function channel(value, mask) {
      if (!mask) return 0;
      const shift = 31 - Math.clz32(mask & -mask), max = mask >>> shift;
      return Math.floor(((value & mask) >>> shift) * 255 / max);
    }
    const stride = Math.floor((width * bits + 31) / 32) * 4;
    if (offset + height * stride > bytes.length) throw 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const row = offset + (signedHeight > 0 ? height - 1 - y : y) * stride;
      let color;
      if (bits <= 8) {
        const value = bytes[row + Math.floor(x * bits / 8)];
        color = palette[bits === 8 ? value : bits === 4 ? x % 2 ? value & 15 : value >>> 4 : value >>> (7 - x % 8) & 1];
        if (color === undefined) throw 0;
      } else if (bits === 24) {
        const p = row + x * 3; color = bytes[p + 2] | bytes[p + 1] << 8 | bytes[p] << 16;
      } else {
        const value = bits === 16 ? v.getUint16(row + x * 2, true) : v.getUint32(row + x * 4, true);
        color = channel(value, masks[0]) | channel(value, masks[1]) << 8 | channel(value, masks[2]) << 16;
      }
      setPixel(image, x, y, color);
    }
    return image;
  } catch (error) {
    throw error instanceof Error && error.message === 'Out of resources' ? error : new Error('Bitmap image is not valid');
  }
}
