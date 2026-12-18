export const RESOLUTIONS = ['1920x1080', '3840x2160', '2560x1440', '1600x900', '1366x768', '1280x720', '1024x768', '800x600', '320x200', '200x200', '400x400', '600x600', '1200x1200', '1600x1600', '2000x2000', '2600x2600', '3200x3200'];
export const fields = {
  Input: 'input', ColorStart: 'color_start', ColorEnd: 'color_end',
  CoordPolarAddX: 'coord_polar_add_x', CoordPolarAddY: 'coord_polar_add_y',
  CoordCircularAddX: 'coord_circular_add_x', CoordCircularAddY: 'coord_circular_add_y',
  CoordLeft: 'coord_left', CoordTop: 'coord_top', CoordRight: 'coord_right', CoordBottom: 'coord_bottom',
  CoordCursorX: 'coord_cursor_x', CoordCursorY: 'coord_cursor_y', RandomSeed: 'random_seed',
  TemporalStart: 'temporal_start', TemporalEnd: 'temporal_end', TemporalCurrent: 'temporal_current',
  TemporalPeriod: 'temporal_period', TemporalFps: 'temporal_fps', ExportResolution: 'export_resolution',
  ExportSupersampling: 'export_supersampling', TemporalAnimate: 'temporal_animate',
};
export const radioFields = {
  ColorStyle: ['color_linear', 'color_nearest'], CoordStyle: ['coord_cartesian', 'coord_polar', 'coord_circular'],
  TemporalStyle: ['temporal_linear', 'temporal_periodic'], FunctionStyle: ['function_simple', 'function_orbit', 'function_advanced'],
};
export function escapeString(s) { return String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t').replace(/^ +/, s => '\\s'.repeat(s.length)); }
export function formatNumber(value, precision = 17) {
  if (!Number.isFinite(value)) return Number.isNaN(value) ? 'nan' : value < 0 ? '-inf' : 'inf';
  if (Object.is(value, -0)) return '-0';
  const [mantissa, exponentText] = value.toExponential(precision - 1).split('e');
  const exponent = +exponentText;
  if (exponent >= -4 && exponent < precision) return value.toFixed(Math.max(0, precision - 1 - exponent)).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  return mantissa.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') + 'e' + (exponent < 0 ? '-' : '+') + String(Math.abs(exponent)).padStart(2, '0');
}
// Separate GKeyFile failures from application/runtime errors. The native
// menu catches these through its generic exception path.
export class KeyFileError extends Error {}

function hexDouble(text) {
  const match = /^([+-]?)0x([\da-f]*)(?:\.([\da-f]*))?(?:p([+-]?\d+))?$/i.exec(text);
  if (!match || !(match[2] || match[3])) return undefined;
  const [, sign, whole, fraction = '', exponent = '0'] = match;
  const digits = (whole + fraction).replace(/^0+/, '');
  const negative = sign === '-';
  if (!digits) return negative ? -0 : 0;
  let number = BigInt('0x' + digits);
  const power = Number(exponent) - 4 * fraction.length;
  const bits = number.toString(2).length;
  // Round once, in the integer domain, to avoid losing the sticky bits of
  // a long mantissa or double rounding when the result is subnormal.
  const shift = Math.max(0, bits - 53, -1074 - power);
  if (shift > bits) return negative ? -0 : 0;
  if (shift) {
    const discard = BigInt(shift);
    const kept = number >> discard;
    const tail = number - (kept << discard);
    const half = 1n << (discard - 1n);
    number = kept + BigInt(tail > half || (tail === half && (kept & 1n) !== 0n));
  }
  const value = Number(number) * 2 ** (power + shift);
  return negative ? -value : value;
}

export function unescapeString(s, list = false) {
  if ((s.match(/\\+$/)?.[0].length || 0) % 2) throw new KeyFileError('Key file contains key which has a value that cannot be interpreted.');
  return s.replace(/\\(.)/g, (_, c) => {
    if (c === ';' && list) return ';';
    const escapes = {n: '\n', r: '\r', t: '\t', s: ' ', '\\': '\\'};
    if (!(c in escapes)) throw new KeyFileError('Key file contains key which has a value that cannot be interpreted.');
    return escapes[c];
  });
}
export class KeyFile {
  constructor(text) {
    this.groups = Object.create(null); let group;
    for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
      if (!line.trim() || /^\s*#/.test(line)) continue;
      const g = line.match(/^\s*\[([^\]]+)\]\s*$/);
      if (g) { group = this.groups[g[1]] ??= Object.create(null); continue; }
      if (!group) throw new KeyFileError('Key file does not start with a group');
      const kv = line.match(/^\s*([^=\s][^=]*?)\s*=\s*(.*)$/);
      if (!kv) throw new KeyFileError(`Key file contains line “${line}” which is not a key-value pair, group, or comment`);
      group[kv[1]] = kv[2];
    }
  }
  raw(group, key) {
    if (!this.groups[group]) throw new KeyFileError(`Key file does not have group “${group}”`);
    if (!(key in this.groups[group])) throw new KeyFileError(`Key file does not have key “${key}” in group “${group}”`);
    return this.groups[group][key];
  }
  string(group, key) { return unescapeString(this.raw(group, key)); }
  number(group, key, integer = false) {
    const text = this.raw(group, key).trim();
    if (!integer && /^[+-]?0x/i.test(text)) {
      const value = hexDouble(text);
      if (value !== undefined) return value;
    }
    if (!(integer ? /^[+-]?\d+$/ : /^[+-]?(?:(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|inf(?:inity)?|nan)$/i).test(text))
      throw new KeyFileError(`Key file contains key “${key}” in group “${group}” which has a value that cannot be interpreted.`);
    if (/^[+-]?inf/i.test(text)) return text.startsWith('-') ? -Infinity : Infinity;
    const value = Number(text);
    if (integer && (value < -2147483648 || value > 2147483647)) throw new KeyFileError(`Value “${text}” cannot be interpreted as a number.`);
    return value;
  }
  boolean(group, key) {
    const text = this.raw(group, key).trim();
    if (!['true', 'false', '1', '0'].includes(text)) throw new KeyFileError(`Key file contains key “${key}” which has a value that cannot be interpreted.`);
    return text === 'true' || text === '1';
  }
  list(group, key) {
    const result = []; let current = '';
    const raw = this.raw(group, key);
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] === '\\' && i + 1 < raw.length) current += raw[i] + raw[++i];
      else if (raw[i] === ';') { result.push(unescapeString(current, true)); current = ''; }
      else current += raw[i];
    }
    if (current) result.push(unescapeString(current, true));
    return result;
  }
}
