// Java 5 primitives used by the original sources.
export const f = Math.fround;
export const idiv = (a, b) => Math.trunc(a / b) | 0;
export const iadd = (a, b) => (a + b) | 0;
export const isub = (a, b) => (a - b) | 0;
export const imul = Math.imul;
export class JavaException extends Error {
  constructor(type, message = '') { super(message); this.name = `java.lang.${type}`; }
}
let seedUniquifier = 8682522807148012n;
export class Random {
  constructor(seed) {
    if (seed === undefined) {
      const nanos = BigInt(Math.trunc((globalThis.performance?.now() ?? Date.now()) * 1e6));
      seed = ++seedUniquifier + nanos;
    }
    this.seed = (BigInt(seed) ^ 0x5deece66dn) & ((1n << 48n) - 1n);
  }
  next(bits) {
    this.seed = (this.seed * 0x5deece66dn + 11n) & ((1n << 48n) - 1n);
    return Number(this.seed >> BigInt(48 - bits));
  }
  nextInt(bound) {
    if (bound === undefined) return this.next(32) | 0;
    bound |= 0;
    if (bound <= 0) throw new JavaException('IllegalArgumentException', 'n must be positive');
    if ((bound & -bound) === bound) return Number((BigInt(bound) * BigInt(this.next(31))) >> 31n);
    let bits, val;
    do { bits = this.next(31); val = bits % bound; } while (((bits - val + bound - 1) | 0) < 0);
    return val;
  }
  nextFloat() { return this.next(24) / 16777216; }
}
// Java 8 Integer.parseInt uses Character.digit(char, 10), not the
// browser's current Unicode database or the older Java 1.5 digit table.
const decimalStarts8 = [
  0x0030,0x0660,0x06f0,0x07c0,0x0966,0x09e6,0x0a66,0x0ae6,0x0b66,
  0x0be6,0x0c66,0x0ce6,0x0d66,0x0e50,0x0ed0,0x0f20,0x1040,0x1090,
  0x17e0,0x1810,0x1946,0x19d0,0x1a80,0x1a90,0x1b50,0x1bb0,0x1c40,
  0x1c50,0xa620,0xa8d0,0xa900,0xa9d0,0xaa50,0xabf0,0xff10,
];
export function parseIntJava(s) {
  const digits = s.replace(/[^+\-0-9]/g, ch => {
    const code = ch.charCodeAt(0), zero = decimalStarts8.find(z => code >= z && code < z+10);
    return zero === undefined ? ch : String(code-zero);
  });
  if (!/^[+-]?\d+$/.test(digits)) throw new JavaException('NumberFormatException', `For input string: "${s}"`);
  const n = Number(digits);
  if (n < -2147483648 || n > 2147483647) throw new JavaException('NumberFormatException', `For input string: "${s}"`);
  return n | 0;
}
export function parseFloatJava(s) {
  s = s.replace(/^[\x00-\x20]+|[\x00-\x20]+$/g, '');
  if (/^[+-]?(NaN|Infinity)$/.test(s)) return f(Number(s.replace(/^\+/, '')));
  const dec = /^[+-]?(?:(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)[fFdD]?$/;
  const hex = /^([+-]?)0[xX]((?:[\da-fA-F]+\.?[\da-fA-F]*|\.[\da-fA-F]+))[pP]([+-]?\d+)[fFdD]?$/;
  if (dec.test(s)) {
    const negative = s[0] === '-';
    const parts = s.replace(/[fFdD]$/, '').replace(/^[+-]/, '').split(/[eE]/);
    const [whole, fraction = ''] = parts[0].split('.');
    const digits = (whole + fraction).replace(/^0+/, '');
    if (!digits) return negative ? -0 : 0;
    const scale = BigInt(parts[1] || '0') - BigInt(fraction.length);
    const magnitude = BigInt(digits.length) + scale;
    if (magnitude > 40n) return negative ? -Infinity : Infinity;
    if (magnitude < -50n) return negative ? -0 : 0;
    return rationalToFloat(BigInt(digits) * 10n ** (scale > 0n ? scale : 0n), 10n ** (scale < 0n ? -scale : 0n), negative);
  }
  const m = hex.exec(s);
  if (m) {
    const [whole, frac = ''] = m[2].split('.');
    const mantissa = BigInt('0x'+(whole+frac)), shift = BigInt(m[3])-BigInt(frac.length*4);
    if (mantissa === 0n) return m[1] === '-' ? -0 : 0;
    const magnitude = BigInt(mantissa.toString(2).length)+shift;
    if (magnitude > 130n) return m[1] === '-' ? -Infinity : Infinity;
    if (magnitude < -151n) return m[1] === '-' ? -0 : 0;
    return rationalToFloat(mantissa << (shift>0n?shift:0n),1n << (shift<0n?-shift:0n),m[1]==='-');
  }
  throw new JavaException('NumberFormatException', `For input string: "${s}"`);
}
function rationalToFloat(n, d, negative) {
  let exponent = n.toString(2).length - d.toString(2).length;
  if (exponent >= 0 ? n < (d << BigInt(exponent)) : (n << BigInt(-exponent)) < d) exponent--;
  const shift = exponent < -126 ? 149 : 23-exponent;
  const nn = n << BigInt(Math.max(0,shift)), dd = d << BigInt(Math.max(0,-shift));
  let mantissa = nn/dd;
  const twice = (nn%dd)*2n;
  if (twice > dd || (twice === dd && mantissa%2n !== 0n)) mantissa++;
  if (mantissa >= 16777216n) { exponent++; mantissa >>= 1n; }
  if (exponent > 127) return negative ? -Infinity : Infinity;
  const bits = exponent < -126 ? Number(mantissa) : ((exponent+127)<<23) | Number(mantissa-8388608n);
  const view = new DataView(new ArrayBuffer(4));
  view.setUint32(0, bits | (negative ? 0x80000000 : 0));
  return view.getFloat32(0);
}
export function splitJava(s) {
  const a = s.split(' ');
  if (s !== '') while (a.at(-1) === '') a.pop();
  return a;
}
const decimalBits = new DataView(new ArrayBuffer(8));
const bitLength = value => value.toString(2).length;
const binaryScale = (base, shift) => base << BigInt(shift);
const five = Array.from({length: 28}, (_, i) => 5n ** BigInt(i));
const fiveBits = power => power === 0 ? 0 : power < 27 ? bitLength(five[power]) : power*3;
const timesPowerOfFive = (power, shift) => binaryScale(five[power] ?? 5n ** BigInt(power), shift);

function formatDecimal(digits, exponent, negative) {
  let text;
  if (exponent < -3 || exponent >= 7) {
    text = digits[0]+'.'+(digits.slice(1)||'0')+'E'+exponent;
  } else {
    const point = exponent+1;
    text = point <= 0 ? '0.'+'0'.repeat(-point)+digits
      : point >= digits.length ? digits.padEnd(point,'0')+'.0'
      : digits.slice(0,point)+'.'+digits.slice(point);
  }
  return (negative ? '-' : '') + text;
}

function java8Decimal(value, asFloat) {
  if (!Number.isFinite(value)) return String(value);
  if (value === 0) return Object.is(value, -0) ? '-0.0' : '0.0';
  const negative = value < 0;
  const magnitude = Math.abs(value);
  const fractionWidth = asFloat ? 23 : 52;
  const exponentBias = asFloat ? 127 : 1023;
  let bits;
  if (asFloat) {
    decimalBits.setFloat32(0, magnitude);
    bits = BigInt(decimalBits.getUint32(0));
  } else {
    decimalBits.setFloat64(0, magnitude);
    bits = decimalBits.getBigUint64(0);
  }
  const hidden = 1n << BigInt(fractionWidth);
  const field = Number(bits >> BigInt(fractionWidth));
  const significand = (bits & (hidden-1n)) | (field ? hidden : 0n);
  const binary = significand.toString(2);
  const precision = binary.length;
  const exponent = field ? field-exponentBias : precision-exponentBias-fractionWidth;
  const trimmed = binary.replace(/0+$/, '');
  const mantissaBits = trimmed.length;
  const oddMantissa = BigInt('0b'+trimmed);
  const tinyBits = Math.max(0, mantissaBits-exponent-1);

  // The legacy integer path rounds insignificant decimal places even when a
  // shorter round-tripping string exists. Its precision is 24/53, not the
  // number of nonzero mantissa bits.
  if (!tinyBits && exponent <= 62) {
    const insignificant = Math.max(0, Math.floor((exponent-precision-1)*Math.LOG10E*Math.LN2));
    const unit = 10n ** BigInt(insignificant);
    const decimal = ((BigInt(magnitude)+unit/2n)/unit).toString();
    return formatDecimal(decimal.replace(/0+$/,''), decimal.length+insignificant-1, negative);
  }

  // Set up the scaled value B/S and the rounding margin M/S. Java 8's
  // decimal exponent estimate also decides which integer lane is used.
  const normalized = Number(significand)/2**(precision-1);
  let e10 = Math.floor((normalized-1.5)*0.289529654+0.176091259+exponent*0.301029995663981);
  const b5 = Math.max(0, -e10), s5 = Math.max(0, e10);
  let b2 = b5+tinyBits+exponent, s2 = s5+tinyBits;
  let m2 = b2-precision;
  b2 -= mantissaBits-1;
  const common = Math.min(b2,s2);
  b2 -= common;
  s2 -= common;
  m2 -= common+(mantissaBits===1 ? 1 : 0);
  if (m2 < 0) { b2 -= m2; s2 -= m2; m2 = 0; }

  const numeratorBits = mantissaBits+b2+fiveBits(b5);
  const denominatorBits = s2+1+fiveBits(s5+1);
  const lane = numeratorBits < 32 && denominatorBits < 32 ? 32
    : numeratorBits < 64 && denominatorBits < 64 ? 64 : 0;
  const wrap = x => lane ? BigInt.asIntN(lane,x) : x;
  let b = oddMantissa*timesPowerOfFive(b5,b2);
  const s = timesPowerOfFive(s5,s2), tenS = 10n*s;
  let margin = timesPowerOfFive(b5,m2);
  let low, high;
  function nextDigit(first) {
    const digit = b/s;
    b = 10n*(b%s);
    margin = wrap(10n*margin);
    if (!first && lane && margin <= 0n) {
      // The signed 32/64-bit Java loop stops when its margin overflows.
      low = high = true;
    } else {
      low = b < margin;
      high = lane ? wrap(b+margin) > tenS : b+margin >= tenS;
    }
    return digit;
  }

  const first = nextDigit(true);
  let digits = first === 0n && !high ? '' : String(first);
  if (!digits) e10--;
  if (e10 < -3 || e10 >= 8) low = high = false;
  while (!low && !high) digits += nextDigit(false);
  const midpoint = wrap(2n*b-tenS);
  if (high && (!low || midpoint > 0n || (midpoint === 0n && Number(digits.at(-1))%2))) {
    const rounded = (BigInt(digits)+1n).toString();
    if (rounded.length > digits.length) e10++;
    digits = rounded.slice(0,digits.length);
  }
  return formatDecimal(digits, e10, negative);
}

export const doubleString = n => java8Decimal(n,false);
export const floatString = n => java8Decimal(f(n),true);
export class Color {
  constructor(r, g, b, a = 255) { this.rgb = g === undefined ? (r | 0xff000000) : (a << 24 | r << 16 | g << 8 | b); }
  getRGB() { return this.rgb; }
  getRed() { return (this.rgb >>> 16) & 255; }
  getGreen() { return (this.rgb >>> 8) & 255; }
  getBlue() { return this.rgb & 255; }
  getAlpha() { return this.rgb >>> 24; }
  static fromHex(hex, a = 255) {
    const rgb = Number.parseInt(hex.slice(1), 16);
    return new Color(rgb >>> 16, rgb >>> 8 & 255, rgb & 255, a);
  }
  toHex() { return '#' + (this.rgb & 0xffffff).toString(16).padStart(6, '0'); }
  toCSS() { return this.getAlpha() === 255 ? this.toHex() : `${this.toHex()}${this.getAlpha().toString(16).padStart(2, '0')}`; }
}
Color.WHITE = new Color(-1);
export function HSBtoRGB(hue, saturation, brightness) {
  hue=f(hue); saturation=f(saturation); brightness=f(brightness);
  let r=0,g=0,b=0;
  const channel = v => Math.trunc(f(f(v*255)+0.5));
  if (saturation===0) r=g=b=channel(brightness);
  else {
    const h=f(f(hue-f(Math.floor(hue)))*6), fraction=f(h-f(Math.floor(h)));
    const p=f(brightness*f(1-saturation));
    const q=f(brightness*f(1-f(saturation*fraction)));
    const t=f(brightness*f(1-f(saturation*f(1-fraction))));
    const v=channel(brightness), pp=channel(p), qq=channel(q), tt=channel(t);
    switch(Math.trunc(h)) {
      case 0:r=v;g=tt;b=pp;break;case 1:r=qq;g=v;b=pp;break;case 2:r=pp;g=v;b=tt;break;
      case 3:r=pp;g=qq;b=v;break;case 4:r=tt;g=pp;b=v;break;case 5:r=v;g=pp;b=qq;break;
    }
  }
  return (0xff000000 | r<<16 | g<<8 | b);
}
export function RGBtoHSB(r,g,b) {
  const cmax=Math.max(r,g,b),cmin=Math.min(r,g,b);
  const brightness=f(cmax/255),saturation=cmax!==0?f((cmax-cmin)/cmax):0;
  let hue=0;
  if(saturation!==0) {
    const redc=f((cmax-r)/(cmax-cmin)),greenc=f((cmax-g)/(cmax-cmin)),bluec=f((cmax-b)/(cmax-cmin));
    hue=r===cmax?f(bluec-greenc):g===cmax?f(f(2+redc)-bluec):f(f(4+greenc)-redc);
    hue=f(hue/6);if(hue<0)hue=f(hue+1);
  }
  return [hue,saturation,brightness];
}
