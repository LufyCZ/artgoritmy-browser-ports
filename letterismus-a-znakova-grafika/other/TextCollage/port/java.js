// Java primitives used by the original: (int) cast, Color.RGBtoHSB / HSBtoRGB (float math).
const f = Math.fround;

// Math.random() in Java delegates to one lazily created, time-seeded java.util.Random.
export class Random {
  constructor(seed = BigInt(Date.now()) * 1000000n + BigInt(Math.trunc(performance.now() * 1000000))) {
    this.seed = (BigInt(seed) ^ 0x5deece66dn) & ((1n << 48n) - 1n);
  }
  next(bits) {
    this.seed = (this.seed * 0x5deece66dn + 11n) & ((1n << 48n) - 1n);
    return Number(this.seed >> BigInt(48 - bits));
  }
  nextInt() { return this.next(32) | 0; }
  nextDouble() { return (this.next(26) * 134217728 + this.next(27)) / 9007199254740992; }
}
let random;
export function javaRandom() { return (random ??= new Random()).nextDouble(); }

// Copy an aliased glyph mask into opaque RGB pixels; keep Java's binary coverage.
export function compositeAliased(pixels, width, mask, maskWidth, maskHeight, left, top, color) {
  for (let y = 0; y < maskHeight; y++) {
    for (let x = 0; x < maskWidth; x++) {
      if (mask[(y * maskWidth + x) * 4 + 3] < 128) continue;
      const offset = ((top + y) * width + left + x) * 4;
      pixels[offset] = color.r; pixels[offset + 1] = color.g;
      pixels[offset + 2] = color.b; pixels[offset + 3] = 255;
    }
  }
}

// Java (int) cast of a double: truncation toward zero, NaN -> 0, saturating.
export function toInt(x) {
  if (x !== x) return 0;
  if (x >= 2147483647) return 2147483647;
  if (x <= -2147483648) return -2147483648;
  return Math.trunc(x) || 0;
}
const toIntF = (x) => toInt(x); // (int) of a float value (already fround-ed)

// java.awt.Color.RGBtoHSB
export function RGBtoHSB(r, g, b, hsbvals = [0, 0, 0]) {
  let hue, saturation, brightness;
  let cmax = (r > g) ? r : g; if (b > cmax) cmax = b;
  let cmin = (r < g) ? r : g; if (b < cmin) cmin = b;
  brightness = f(cmax / 255.0);
  if (cmax !== 0) saturation = f(f(cmax - cmin) / f(cmax));
  else saturation = 0;
  if (saturation === 0) hue = 0;
  else {
    const redc = f(f(cmax - r) / f(cmax - cmin));
    const greenc = f(f(cmax - g) / f(cmax - cmin));
    const bluec = f(f(cmax - b) / f(cmax - cmin));
    if (r === cmax) hue = f(bluec - greenc);
    else if (g === cmax) hue = f(f(2.0 + redc) - bluec);
    else hue = f(f(4.0 + greenc) - redc);
    hue = f(hue / 6.0);
    if (hue < 0) hue = f(hue + 1.0);
  }
  hsbvals[0] = hue; hsbvals[1] = saturation; hsbvals[2] = brightness;
  return hsbvals;
}

// java.awt.Color.HSBtoRGB -> 0xAARRGGBB (as signed int, like Java)
export function HSBtoRGB(hue, saturation, brightness) {
  let r = 0, g = 0, b = 0;
  if (saturation === 0) {
    r = g = b = toIntF(f(f(brightness * 255.0) + 0.5));
  } else {
    const h = f(f(hue - f(Math.floor(hue))) * 6.0);
    const fr = f(h - f(Math.floor(h)));
    const p = f(brightness * f(1.0 - saturation));
    const q = f(brightness * f(1.0 - f(saturation * fr)));
    const t = f(brightness * f(1.0 - f(saturation * f(1.0 - fr))));
    const c = (v) => toIntF(f(f(v * 255.0) + 0.5));
    switch (toIntF(h)) {
      case 0: r = c(brightness); g = c(t); b = c(p); break;
      case 1: r = c(q); g = c(brightness); b = c(p); break;
      case 2: r = c(p); g = c(brightness); b = c(t); break;
      case 3: r = c(p); g = c(q); b = c(brightness); break;
      case 4: r = c(t); g = c(p); b = c(brightness); break;
      case 5: r = c(brightness); g = c(p); b = c(q); break;
    }
  }
  return (0xff000000 | (r << 16) | (g << 8) | (b << 0)) | 0;
}

export class Color {
  constructor(r, g, b, a = 255) { this.r = r; this.g = g; this.b = b; this.a = a; }
  static fromRGB(rgb) { return new Color((rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255); }
  getRed() { return this.r; }
  getGreen() { return this.g; }
  getBlue() { return this.b; }
}

// java.awt.Font style constants
export const Font = { PLAIN: 0, BOLD: 1, ITALIC: 2 };

// "" + (float)v : Java Float.toString for the integer-valued floats used here
export function floatToString(v) { return Number.isInteger(v) ? v + '.0' : String(v); }
