import { imagPart, realPart } from './numpy-complex.js';

const bits = new DataView(new ArrayBuffer(8));
const modulus = (1n << 61n) - 1n;
const unsigned = n => BigInt.asUintN(64, n);
const signed = n => BigInt.asIntN(64, n);
const avoidErrorHash = n => n === -1n ? -2n : n;

function numericHash(value, fallback) {
    if (typeof value === 'bigint') return avoidErrorHash(value % modulus);
    if (Number.isNaN(value)) return fallback();
    if (!Number.isFinite(value)) return value < 0 ? -314159n : 314159n;
    bits.setFloat64(0, value);
    const raw = bits.getBigUint64(0);
    const exponent = Number((raw >> 52n) & 2047n);
    const fraction = raw & ((1n << 52n) - 1n);
    const magnitude = exponent ? fraction | (1n << 52n) : fraction;
    // The denominator of a finite float is a power of two. Since
    // 2^61 is 1 modulo the hash modulus, a negative exponent also rotates.
    const binaryExponent = exponent ? exponent - 1075 : -1074;
    const shift = BigInt(((binaryExponent % 61) + 61) % 61);
    const residue = (magnitude << shift) % modulus;
    return avoidErrorHash(value < 0 ? -residue : residue);
}

function stableHash(id) {
    // Strings are salted independently by each CPython process. Use a
    // stable table order in the port for these and identity-hashed values.
    let hash = 14695981039346656037n;
    for (const char of id) hash = unsigned((hash ^ BigInt(char.codePointAt(0))) * 1099511628211n);
    return avoidErrorHash(signed(hash));
}

function hashKey(key, identity) {
    if (key.kind === 'tuple') {
        // CPython 3.12 combines tuple hashes with an xxHash-style rotation.
        let hash = 2870177450012600261n;
        for (const item of key.values) {
            hash = unsigned(hash + hashKey(item, identity) * 14029467366897019727n);
            hash = unsigned(((hash << 31n) | (hash >> 33n)) * 11400714785074694791n);
        }
        hash = signed(hash + (BigInt(key.values.length) ^ (2870177450012600261n ^ 3527539n)));
        return hash === -1n ? 1546275796n : hash;
    }
    const fallback = () => stableHash(identity(key));
    if (key.kind === 'scalar' || key.kind === 'numpy') {
        const real = realPart(key.value), imaginary = imagPart(key.value);
        if (Number.isNaN(real) || Number.isNaN(imaginary)) return fallback();
        return avoidErrorHash(signed(numericHash(real, fallback) + 1000003n * numericHash(imaginary, fallback)));
    }
    return fallback();
}

const deleted = Symbol('deleted set slot');
const linearProbes = 9;

// The slot walk is observable when an expression iterates a Python set.
// Reproduce the 64-bit CPython 3.12 numeric probe and resize order.
export class PythonSet {
    constructor(identity) {
        this.identity = identity;
        this.slots = Array(8);
        this.size = 0;
        this.fill = 0;
        this.finger = 0;
    }
    entry(key) {
        const id = this.identity(key);
        return {key, id, hash: hashKey(key, this.identity)};
    }
    slot(entry, reusingDeleted = false) {
        const mask = this.slots.length - 1;
        let perturb = unsigned(entry.hash), index = Number(perturb & BigInt(mask));
        let vacancy;
        for (;;) {
            const end = index + linearProbes <= mask ? index + linearProbes : index;
            for (let at = index; at <= end; at++) {
                const current = this.slots[at];
                if (current === undefined) return vacancy ?? at;
                if (current === deleted) {
                    if (reusingDeleted) vacancy = at;
                } else if (current.hash === entry.hash && current.id === entry.id) return at;
            }
            perturb >>= 5n;
            index = Number((5n * BigInt(index) + 1n + perturb) & BigInt(mask));
        }
    }
    resize(minimum) {
        let capacity = 8;
        while (capacity <= minimum) capacity *= 2;
        if (capacity === this.slots.length && this.fill === this.size) return;
        const old = this.slots;
        this.slots = Array(capacity);
        this.fill = this.size;
        for (const entry of old) if (entry && entry !== deleted) this.slots[this.slot(entry)] = entry;
    }
    addEntry(entry) {
        const at = this.slot(entry, true);
        const previous = this.slots[at];
        if (previous && previous !== deleted) return;
        this.slots[at] = entry;
        this.size++;
        if (previous === deleted) return;
        this.fill++;
        if (5 * this.fill >= 3 * (this.slots.length - 1)) this.resize(this.size * (this.size > 50000 ? 2 : 4));
    }
    add(key) { this.addEntry(this.entry(key)); }
    hasEntry(entry) { return this.slots[this.slot(entry)] !== undefined; }
    has(key) { return this.hasEntry(this.entry(key)); }
    discardEntry(entry) {
        const at = this.slot(entry);
        if (this.slots[at] === undefined) return false;
        this.slots[at] = deleted;
        this.size--;
        return true;
    }
    discard(key) { return this.discardEntry(this.entry(key)); }
    clear() {
        this.slots = Array(8);
        this.size = this.fill = 0;
    }
    pop() {
        if (!this.size) throw new Error('pop from an empty set');
        const mask = this.slots.length - 1;
        let at = this.finger & mask;
        while (!this.slots[at] || this.slots[at] === deleted) at = (at + 1) & mask;
        const {key} = this.slots[at];
        this.slots[at] = deleted;
        this.size--;
        this.finger = at + 1;
        return key;
    }
    entries() {
        const size = this.size;
        return (function* (set) {
            for (let at = 0;; at++) {
                if (size !== set.size) throw new Error('set changed size during iteration');
                if (at >= set.slots.length) return;
                const entry = set.slots[at];
                if (entry && entry !== deleted) yield entry;
            }
        })(this);
    }
    keys() {
        const entries = this.entries();
        return (function* () { for (const {key} of entries) yield key; })();
    }
    reserve(count) {
        if (5 * (this.fill + count) >= 3 * (this.slots.length - 1)) {
            this.resize(2 * (this.size + count));
        }
    }
    merge(other) {
        if (this === other || !other.size) return;
        this.reserve(other.size);
        if (!this.fill) {
            if (this.slots.length === other.slots.length && other.fill === other.size) this.slots = other.slots.slice();
            else for (const entry of other.entries()) this.slots[this.slot(entry)] = entry;
            this.fill = this.size = other.size;
        } else for (const entry of other.entries()) this.addEntry(entry);
    }
    copy() {
        const clone = new PythonSet(this.identity);
        clone.merge(this);
        return clone;
    }
    intersect(other) {
        if (this === other) return this.copy();
        const [large, small] = this.size >= other.size ? [this, other] : [other, this];
        const result = new PythonSet(this.identity);
        for (const entry of small.entries()) if (large.hasEntry(entry)) result.addEntry(entry);
        return result;
    }
    subtract(other) {
        if (Math.floor(this.size / 4) <= other.size) {
            const result = new PythonSet(this.identity);
            for (const entry of this.entries()) if (!other.hasEntry(entry)) result.addEntry(entry);
            return result;
        }
        const result = this.copy();
        result.subtractInPlace(other);
        return result;
    }
    compactDeleted() {
        const dummies = this.fill - this.size;
        if (dummies > Math.floor((this.slots.length - 1) / 4)) {
            this.resize(this.size * (this.size > 50000 ? 2 : 4));
        }
    }
    subtractInPlace(other) {
        if (this === other) return this.clear();
        const candidates = Math.floor(other.size / 8) > this.size ? this.intersect(other) : other;
        for (const entry of candidates.entries()) this.discardEntry(entry);
        this.compactDeleted();
    }
    toggleEntry(entry) {
        if (!this.discardEntry(entry)) this.addEntry(entry);
    }
    toggle(key) { this.toggleEntry(this.entry(key)); }
    symmetricDifferenceInPlace(other) {
        if (this === other) return this.clear();
        for (const entry of other.entries()) this.toggleEntry(entry);
    }
    symmetricDifference(other) {
        const result = other.copy();
        result.symmetricDifferenceInPlace(this);
        return result;
    }
    replaceEntries(other) {
        this.slots = other.slots;
        this.size = other.size;
        this.fill = other.fill;
    }
    isSubsetOf(other) {
        if (this.size > other.size) return false;
        for (const entry of this.entries()) if (!other.hasEntry(entry)) return false;
        return true;
    }
}
