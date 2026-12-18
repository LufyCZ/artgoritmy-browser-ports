import { DotNetError, parseDouble, formatDouble } from './Numeric.js';

export function colorString(color) {
  return '#' + [color[3] ?? 255, ...color.slice(0, 3)].map(v => v.toString(16).padStart(2, '0').toUpperCase()).join('');
}
export class ColorStop {
  constructor(value, color) { this.Value = value; this.Color = color; }
  toString() { return colorString(this.Color) + ' ' + formatDouble(this.Value); }
  static Parse(value) {
    const parts = value.split(' '), color = [];
    for (const start of [3, 5, 7]) {
      if (parts[0].length < start + 2) throw new DotNetError('ArgumentOutOfRangeException', 'Index and length must refer to a location within the string.\nParameter name: length');
      const hex = parts[0].slice(start, start + 2).replace(/^[\x09-\x0d ]+|[\x09-\x0d ]+$/g, '');
      if (!/^[0-9a-f]{1,2}$/i.test(hex)) throw new DotNetError();
      color.push(Number.parseInt(hex, 16));
    }
    if (parts.length < 2) throw new DotNetError('IndexOutOfRangeException', 'Index was outside the bounds of the array.');
    return new ColorStop(parseDouble(parts[1]), [...color, 255]);
  }
}
