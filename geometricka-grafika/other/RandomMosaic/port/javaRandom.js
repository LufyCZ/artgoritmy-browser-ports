// java.util.Random (48-bit LCG), exact algorithms.
const MULT = 0x5DEECE66Dn, ADD = 0xBn, MASK = (1n << 48n) - 1n;
export class Random {
	constructor(seed) { // seed: long (Number int here or BigInt)
		this.seed = BigInt.asUintN(48, BigInt(seed) ^ MULT);
	}
	next(bits) {
		this.seed = (this.seed * MULT + ADD) & MASK;
		return Number(BigInt.asIntN(32, this.seed >> BigInt(48 - bits)));
	}
	nextInt(bound) {
		if (bound === undefined) return this.next(32);
		if (bound <= 0) throw new Error('IllegalArgumentException: bound must be positive');
		let r = this.next(31);
		const m = bound - 1;
		if ((bound & m) === 0) {
			r = Number((BigInt(bound) * BigInt(r)) >> 31n) | 0;
		} else {
			for (let u = r; ((u - (r = u % bound) + m) | 0) < 0; u = this.next(31));
		}
		return r;
	}
	nextLong() { // value discarded by callers, but state advance is what matters
		const hi = this.next(32), lo = this.next(32);
		return BigInt.asIntN(64, (BigInt(hi) << 32n) + BigInt(lo));
	}
}

// Math.random() in Java uses one time-seeded java.util.Random, not the JS generator.
const mathGenerator = new Random(BigInt(Date.now()) ^ BigInt(Math.trunc((globalThis.performance?.now() || 0) * 1000000)));
export function mathRandom() {
 return (mathGenerator.next(26) * 134217728 + mathGenerator.next(27)) / 9007199254740992;
}
