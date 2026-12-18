// java.util.Random (48-bit LCG) -- nextDouble / nextInt / next(bits)
const MULT = 0x5DEECE66Dn;
const MASK = (1n << 48n) - 1n;
let seedUniquifier = 8682522807148012n;
export class JavaRandom {
    constructor(seed) {
        if (seed === undefined) {
            // new Random(): time/entropy based seed (non-deterministic, like the original)
            seedUniquifier = (seedUniquifier * 181783497276652981n) & ((1n << 64n) - 1n);
            const nano = BigInt(Math.floor(performance.now() * 1e6)) ^ BigInt(Date.now()) * 1000003n;
            seed = BigInt.asIntN(64, seedUniquifier ^ nano);
        }
        this.seed = (BigInt(seed) ^ MULT) & MASK;
    }
    next(bits) {
        this.seed = (this.seed * MULT + 0xBn) & MASK;
        return Number(BigInt.asIntN(32, this.seed >> BigInt(48 - bits)));
    }
    nextInt() { return this.next(32); }
    nextDouble() {
        const hi = this.next(26), lo = this.next(27);
        return (hi * 134217728 + lo) * (1.0 / 9007199254740992);
    }
}
