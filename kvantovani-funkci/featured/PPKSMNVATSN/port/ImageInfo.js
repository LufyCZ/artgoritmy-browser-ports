import { Parser } from './Expressions/Parser.js';
import { ColorStop } from './ColorStop.js';
import { DotNetError, parseDouble, parseInt32, formatDouble, trimDotNet } from './Numeric.js';

export const CoordinateSystem = ['Cartesian', 'Polar', 'CircularInversion'];

// StreamReader detects UTF-8, UTF-16 and UTF-32 BOMs; otherwise it reads UTF-8.
export function decodeConfigText(buffer) {
  const bytes = new Uint8Array(buffer);
  const little32 = bytes[0] === 255 && bytes[1] === 254 && bytes[2] === 0 && bytes[3] === 0;
  const big32 = bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 254 && bytes[3] === 255;
  if (little32 || big32) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let text = '';
    for (let i = 4; i < bytes.length; i += 4) {
      const code = i + 4 <= bytes.length ? view.getUint32(i, little32) : 0xfffd;
      text += String.fromCodePoint(code > 0x10ffff || code >= 0xd800 && code <= 0xdfff ? 0xfffd : code);
    }
    return text;
  }
  const encoding = bytes[0] === 255 && bytes[1] === 254 ? 'utf-16le' : bytes[0] === 254 && bytes[1] === 255 ? 'utf-16be' : 'utf-8';
  return new TextDecoder(encoding).decode(bytes);
}

export class ImageInfo {
  constructor(properties) { Object.assign(this, properties); }
  static Parse(text) {
    const lines = text ? text.split(/\r\n|\n|\r/) : [];
    if (lines.at(-1) === '') lines.pop(); // ReadLine does not invent an empty line after the final newline.
    let index = 0;
    const line = () => index < lines.length ? lines[index++] : null;
    let system = line();
    if (system == null) throw new DotNetError('ArgumentNullException', 'Value cannot be null.\nParameter name: value');
    system = trimDotNet(system);
    if (!system) throw new DotNetError('ArgumentException', 'Must specify valid information for parsing in the string.');
    if (!CoordinateSystem.includes(system)) {
      if (/^[+-]?\d+$/.test(system)) { const n = parseInt32(system); system = CoordinateSystem[n] ?? n; }
      else if (system.split(',').every(s => CoordinateSystem.includes(trimDotNet(s)))) {
        const n = system.split(',').reduce((n, s) => n | CoordinateSystem.indexOf(trimDotNet(s)), 0);
        system = CoordinateSystem[n] ?? n;
      } else throw new DotNetError('ArgumentException', `Requested value '${system}' was not found.`);
    }
    const info = new ImageInfo({ Width: 0, Height: 0, CoordinateSystem: system });
    for (const key of ['CircleRadius', 'DomainLeft', 'DomainTop', 'DomainWidth', 'DomainHeight', 'RangeStart', 'RangeEnd']) info[key] = parseDouble(line());
    const stops = line();
    if (stops == null) throw new DotNetError('NullReferenceException', 'Object reference not set to an instance of an object.');
    info.GradientStops = stops.split(';').map(ColorStop.Parse);
    const expression = line();
    if (expression == null) throw new DotNetError('NullReferenceException', 'Object reference not set to an instance of an object.');
    info.Expression = Parser.Parse(expression);
    return info;
  }
  toString() {
    return [this.CoordinateSystem, ...['CircleRadius', 'DomainLeft', 'DomainTop', 'DomainWidth', 'DomainHeight', 'RangeStart', 'RangeEnd'].map(k => formatDouble(this[k])), this.GradientStops.join(';'), this.Expression.toString()].join('\r\n') + '\r\n';
  }
}
