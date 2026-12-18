import {complex, complexOperation, componentType, imagPart, isComplexType, realPart} from './numpy-complex.js';
import {castNumber, isIntegerType, maskRound, roundHalf} from './numpy-types.js';

function nearestEven(value) {
    if (!value || !Number.isFinite(value)) return value;
    const magnitude = Math.abs(value), whole = Math.floor(magnitude);
    const fraction = magnitude - whole;
    return Math.sign(value) * (whole + Number(fraction > 0.5 || fraction === 0.5 && whole % 2 !== 0));
}

function decimalFactor(places) {
    if (places < 9) return 10 ** places;
    // NumPy forms the power with successive double-precision multiplies.
    // Past 308 the factor is already infinite.
    if (places > 308) return Infinity;
    let result = 1e9;
    for (let i = 9; i < places; i++) result *= 10;
    return result;
}

function roundedInteger(value, dtype) {
    // Signed x86 conversions to the widest types use the minimum sentinel
    // on overflow. Smaller targets narrow the converted value.
    if (dtype === 'int32' && (value < -(2 ** 31) || value >= 2 ** 31)) return -(2 ** 31);
    if (dtype === 'int64' && (!Number.isFinite(value) || value < -(2 ** 63) || value >= 2 ** 63)) return -(2n ** 63n);
    if (dtype === 'uint64' && Number.isNaN(value)) return 2n ** 63n;
    return castNumber(value, dtype);
}

export function decimalRound(dtype, decimals) {
    if (dtype === 'bool' && decimals !== 0) throw new Error('cannot store scaled rounding in a boolean array');
    const integer = isIntegerType(dtype);
    if (integer && decimals >= 0) return {dtype, apply: value => value};
    const type = integer ? 'float64' : dtype === 'bool' ? 'float16' : componentType(dtype);
    const narrow = type === 'float16' ? value => roundHalf(Math.fround(value)) : maskRound(type);
    const factor = narrow(decimalFactor(Math.abs(decimals)));
    const round = decimals === 0 ? nearestEven : decimals > 0
        ? value => narrow(nearestEven(narrow(value * factor)) / factor)
        : value => narrow(nearestEven(narrow(value / factor)) * factor);
    const apply = isComplexType(dtype) ? value => complex(round(realPart(value)), round(imagPart(value)))
        : integer ? value => roundedInteger(round(Number(value)), dtype) : round;
    return {dtype: dtype === 'bool' ? 'float16' : dtype, apply};
}

const kindRank = dtype => dtype === 'bool' ? 0 : dtype.startsWith('uint') ? 1 :
    isIntegerType(dtype) ? 2 : isComplexType(dtype) ? 4 : 3;
const precision = dtype => dtype === 'float16' ? value=>roundHalf(Math.fround(value)) : maskRound(dtype);

// PyArray_Round uses the supplied output as the temporary between the
// scaling, rounding, and inverse-scaling ufuncs.
export function roundingInto(input, decimals, output) {
    if(isComplexType(input)){
        if(!isComplexType(output))throw new Error('complex rounding requires a complex output');
        return decimalRound(input,decimals).apply;
    }
    if (isIntegerType(input) && decimals >= 0) {
        if(kindRank(input)>kindRank(output))throw new Error('cannot cast rounded output');
        return value=>value;
    }
    const working=input==='bool'&&decimals===0?'float16':isIntegerType(input)||input==='bool'?'float64':input;
    if(kindRank(working)>kindRank(output))throw new Error('cannot cast rounded output');
    if(!decimals)return value=>nearestEven(Number(value));
    const before=precision(working), after=precision(componentType(output));
    const factor=decimalFactor(Math.abs(decimals)), firstFactor=before(factor), finalFactor=after(factor);
    return value=>{
        const scaled=before(decimals>0?Number(value)*firstFactor:Number(value)/firstFactor);
        const rounded=nearestEven(after(scaled));
        if(isComplexType(output))return complexOperation(decimals>0?'/':'*',output,rounded,finalFactor);
        return after(decimals>0?rounded/finalFactor:rounded*finalFactor);
    };
}
