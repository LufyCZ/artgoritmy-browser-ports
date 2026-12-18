// CPython 3.12 random.Random: integer seeding, MT19937, getrandbits rejection.
export class Random {
    constructor(seed) {
        if (seed === undefined) {
            const words = new Uint32Array(624);
            crypto.getRandomValues(words);
            this.init_by_array(words);
        } else {
            seed = BigInt(seed);
            if (seed < 0n) seed = -seed;
            const words = [];
            do { words.push(Number(seed & 0xffffffffn)); seed >>= 32n; } while (seed);
            this.init_by_array(words);
        }
    }
    init_by_array(key) {
        this.mt = new Uint32Array(624);
        this.mt[0] = 19650218;
        for (let i = 1; i < 624; i++) this.mt[i] = (Math.imul(1812433253, this.mt[i - 1] ^ (this.mt[i - 1] >>> 30)) + i) >>> 0;
        let i = 1, j = 0;
        for (let k = Math.max(624, key.length); k; k--) {
            this.mt[i] = ((this.mt[i] ^ Math.imul(this.mt[i - 1] ^ (this.mt[i - 1] >>> 30), 1664525)) + key[j] + j) >>> 0;
            if (++i >= 624) { this.mt[0] = this.mt[623]; i = 1; }
            if (++j >= key.length) j = 0;
        }
        for (let k = 623; k; k--) {
            this.mt[i] = ((this.mt[i] ^ Math.imul(this.mt[i - 1] ^ (this.mt[i - 1] >>> 30), 1566083941)) - i) >>> 0;
            if (++i >= 624) { this.mt[0] = this.mt[623]; i = 1; }
        }
        this.mt[0] = 0x80000000;
        this.index = 624;
    }
    uint32() {
        if (this.index >= 624) {
            for (let i = 0; i < 624; i++) {
                const y = (this.mt[i] & 0x80000000) | (this.mt[(i + 1) % 624] & 0x7fffffff);
                this.mt[i] = this.mt[(i + 397) % 624] ^ (y >>> 1) ^ ((y & 1) ? 0x9908b0df : 0);
            }
            this.index = 0;
        }
        let y = this.mt[this.index++];
        y ^= y >>> 11; y ^= (y << 7) & 0x9d2c5680; y ^= (y << 15) & 0xefc60000; y ^= y >>> 18;
        return y >>> 0;
    }
    random() { return ((this.uint32() >>> 5) * 67108864 + (this.uint32() >>> 6)) / 9007199254740992; }
    getrandbits(k) { return k === 0 ? 0 : this.uint32() >>> (32 - k); }
    randbelow(n) {
        const k = Math.floor(Math.log2(n)) + 1;
        let r; do { r = this.getrandbits(k); } while (r >= n);
        return r;
    }
    choice(seq) { if (!seq.length) throw new Error('Cannot choose from an empty sequence'); return seq[this.randbelow(seq.length)]; }
}

const identity = x => x;
export function mod(a, b, round = identity) {
    let r = a % b;
    if (r && ((r < 0) !== (b < 0))) r = round(r + b);
    return r === 0 ? (b < 0 ? -0 : 0) : r;
}

// CPython and NumPy compute the quotient from the unadjusted fmod,
// correct its sign convention, then snap near-integral results. Taking
// floor of the quotient formed with an already adjusted remainder can
// move it one integer too low due to cancellation or division rounding.
export function floorDivideFloat(a, b, round = identity) {
    if (b === 0) return round(a / b);
    const r = a % b;
    let div = round(round(a - r) / b);
    if (r && (r < 0) !== (b < 0)) div = round(div - 1);
    if (div === 0) {
        const q = a / b;
        return q < 0 || Object.is(q, -0) ? -0 : 0;
    }
    const floor = Math.floor(div);
    return round(div - floor) > 0.5 ? round(floor + 1) : floor;
}

// Decimal formatting rounds the exact binary float, including Python's 2.675 -> 2.67.
export function fixed2(value) {
    const view = new DataView(new ArrayBuffer(8));
    view.setFloat64(0, Math.abs(value));
    const bits = view.getBigUint64(0), exp = Number((bits >> 52n) & 2047n);
    let n = (bits & ((1n << 52n) - 1n)) | (exp ? 1n << 52n : 0n);
    let shift = (exp ? exp - 1023 : -1022) - 52;
    n *= 100n;
    let rounded;
    if (shift >= 0) rounded = n << BigInt(shift);
    else {
        const d = 1n << BigInt(-shift), q = n / d, r = n % d;
        rounded = q + (r * 2n > d || (r * 2n === d && q % 2n) ? 1n : 0n);
    }
    const s = rounded.toString().padStart(3, '0');
    return (value < 0 || Object.is(value, -0) ? '-' : '') + s.slice(0, -2) + '.' + s.slice(-2);
}
export const uint8 = value => Number.isFinite(value) ? Math.trunc(value) & 255 : 0;
