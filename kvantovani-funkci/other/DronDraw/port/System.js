// .NET Framework 4.x System.Random: the shared, subtractive 56-slot generator.
export class Random {
    constructor(Seed = (Date.now() | 0)) {
        const MBIG = 2147483647;
        const subtraction = Seed === -2147483648 ? MBIG : Math.abs(Seed | 0);
        let mj = (161803398 - subtraction) | 0;
        this.SeedArray = new Int32Array(56);
        this.SeedArray[55] = mj;
        let mk = 1;
        for (let i = 1; i < 55; i++) {
            const ii = (21 * i) % 55;
            this.SeedArray[ii] = mk;
            mk = (mj - mk) | 0;
            if (mk < 0) mk = (mk + MBIG) | 0;
            mj = this.SeedArray[ii];
        }
        for (let k = 1; k < 5; k++) {
            for (let i = 1; i < 56; i++) {
                this.SeedArray[i] = (this.SeedArray[i] - this.SeedArray[1 + (i + 30) % 55]) | 0;
                if (this.SeedArray[i] < 0) this.SeedArray[i] += MBIG;
            }
        }
        this.inext = 0;
        this.inextp = 21;
    }
    InternalSample() {
        let locINext = this.inext + 1;
        let locINextp = this.inextp + 1;
        if (locINext >= 56) locINext = 1;
        if (locINextp >= 56) locINextp = 1;
        let retVal = (this.SeedArray[locINext] - this.SeedArray[locINextp]) | 0;
        if (retVal === 2147483647) retVal--;
        if (retVal < 0) retVal += 2147483647;
        this.SeedArray[locINext] = retVal;
        this.inext = locINext;
        this.inextp = locINextp;
        return retVal;
    }
    Sample() { return this.InternalSample() * (1 / 2147483647); }
    NextDouble() { return this.Sample(); }
    Next(minValue, maxValue) {
        if (minValue === undefined) return this.InternalSample();
        if (maxValue === undefined) {
            if (minValue < 0) throw new Error("'maxValue' must be greater than zero.\nParameter name: maxValue");
            return Math.trunc(this.Sample() * minValue);
        }
        if (minValue > maxValue) throw new Error("'minValue' cannot be greater than maxValue.\nParameter name: minValue");
        const range = maxValue - minValue;
        if (range <= 2147483647) return Math.trunc(this.Sample() * range) + minValue;
        let result = this.InternalSample();
        if (this.InternalSample() % 2 === 0) result = -result;
        return Math.trunc(((result + 2147483646) / 4294967293) * range) + minValue;
    }
}

export function opacityAlpha(opacity) {
    // The x86 CLR keeps the product of these Single operands in x87
    // precision until the conversion to Int32.
    return Math.trunc(Math.fround(2.55) * Math.fround(opacity));
}
export function removeMagenta(data) {
    for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 255 && data[i + 1] === 0 && data[i + 2] === 255) data[i + 3] = 0;
    }
    return data;
}

export function DrawLine(gr, color, width, x1, y1, x2, y2, alpha = 255) {
    [width, x1, y1, x2, y2] = [width, x1, y1, x2, y2].map(Math.fround);
    // The rasterizer applies the native overflow check after empty strokes.
    if ([width, x1, y1, x2, y2].some(Number.isNaN) || width < 0) throw new Error('Parameter is not valid.');
    gr.drawGdiLine(color, width, x1, y1, x2, y2, alpha);
}
