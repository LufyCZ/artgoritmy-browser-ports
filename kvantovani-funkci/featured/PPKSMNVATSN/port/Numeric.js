export class DotNetError extends Error {
  constructor(name = 'FormatException', message = 'Input string was not in a correct format.') {
    super(message); this.name = name;
  }
}

export function trimDotNet(text) {
  // Framework 4's Unicode whitespace table includes NEL/180E and excludes FEFF.
  return text.replace(/^[\u0009-\u000d\u0020\u0085\u00a0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+|[\u0009-\u000d\u0020\u0085\u00a0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+$/g, '');
}

export function parseDouble(text, anyStyle = false, currencySymbol = '¤', infinitySymbol = 'Infinity') {
  if (text == null) throw new DotNetError('ArgumentNullException', 'Value cannot be null.\nParameter name: s');
  let i = 0, negative = false, sign = false, currency = false, parentheses = false;
  const white = c => c !== undefined && /[\x09-\x0d ]/.test(c);
  // NumberStyles.Float | AllowThousands, or Any for DoubleRangeConverter only.
  while (i < text.length) {
    const c = text[i];
    if (white(c) && (!sign || currency)) i++;
    else if (!sign && (c === '+' || c === '-')) { sign = true; negative = c === '-'; i++; }
    else if (anyStyle && !sign && c === '(') { sign = true; negative = true; parentheses = true; i++; }
    else if (anyStyle && !currency && c === currencySymbol) { currency = true; i++; }
    else break;
  }
  const start = i;
  let digits = false, decimal = false;
  while (i < text.length) {
    const c = text[i];
    if (/[0-9]/.test(c)) { digits = true; i++; }
    else if (!decimal && c === '.') { decimal = true; i++; }
    else if (digits && !decimal && c === ',') i++;
    else break;
  }
  if (digits && /[eE]/.test(text[i] ?? '')) {
    const exponent = i++;
    if (text[i] === '+' || text[i] === '-') i++;
    const firstDigit = i;
    while (i < text.length && /[0-9]/.test(text[i])) i++;
    if (i === firstDigit) i = exponent;
  }
  const end = i;
  while (i < text.length) {
    const c = text[i];
    if (white(c)) i++;
    else if (anyStyle && !sign && (c === '+' || c === '-')) { sign = true; negative = c === '-'; i++; }
    else if (parentheses && c === ')') { parentheses = false; i++; }
    else if (anyStyle && !currency && c === currencySymbol) { currency = true; i++; }
    else break;
  }
  if (!digits || parentheses || !/^\0*$/.test(text.slice(i))) {
    const symbol = trimDotNet(text);
    if (symbol === 'NaN') return NaN;
    if (symbol === infinitySymbol) return Infinity;
    if (symbol === '-' + infinitySymbol) return -Infinity;
    throw new DotNetError();
  }
  const value = Number((negative ? '-' : '') + text.slice(start, end).replaceAll(',', ''));
  if (!Number.isFinite(value)) throw new DotNetError('OverflowException', 'Value was either too large or too small for a Double.');
  return value;
}

export function parseInt32(text) {
  if (text == null) throw new DotNetError('ArgumentNullException', 'Value cannot be null.\nParameter name: s');
  if (!/^[\x09-\x0d ]*[+-]?\d+[\x09-\x0d ]*\0*$/.test(text)) throw new DotNetError();
  const value = Number(text.replace(/\0+$/, ''));
  if (value < -2147483648 || value > 2147483647) throw new DotNetError('OverflowException', 'Value was either too large or too small for an Int32.');
  return value | 0;
}

export function byteCast(value) {
  // Unchecked CLR/x86 double -> int -> byte, including non-finite values.
  return (value >= -2147483648 && value < 2147483648 ? Math.trunc(value) : -2147483648) & 255;
}

export function roundEven(value) {
  const floor = Math.floor(value), fraction = value - floor;
  const rounded = fraction === 0.5 ? (floor % 2 === 0 ? floor : floor + 1) : Math.round(value);
  return rounded === 0 && value < 0 ? -0 : rounded;
}

export function formatDouble(value) {
  return formatNumber(value, 10, 0);
}

export function formatFixed(value) {
  return formatNumber(value, 2, 2);
}

export function formatGeneral(value) {
  if (!Number.isFinite(value)) return String(value);
  if (value === 0) return '0';
  const [mantissa, exponent] = value.toExponential(14).split('e');
  const power = Number(exponent);
  if (power < -4 || power >= 15) return mantissa.replace(/\.?0+$/, '') + 'E' + (power < 0 ? '-' : '+') + String(Math.abs(power)).padStart(2, '0');
  return Number(value.toPrecision(15)).toString();
}

function formatNumber(value, places, minimum) {
  if (!Number.isFinite(value)) return String(value);
  // Framework 4 custom numeric formatting first uses 15 significant decimal digits.
  const negative = value < 0;
  const [mantissa, exponent = '0'] = Math.abs(value).toPrecision(15).split('e');
  const decimals = (mantissa.split('.')[1] || '').length;
  let digits = BigInt(mantissa.replace('.', ''));
  const shift = Number(exponent) - decimals + places;
  if (shift >= 0) digits *= 10n ** BigInt(shift);
  else {
    const divisor = 10n ** BigInt(-shift);
    digits = (digits + divisor / 2n) / divisor;
  }
  let text = digits.toString().padStart(places + 1, '0');
  text = text.slice(0, -places) + '.' + text.slice(-places);
  if (!minimum) text = text.replace(/0+$/, '').replace(/\.$/, '');
  return (negative && digits !== 0n ? '-' : '') + text;
}
