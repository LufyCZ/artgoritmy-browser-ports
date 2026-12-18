// Delphi RTL: 0040347c Random(n), 00403498 Random, 00402ee0 Round.
export class DelphiRandom {
  constructor(seed = 0) { this.seed = seed >>> 0; }
  next() { return this.seed = (Math.imul(this.seed, 134775813) + 1) >>> 0; }
  integer(n) { return Number((BigInt(this.next()) * BigInt(n >>> 0)) >> 32n); }
  real() { return this.next() / 4294967296; }
}

export function round(x) {
  const floor = Math.floor(x), part = x - floor;
  return part < .5 ? floor : part > .5 ? floor + 1 : floor + (floor & 1);
}

// x87 values are signed integer significands times powers of two. Round each
// arithmetic instruction to 64 significant bits, with explicit Double stores.
function quotient(n, d) {
  const q = n / d, r = n % d;
  return q + (r * 2n > d || (r * 2n === d && (q & 1n)) ? 1n : 0n);
}
function binary(n, d = 1n, e = 0) {
  if (!n) return [0n, 0];
  const sign = n < 0n ? -1n : 1n;
  n *= sign;
  let shift = n.toString(2).length - d.toString(2).length;
  if (shift >= 0 ? n < (d << BigInt(shift)) : (n << BigInt(-shift)) < d) shift--;
  const bits = 63 - shift;
  return [sign * (bits >= 0 ? quotient(n << BigInt(bits), d) : quotient(n, d << BigInt(-bits))), e - bits];
}
export const extended = x => {
  if (!Number.isFinite(x)) throw new Error('Invalid floating point operation');
  if (!x) return [0n, 0];
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  const hi = view.getUint32(0), lo = view.getUint32(4), exponent = (hi >>> 20) & 2047;
  return [(hi >>> 31 ? -1n : 1n) * (BigInt(hi & 0xfffff) * 4294967296n + BigInt(lo) + (exponent ? 4503599627370496n : 0n)), (exponent || 1) - 1075];
};
export const add = (a, b) => {
  const e = Math.min(a[1], b[1]);
  return binary((a[0] << BigInt(a[1] - e)) + (b[0] << BigInt(b[1] - e)), 1n, e);
};
export const subtract = (a, b) => add(a, [-b[0], b[1]]);
export const multiply = (a, b) => binary(a[0] * b[0], 1n, a[1] + b[1]);
export const divide = (a, b) => {
  if (!b[0]) throw new Error('Floating point division by zero');
  return binary(b[0] < 0n ? -a[0] : a[0], b[0] < 0n ? -b[0] : b[0], a[1] - b[1]);
};
export const double = a => Number(a[0]) * 2 ** a[1];
export function roundExtended(a) {
  const sign = a[0] < 0n ? -1n : 1n, n = a[0] * sign;
  const value = sign * (a[1] >= 0 ? n << BigInt(a[1]) : quotient(n, 1n << BigInt(-a[1])));
  if (value < -9223372036854775808n || value > 9223372036854775807n) throw new Error('Invalid floating point operation.');
  return Number(BigInt.asIntN(32, value));
}
export function strToInt(text) {
  // 00403690 accepts leading spaces, signed $/x/0x hex, but no trailing spaces.
  const match = /^ *([+-]?)(?:(?:\$|0?x)([\da-f]+)|(\d+))$/i.exec(text);
  if (match) {
    const magnitude = Number.parseInt(match[2] ?? match[3], match[2] ? 16 : 10);
    const value = match[1] === '-' ? -magnitude : magnitude;
    if (match[2] ? magnitude <= 4294967295 : value >= -2147483648 && value <= 2147483647) return value | 0;
  }
  throw new Error(`'${text}' is not a valid integer value.`);
}
// TSpinEdit.GetValue (00469ec8) catches conversion errors and returns MinValue.
export function spinValue(text, min) {
  try { return strToInt(text); } catch { return min; }
}
const decimalPatterns=new Map();
const extendedTen=binary(10n);
const extendedDigits=Array.from({length:10},(_,i)=>binary(BigInt(i)));
// Binary80 exponent bounds after accounting for the 64-bit significand.
const minExtendedExponent=-16445,maxExtendedExponent=16320;
const decimalPowers=new Map();
function decimalPower(exponent) {
  if(!decimalPowers.has(exponent))decimalPowers.set(exponent,binary(10n**BigInt(exponent)));
  return decimalPowers.get(exponent);
}
function overflowsExtended([significand,exponent]) {
  // The arithmetic helpers may return 2^64 at a rounding carry.
  return significand!==0n&&
    (exponent>maxExtendedExponent||(exponent===maxExtendedExponent&&significand===(1n<<64n)));
}
export function strToFloat(text, separator=',') {
  const invalid=()=>new Error(`'${text}' is not a valid floating point value.`);
  if(!decimalPatterns.has(separator)) {
    const digits=String.raw`(\d*)`;
    const decimal=[...separator].map(character=>`\\u{${character.codePointAt(0).toString(16)}}`).join('');
    decimalPatterns.set(separator,new RegExp(`^ *([+-]?)${digits}(?:${decimal}${digits})?(?:[eE]([+-]?\\d*))? *$`,'u'));
  }
  const match=decimalPatterns.get(separator).exec(text);
  // Consuming the separator alone satisfies the original mantissa check.
  if(!match||(!match[2]&&match[3]===undefined))throw invalid();
  // The RTL stops reading an exponent as soon as its magnitude reaches 500.
  // One final digit can take it to 4999. E, E+ and E- mean exponent zero.
  const parsedExponent=Number(match[4])||0;
  if(Math.abs(parsedExponent)>4999)throw invalid();
  const fraction=match[3]??'',exponent=parsedExponent-fraction.length;
  let value=[0n,0];
  // The original multiplies and adds each mantissa digit in x87 Extended.
  // Converting an exact BigInt mantissa at the end can change half-even Round.
  for(const digit of match[2]+fraction){
    value=add(multiply(value,extendedTen),extendedDigits[digit]);
    if(overflowsExtended(value))throw invalid();
  }
  // Delphi scales with three Extended power tables (1, 32 and 512).
  const magnitude=Math.abs(exponent);
  if(magnitude>=5120){
    if(exponent>0)throw invalid();
    return [0n,0];
  }
  const scale=exponent<0?divide:multiply;
  for(const power of [magnitude&0x1f,magnitude&0x1e0,magnitude&0x1e00]){
    if(!power)continue;
    value=scale(value,decimalPower(power));
    if(overflowsExtended(value))throw invalid();
    // Clamp to the x87 denormal significand range after each division.
    if(value[0]&&value[1]<minExtendedExponent)
      value=[quotient(value[0],1n<<BigInt(minExtendedExponent-value[1])),minExtendedExponent];
  }
  return match[1]==='-'?[-value[0],value[1]]:value;
}
export function readIni(text) {
  const result = {}; let section;
  for (const line of text.split(/\r?\n/)) {
    const name = /^\[(.+)]$/.exec(line.trim());
    if (name) section = result[name[1]] = {};
    else if (section && line.includes('=')) {
      const i = line.indexOf('='); section[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return result;
}
export function writeIni(ini) {
  return Object.entries(ini).map(([name, values]) => `[${name}]\r\n${Object.entries(values).map(([k,v]) => `${k}=${v}`).join('\r\n')}`).join('\r\n') + '\r\n';
}
export const rgbToColor = value => ((value >>> 16) & 255) | (value & 0xff00) | ((value & 255) << 16);
export const colorToARGB = value => (rgbToColor(value) | 0xff000000) | 0;
export const cssColor = value => '#' + rgbToColor(value).toString(16).padStart(6, '0');
