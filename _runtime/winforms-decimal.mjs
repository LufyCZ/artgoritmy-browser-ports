const escapeRegex = token => token.replace(/[.*+?^{}$()|[\]\\]/g, '\\$&');
const white = '[\\t\\n\\v\\f\\r ]*';

export function numberFormat(locale) {
  const intl = new Intl.NumberFormat(locale, {numberingSystem:'latn', signDisplay:'always'});
  const positive = intl.formatToParts(12345.6);
  const decimal = positive.find(part => part.type === 'decimal').value;
  const group = positive.find(part => part.type === 'group')?.value;
  const plus = positive.find(part => part.type === 'plusSign').value;
  const minus = intl.formatToParts(-1).find(part => part.type === 'minusSign').value;
  const sign = '(' + escapeRegex(plus) + '|' + escapeRegex(minus) + ')?';
  // Framework MatchChars also accepts an ordinary space for an NBSP separator.
  const grouping = group === '\u00a0' ? '[ \u00a0]' : group && escapeRegex(group);
  const whole = grouping && group !== decimal ? '[0-9](?:[0-9]|' + grouping + ')*' : '[0-9]+';
  const mantissa = '(' + whole + ')?(?:' + escapeRegex(decimal) + '([0-9]*))?';
  const end = white + '\\x00*(?![\\s\\S])';
  return {
    decimal, group, minus,
    integer: new RegExp('^' + white + sign + '([0-9]+)' + end),
    number: new RegExp('^' + white + sign + mantissa + white + sign + end),
    float: new RegExp('^' + white + sign + mantissa + '(?:[eE]' + sign + '([0-9]+))?' + end),
  };
}

export const czechNumberFormat = numberFormat('cs-CZ');

const maxMantissa = (1n << 96n) - 1n;
function storeDecimal(mantissa, scale) {
  const negative = mantissa < 0n;
  const original = negative ? -mantissa : mantissa;
  for (let digits = Math.min(scale, 28); digits >= 0; digits--) {
    const divisor = 10n ** BigInt(scale - digits);
    let m = original / divisor;
    const remainder = original % divisor;
    if (remainder * 2n > divisor || (remainder * 2n === divisor && m % 2n)) m++;
    if (m <= maxMantissa) return new Decimal(negative ? -m : m, digits);
  }
  return null;
}

// Keep the decimal mantissa and scale independently, as in System.Decimal.
export class Decimal {
  constructor(m, s = 0) { this.m = BigInt(m); this.s = s; }
  static fromInt(n) { return new Decimal(n, 0); }
  static align(a, b) {
    const s = Math.max(a.s, b.s);
    return [a.m * 10n ** BigInt(s - a.s), b.m * 10n ** BigInt(s - b.s), s];
  }
  static cmp(a, b) { const [x, y] = Decimal.align(a, b); return x < y ? -1 : (x > y ? 1 : 0); }
  add(b) {
    const [x, y, s] = Decimal.align(this, b);
    const sum = storeDecimal(x + y, s);
    if (!sum) throw new RangeError('Value was either too large or too small for a Decimal.');
    return sum;
  }
  trunc() { return Number(this.m / 10n ** BigInt(this.s)); }
  toDouble() {
    const m = this.m < 0n ? -this.m : this.m;
    const value = (Number(m & ((1n << 64n)-1n)) + Number(m >> 64n)*18446744073709551616) / Math.pow(10, this.s);
    return this.m < 0n ? -value : value;
  }
  toString(format = czechNumberFormat) {
    const neg = this.m < 0n;
    let d = (neg ? -this.m : this.m).toString();
    if (this.s > 0) {
      d = d.padStart(this.s + 1, '0');
      d = d.slice(0, d.length - this.s) + format.decimal + d.slice(d.length - this.s);
    }
    return (neg ? format.minus : '') + d;
  }
  // ToString("F<n>") : round half away from zero
  toFixed(n, format = czechNumberFormat) {
    let m = this.m, s = this.s;
    if (s > n) {
      const div = 10n ** BigInt(s - n), neg = m < 0n, a = neg ? -m : m;
      let q = a / div; if ((a % div) * 2n >= div) q += 1n;
      m = neg ? -q : q; s = n;
    } else { m = m * 10n ** BigInt(n - s); s = n; }
    return new Decimal(m, s).toString(format);
  }
  // Decimal.Parse with NumberStyles.Number.
  static parse(str, format = czechNumberFormat) {
    // Framework NumberStyles.Number permits loose thousands grouping and a trailing sign.
    const m = format.number.exec(str);
    if (!m || (!m[2] && !m[3]) || (m[1] && m[4])) return null;
    const neg = (m[1] || m[4]) === format.minus;
    const ip = m[2]?.replace(/[^0-9]/g, '') || '0', fp = m[3] || '';
    const original = BigInt(ip+fp);
    return storeDecimal(neg ? -original : original, fp.length);
  }
}
// Int32.Parse with NumberStyles.Integer.
export function int32Parse(str, format = czechNumberFormat) {
  const m = format.integer.exec(str);
  if (!m) return null;
  const v = BigInt((m[1] === format.minus ? '-' : '') + m[2]);
  if (v < -2147483648n || v > 2147483647n) return null;
  return Number(v);
}
// Double.Parse with NumberStyles.Float | NumberStyles.AllowThousands for zoom.
export function doubleParse(str, format = czechNumberFormat) {
  const m = format.float.exec(str);
  if (!m || (!m[2] && !m[3])) return null;
  const sign = m[1] === format.minus ? '-' : '';
  const whole = m[2]?.replace(/[^0-9]/g, '') || '0';
  const fraction = m[3] || '';
  const exponent = (m[4] === format.minus ? '-' : '') + (m[5] || '0');
  const value = Number(sign + whole + '.' + fraction + 'e' + exponent);
  return Number.isFinite(value) ? value : null;
}
