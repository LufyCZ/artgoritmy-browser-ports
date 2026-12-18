// Java primitives shared by the translated classes.
export function int(x) {
    if (Number.isNaN(x)) return 0;
    return Math.trunc(Math.max(-2147483648, Math.min(2147483647, x))) || 0;
}
export const iadd = (a, b) => (a + b) | 0;
export const isub = (a, b) => (a - b) | 0;
export const iabs = x => x < 0 ? (-x) | 0 : x;
export class JavaRandom {
    constructor(seed = BigInt(Date.now()) ^ BigInt(Math.trunc(performance.now() * 1000000))) {
        this.seed = (BigInt(seed) ^ 0x5deece66dn) & ((1n << 48n) - 1n);
    }
    next(bits) {
        this.seed = (this.seed * 0x5deece66dn + 11n) & ((1n << 48n) - 1n);
        return Number(this.seed >> BigInt(48 - bits));
    }
    nextInt(bound) {
        if (bound === undefined) return this.next(32) | 0;
        if (!Number.isInteger(bound) || bound <= 0 || bound > 2147483647)
            throw new Error('java.lang.IllegalArgumentException: bound must be positive');
        if ((bound & -bound) === bound) return Number((BigInt(bound) * BigInt(this.next(31))) >> 31n);
        let bits, val;
        do { bits = this.next(31); val = bits % bound; } while (((bits - val + bound - 1) | 0) < 0);
        return val;
    }
    nextDouble() { return (this.next(26) * 134217728 + this.next(27)) / 9007199254740992; }
    nextFloat() { return Math.fround(this.next(24) / 16777216); }
}
export const mathRandom = new JavaRandom();
export class Color {
    constructor(r = 0, g, b, a = 255) {
        if (g === undefined) { b = r & 255; g = (r >> 8) & 255; r = (r >> 16) & 255; }
        if (![r, g, b, a].every(v => Number.isInteger(v) && v >= 0 && v <= 255))
            throw new Error('java.lang.IllegalArgumentException: Color parameter outside of expected range');
        Object.assign(this, { r, g, b, a });
    }
    getRed() { return this.r; }
    getGreen() { return this.g; }
    getBlue() { return this.b; }
    getRGB() { return (this.a << 24) | (this.r << 16) | (this.g << 8) | this.b; }
    toString() { return `rgba(${this.r},${this.g},${this.b},${this.a / 255})`; }
    hex() { return '#' + [this.r, this.g, this.b].map(x => x.toString(16).padStart(2, '0')).join(''); }
    inverseColor() { return new Color(this.r < 128 ? 255 : 0, this.g < 128 ? 255 : 0, this.b < 128 ? 255 : 0); }
    static HSBtoRGB(hue, saturation, brightness) {
        const f = Math.fround;
        hue = f(hue); saturation = f(saturation); brightness = f(brightness);
        let r, g, b;
        if (saturation === 0) r = g = b = int(f(f(brightness * 255) + 0.5));
        else {
            const h = f(f(hue - f(Math.floor(hue))) * 6), frac = f(h - f(Math.floor(h)));
            const p = f(brightness * f(1 - saturation));
            const q = f(brightness * f(1 - f(saturation * frac)));
            const t = f(brightness * f(1 - f(saturation * f(1 - frac))));
            [r, g, b] = [[brightness,t,p],[q,brightness,p],[p,brightness,t],[p,q,brightness],[t,p,brightness],[brightness,p,q]][int(h)];
            [r,g,b] = [r,g,b].map(v => int(f(f(v * 255) + 0.5)));
        }
        return (0xff000000 | (r << 16) | (g << 8) | b);
    }
}
export function elementAt(v, i) {
    if (i < 0 || i >= v.length) throw new Error(`java.lang.ArrayIndexOutOfBoundsException: ${i}`);
    return v[i];
}
