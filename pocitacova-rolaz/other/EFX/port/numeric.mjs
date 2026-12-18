// Delphi System: 004029d8 Random, 0040289c Round, 004028a4 Trunc.
export function Round(x) {
  if (!Number.isFinite(x)) throw Error('Invalid floating point operation');
  const n = Math.floor(x), f = x - n;
  return f < .5 ? n : f > .5 ? n + 1 : n % 2 === 0 ? n : n + 1;
}
export function div(a, b) {
  if (b === 0) throw Error('Division by zero');
  return Math.trunc(a / b) | 0;
}
export function StrToInt(s) {
  const text = String(s).trim();
  if (!/^[+-]?(?:\d+|\$[0-9a-f]+)$/i.test(text)) throw Error(`'${s}' is not a valid integer value`);
  const sign = text.startsWith('-') ? -1 : 1;
  const v = sign * Number(text.replace(/^[+-]/, '').replace('$', '0x'));
  if (!Number.isInteger(v) || v < -2147483648 || v > 2147483647) throw Error(`'${s}' is not a valid integer value`);
  return v;
}
export const trimMatrixDraft = text => text.replace(/^ +| +$/g, '');
export function matrixNumber(draft, decimalSeparator) {
  let text = trimMatrixDraft(draft);
  if (decimalSeparator !== '.') {
    if (text.includes('.')) return undefined;
    text = text.replace(decimalSeparator, '.');
  }
  const number = /^([+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]*))(?:[eE]([+-]?)([0-9]*))?$/.exec(text);
  if (!number) return undefined;
  const [,mantissa,exponentSign,exponentDigits=''] = number;
  const negative=mantissa.startsWith('-');
  let exponent = 0;
  for (let i=0;i<exponentDigits.length;i++) {
    exponent=exponent*10+Number(exponentDigits[i]);
    // TextToFloat stops after the digit that reaches 500. Unconsumed
    // exponent digits then make the entire edit invalid.
    if (exponent>=500&&i+1<exponentDigits.length) return undefined;
  }
  if(exponentSign==='-')exponent=-exponent;
  const [whole,fraction='']=mantissa.replace(/^[+-]/,'').split('.');
  exponent-=fraction.length;

  // The parser at 00407617 accumulates and scales in x87 Extended, and
  // the edit handler at 00452034 then stores a Double.
  let accum=extended(0);
  for(const digit of whole+fraction){
    accum=add(mul(accum,ten),extended(digit));
    if(accum.e>16320)return undefined;
  }
  if(exponent>=5120)return undefined;
  if(exponent<=-5120||!accum.n)return negative?-0:0;
  const scale=Math.abs(exponent);
  const apply=exponent<0?quotient:mul;
  // The Power10 tables split the scale into steps of 1, 32, and 512.
  for(const power of [scale&31,scale&(15<<5),scale&~511]){
    if(power)accum=apply(accum,matrixPower(power));
  }
  const value=matrixDouble(accum);
  const signed=negative?-value:value;
  return Number.isFinite(signed) ? signed : undefined;
}
export class DelphiRandom {
  constructor(seed = 0) { this.seed = seed >>> 0; }
  Random(n) {
    this.seed = (Math.imul(this.seed, 134775813) + 1) >>> 0;
    return n === undefined ? this.seed / 4294967296 : Number((BigInt(this.seed) * BigInt(n >>> 0)) >> 32n);
  }
  Randomize() {
    // UTC clock seeding used by System.Randomize, 00402824.
    const now = new Date();
    this.seed = (((now.getUTCHours() * 60 + now.getUTCMinutes()) * 60 + now.getUTCSeconds()) * 1000 + now.getUTCMilliseconds()) >>> 0;
  }
}
export const clamp = x => x < 0 ? 0 : x > 255 ? 255 : x;
// Exact dyadic arithmetic rounded to the x87 Extended 64-bit significand.
// A value is n * 2**e. This preserves ties in the original luminance constants.
export function extended(n, e = 0) {
  n = BigInt(n);
  const sign = n < 0n ? -1n : 1n;
  let m = n * sign;
  const shift = m.toString(2).length - 64;
  if (shift > 0) {
    const s = BigInt(shift), rem = m & ((1n << s) - 1n), half = 1n << (s - 1n);
    m >>= s;
    if (rem > half || rem === half && (m & 1n)) m++;
    e += shift;
  }
  return { n: m * sign, e };
}
export function fromNumber(x) {
  if (!Number.isFinite(x)) throw Error('Invalid floating point operation');
  const b = new DataView(new ArrayBuffer(8)); b.setFloat64(0, x);
  const bits = b.getBigUint64(0), ex = Number(bits >> 52n & 2047n);
  return extended((bits >> 63n ? -1n : 1n) * ((bits & ((1n << 52n) - 1n)) + (ex ? 1n << 52n : 0n)), (ex || 1) - 1023 - 52);
}
export function add(a, b) {
  const e = Math.min(a.e, b.e);
  return extended((a.n << BigInt(a.e - e)) + (b.n << BigInt(b.e - e)), e);
}
export const mul = (a, b) => extended(a.n * b.n, a.e + b.e);
const ten=extended(10);
const matrixPowers=new Map();
function matrixPower(exponent){
  if(!matrixPowers.has(exponent))matrixPowers.set(exponent,extended(10n**BigInt(exponent)));
  return matrixPowers.get(exponent);
}
function matrixDouble(value){
  const bits=value.n.toString(2).length-1,exponent=value.e+bits;
  // Round subnormal stores directly to multiples of the smallest Double.
  if(exponent < -1022)return integer({n:value.n,e:value.e+1074},true)*Number.MIN_VALUE;
  return (Number(value.n)/2**bits)*2**exponent;
}
export function integer(a, nearest = false) {
  if (a.e >= 0) return Number(a.n << BigInt(a.e));
  const sign = a.n < 0n ? -1n : 1n, n = a.n * sign, s = BigInt(-a.e);
  let q = n >> s;
  if (nearest) {
    const rem = n & ((1n << s) - 1n), half = 1n << (s - 1n);
    if (rem > half || rem === half && (q & 1n)) q++;
  }
  return Number(sign * q);
}
const weights = [extended(11031152956078311866n, -65), extended(10828238771267506799n, -64), extended(16823430595223111074n, -67)];
const grayCache = new Map();
export function gray(b, g, r) {
  const key = b | g << 8 | r << 16;
  if (grayCache.has(key)) return grayCache.get(key);
  const v = integer(add(add(mul(weights[0], extended(b)), mul(weights[1], extended(g))), mul(weights[2], extended(r))), true) & 255;
  grayCache.set(key, v); return v;
}
export function matrixChannel(b, g, r, coefficients) {
  let a = add(mul(extended(b), fromNumber(coefficients[0])), mul(extended(g), fromNumber(coefficients[1])));
  a = add(add(a, mul(extended(r), fromNumber(coefficients[2]))), fromNumber(coefficients[3]));
  // Delphi's Trunc here stores a signed DWORD with invalid exceptions enabled.
  // Byte saturation only runs after that store succeeds.
  const truncated = integer(a);
  if (truncated < -2147483648 || truncated > 2147483647) throw Error('Invalid floating point operation.');
  return clamp(truncated);
}
export const toNumber = a => Number(a.n) * 2 ** a.e;
export function valueMatrix(level) {
  const f = fromNumber(toNumber(mul(extended(level), extended(11805916207174113034n,-70))));
  const inverse = add(extended(1),{n:-f.n,e:f.e});
  const result=[];
  for(let row=0;row<3;row++){
    for(let c=0;c<3;c++)result.push(toNumber(c===row?add(mul(weights[c],inverse),f):mul(weights[c],inverse)));
    result.push(0);
  }
  return result;
}
export function contrastTable(level) {
  const factor=fromNumber(toNumber(add(mul(extended(level),extended(11805916207174113034n,-70)),extended(9315605757223323566n,-63))));
  return Uint8Array.from({length:256},(_,v)=>clamp(integer(mul(extended(v-128),factor))+128));
}
// x87 FDIV, rounded to its 64-bit significand before an explicit double store.
export function quotient(a,b){
  if(b.n===0n)throw Error(a.n===0n?'Invalid floating point operation':'Floating point division by zero');
  if(a.n===0n)return extended(0);
  const sign=(a.n<0n)!==(b.n<0n)?-1n:1n,n=a.n<0n?-a.n:a.n,d=b.n<0n?-b.n:b.n;
  let power=n.toString(2).length-d.toString(2).length;
  if(power>=0?n<(d<<BigInt(power)):(n<<BigInt(-power))<d)power--;
  const shift=63-power,num=shift>=0?n<<BigInt(shift):n,den=shift<0?d<<BigInt(-shift):d;
  let q=num/den;const rem=num%den;
  if(rem*2n>den||rem*2n===den&&(q&1n))q++;
  return extended(q*sign,a.e-b.e-shift);
}
