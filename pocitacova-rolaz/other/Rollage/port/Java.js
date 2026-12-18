// Java primitive operations used by the original sources.
export const f = Math.fround;
export function jint(value) {
  if (Number.isNaN(value)) return 0;
  return Math.trunc(Math.max(-2147483648, Math.min(2147483647, value))) || 0;
}
// Java 8's Character.digit(char, 10) ranges, rather than newer Unicode digits.
const java8DigitZeros = [0x30, 0x660, 0x6f0, 0x7c0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66, 0xe50, 0xed0, 0xf20, 0x1040, 0x1090, 0x17e0, 0x1810, 0x1946, 0x19d0, 0x1a80, 0x1a90, 0x1b50, 0x1bb0, 0x1c40, 0x1c50, 0xa620, 0xa8d0, 0xa900, 0xa9d0, 0xaa50, 0xabf0, 0xff10];
export function parseIntJava(text) {
  const invalid = () => { throw new Error(`java.lang.NumberFormatException: For input string: "${text}"`); };
  let i = text[0] === '+' || text[0] === '-' ? 1 : 0;
  const sign = text[0] === '-' ? -1 : 1;
  if (i === text.length) invalid();
  let n = 0;
  for (; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const zero = java8DigitZeros.find(z => code >= z && code <= z + 9);
    if (zero === undefined) invalid();
    n = n * 10 + code - zero;
    if (n > (sign === -1 ? 2147483648 : 2147483647)) invalid();
  }
  return (n * sign) | 0;
}
export function rem(a, b) {
  if (b === 0) throw new Error('java.lang.ArithmeticException: / by zero');
  return a % b;
}
export function div(a, b) {
  if (b === 0) throw new Error('java.lang.ArithmeticException: / by zero');
  return Math.trunc(a / b) | 0;
}
export const ratio = (a, b) => f(f(a) / f(b));
export const percent = text => f(f(parseIntJava(text)) / 100.0);
export const scale = (n, v) => jint(f(f(n) * f(v)));

export class Random {
  constructor(seed = BigInt(Date.now()) * 1000000n + BigInt(Math.trunc(performance.now() * 1000))) {
    this.seed = (BigInt(seed) ^ 0x5deece66dn) & ((1n << 48n) - 1n);
  }
  next(bits) {
    this.seed = (this.seed * 0x5deece66dn + 11n) & ((1n << 48n) - 1n);
    return Number(this.seed >> BigInt(48 - bits));
  }
  nextInt() { return this.next(32) | 0; }
  nextDouble() { return (this.next(26) * 134217728 + this.next(27)) / 9007199254740992; }
}
