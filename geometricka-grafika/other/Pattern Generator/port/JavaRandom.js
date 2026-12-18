// java.util.Random and the random(float) overloads in the bundled Processing core.
export const f = Math.fround;
let seedUniquifier = 8682522807148012n;
export class JavaRandom {
  constructor(seed) {
    this.seed = seed === undefined ? null : (BigInt(seed) ^ 0x5deece66dn) & ((1n << 48n) - 1n);
  }
  next(bits) {
    if (this.seed === null) {
      seedUniquifier = BigInt.asIntN(64, seedUniquifier * 181783497276652981n);
      const nanoTime = BigInt(Math.floor(performance.now() * 1000000));
      this.seed = (seedUniquifier ^ nanoTime ^ 0x5deece66dn) & ((1n << 48n) - 1n);
    }
    this.seed = (this.seed * 0x5deece66dn + 11n) & ((1n << 48n) - 1n);
    const value = Number(this.seed >> BigInt(48 - bits));
    return bits === 32 ? value | 0 : value;
  }
  nextFloat() { return this.next(24) / 16777216; }
  random(low, high) {
    if (high !== undefined) {
      low = f(low); high = f(high);
      if (low >= high) return low;
      return f(this.random(f(high - low)) + low);
    }
    high = f(low);
    if (high === 0) return 0;
    let value;
    do { value = f(this.nextFloat() * high); } while (value === high);
    return value;
  }
}
