// Scalar adaptation of NumPy 2.4.1's float32 FMA sine/cosine path.
// Copyright (c) 2005-2025, NumPy Developers. See licenses/NumPy.txt.
// https://github.com/numpy/numpy/blob/v2.4.1/numpy/_core/src/umath/loops_trigonometric.dispatch.cpp
const f = Math.fround;
const doubleBits = new DataView(new ArrayBuffer(8));
const floatBits = new DataView(new ArrayBuffer(4));

export function scalarTrigFloat32(value, cosine = false) {
    return f(cosine ? Math.cos(value) : Math.sin(value));
}

function fma(a,b,c) {
    const product = a*b; // A float32 product fits exactly in float64.
    const sum = product+c, rounded = f(sum);
    if (rounded === sum || !Number.isFinite(rounded)) return rounded;
    if (Math.abs(sum) >= 2 ** -126) {
        doubleBits.setFloat64(0,sum);
        // A normal float32 midpoint has just bit 28 set below its precision.
        if ((doubleBits.getUint32(4) & 0x1fffffff) !== 0x10000000) return rounded;
    }
    floatBits.setFloat32(0,rounded);
    const bits = floatBits.getUint32(0);
    floatBits.setUint32(0,bits+((sum>rounded) === (bits<0x80000000) ? 1 : -1));
    const neighbor = floatBits.getFloat32(0);
    if ((rounded+neighbor)*0.5 !== sum) return rounded;
    // At a midpoint, recover the low part of the sum (TwoSum) to
    // avoid rounding twice when the exact value is off-center.
    const tail = sum-product, error = (product-(sum-tail))+(c-tail);
    return error && (error>0) === (neighbor>rounded) ? neighbor : rounded;
}

export function trigFloat32(value, cosine = false) {
    if (value === 0) return cosine ? 1 : value;
    if (Math.abs(value) > (cosine ? 71476.0625 : 117435.9921875) || Number.isNaN(value))
        return scalarTrigFloat32(value, cosine);

    // The bundled x86 build contracts the initial multiply and magic
    // offset into one FMA before subtracting the offset.
    const magic = 12582912;
    const nearest = f(fma(value,0.6366197466850281,magic)-magic);
    let x = fma(nearest,-1.570796012878418,value);
    x = fma(nearest,-3.1391647326017846e-7,x);
    x = fma(nearest,-5.390302529957765e-15,x);
    const squared = f(x*x);
    const quadrant = nearest + Number(cosine);
    let result;
    if (quadrant & 1) {
        let polynomial = fma(2.4372266125283204e-5,squared,-0.001388652017340064);
        polynomial = fma(polynomial,squared,0.04166661947965622);
        polynomial = fma(polynomial,squared,-0.5);
        result = fma(polynomial,squared,1);
    } else {
        let polynomial = fma(2.8404097065504175e-6,squared,-0.00019856491417158395);
        polynomial = fma(polynomial,squared,0.008333397097885609);
        polynomial = fma(polynomial,squared,-0.1666666716337204);
        polynomial = f(polynomial*squared);
        result = fma(polynomial,x,x);
    }
    return quadrant & 2 ? 0-result : result;
}
