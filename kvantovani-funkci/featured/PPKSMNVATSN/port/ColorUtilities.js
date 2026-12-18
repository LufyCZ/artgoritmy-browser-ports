import { byteCast } from './Numeric.js';

export function ConvertRgbToHsv(r, b, g) {
  let h = 0;
  const min = Math.min(Math.min(r, g), b), max = Math.max(Math.max(r, g), b), delta = max - min;
  const s = max !== 0 ? delta / max : 0;
  if (s !== 0) {
    if (r === max) h = (g - b) / delta;
    else if (g === max) h = 2 + (b - r) / delta;
    else if (b === max) h = 4 + (r - g) / delta;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { H: h, S: s, V: max / 255 };
}

export function ConvertHsvToRgb(h, s, v) {
  let r = 0, g = 0, b = 0;
  if (s === 0) r = g = b = v;
  else {
    h = h !== 360 ? h / 60 : 0;
    const sector = Math.trunc(h), fraction = h - sector;
    const p = v * (1 - s), q = v * (1 - s * fraction), t = v * (1 - s * (1 - fraction));
    switch (sector) {
      case 0: r = v; g = t; b = p; break;
      case 1: r = q; g = v; b = p; break;
      case 2: r = p; g = v; b = t; break;
      case 3: r = p; g = q; b = v; break;
      case 4: r = t; g = p; b = v; break;
      default: r = v; g = p; b = q;
    }
  }
  return [byteCast(r * 255), byteCast(g * 255), byteCast(b * 255), 255];
}

export function GenerateHsvSpectrum() {
  const colors = [];
  for (let i = 0; i < 29; i++) colors.push(ConvertHsvToRgb(i * 12, 1, 1));
  colors.push(ConvertHsvToRgb(0, 1, 1));
  return colors;
}
