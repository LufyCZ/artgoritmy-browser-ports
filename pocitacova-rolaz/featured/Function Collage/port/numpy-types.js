import {asComplex, complex, componentType, isComplexType, magnitude, nonzero, realPart} from './numpy-complex.js';

const integers = {
    int8:[8,true], uint8:[8,false], int16:[16,true], uint16:[16,false],
    int32:[32,true], uint32:[32,false], int64:[64,true], uint64:[64,false],
};
const floatBits = {float16:16,float32:32,float64:64};
const aliases = {bool_:'bool',byte:'int8',ubyte:'uint8',short:'int16',ushort:'uint16',
    half:'float16',single:'float32',double:'float64',float:'float64',int:'int64',long:'int64',
    uint:'uint64',longlong:'int64',ulonglong:'uint64',csingle:'complex64',cdouble:'complex128',complex:'complex128'};

export const isIntegerType = type => Object.hasOwn(integers,type);
export const isFloatType = type => Object.hasOwn(floatBits,type);
export function dtypeName(name) {
    const type = Object.hasOwn(aliases,name) ? aliases[name] : name;
    if (type !== 'bool' && !isIntegerType(type) && !isFloatType(type) && !isComplexType(type)) throw new Error('unsupported dtype');
    return type;
}

export function halfFallback(value) {
    if (!value || !Number.isFinite(value)) return value;
    const magnitude = Math.abs(value);
    if (magnitude >= 65520) return Math.sign(value)*Infinity;
    const step = 2 ** Math.max(-24,Math.floor(Math.log2(magnitude))-10);
    const scaled = magnitude/step, floor = Math.floor(scaled);
    const units = scaled-floor===0.5 ? floor+(floor&1) : Math.round(scaled);
    return Math.sign(value)*units*step;
}
export const roundHalf = Math.f16round || halfFallback;

const floatForInteger = type => {
    const n = integers[type]?.[0] ?? 0;
    return n<=8 ? 16 : n===16 ? 32 : 64;
};

export function promoteTypes(a,b) {
    if (a===b || b==='bool') return a;
    if (a==='bool') return b;
    if (isComplexType(a) || isComplexType(b))
        return promoteTypes(componentType(a),componentType(b)) === 'float64' ? 'complex128' : 'complex64';
    const fa = floatBits[a], fb = floatBits[b];
    if (fa || fb) return 'float' + (fa&&fb ? Math.max(fa,fb) :
        fa ? Math.max(fa,floatForInteger(b)) : Math.max(fb,floatForInteger(a)));
    const [bitsA,signedA] = integers[a], [bitsB,signedB] = integers[b];
    if (signedA===signedB) return (signedA?'int':'uint')+Math.max(bitsA,bitsB);
    const signed = signedA?bitsA:bitsB, unsigned = signedA?bitsB:bitsA;
    return unsigned===64 ? 'float64' : 'int'+(signed>unsigned ? signed : unsigned*2);
}

const kindOrder=type=>type==='bool'?0:type.startsWith('uint')?1:isIntegerType(type)?2:isFloatType(type)?3:4;
export function canCastType(from,to,casting) {
    if(from===to||casting==='unsafe')return true;
    if(casting==='no'||casting==='equiv')return false;
    if(promoteTypes(from,to)===to)return true;
    return casting==='same_kind'&&kindOrder(from)<=kindOrder(to);
}

export function operationType(args,op) {
    const strong = args.filter(a=>a.kind!=='scalar');
    const weak = args.filter(a=>a.kind==='scalar');
    let type = strong.length ? strong.map(a=>a.dtype).reduce(promoteTypes,'bool') :
        weak.map(a=>a.dtype).reduce(promoteTypes,'bool');
    if (strong.length && weak.some(a=>isComplexType(a.dtype)) && !isComplexType(type))
        type=type==='float16'||type==='float32'?'complex64':'complex128';
    if (strong.length && !isFloatType(type) && !isComplexType(type)) {
        if (weak.some(a=>a.dtype==='float64')) type='float64';
        else if (type==='bool' && weak.some(a=>a.dtype==='int64')) type='int64';
    }
    if (['sin','cos','tan','sqrt'].includes(op) && !isFloatType(type) && !isComplexType(type)) return 'float'+floatForInteger(type);
    if (op==='/' && !isFloatType(type) && !isComplexType(type)) return 'float64';
    if (type==='bool' && ['//','mod','%','**','<<','>>'].includes(op)) return 'int8';
    return type;
}

export function fitsInteger(value,type) {
    const [bits,signed] = integers[type];
    const upper = 1n<<BigInt(signed?bits-1:bits);
    return signed ? value>=-upper && value<upper : value>=0 && value<upper;
}

const maxSafe = BigInt(Number.MAX_SAFE_INTEGER);
export const compactInteger = value => value<=maxSafe && value>=-maxSafe ? Number(value) : value;

export function castNumber(value,type) {
    if (type==='bool') return Number(nonzero(value));
    if (isComplexType(type)) {
        const {real,imag} = asComplex(value), round = type==='complex64' ? Math.fround : Number;
        return complex(round(real),round(imag));
    }
    value = realPart(value);
    if (type==='float16') return roundHalf(Number(value));
    if (type==='float32') return Math.fround(Number(value));
    if (type==='float64') return Number(value);
    const [bits,signed] = integers[type];
    if (typeof value==='bigint') return compactInteger(signed?BigInt.asIntN(bits,value):BigInt.asUintN(bits,value));
    if (!Number.isFinite(value)) return signed && bits>=32 ? -(2**(bits-1)) : 0;
    const whole = Math.trunc(value);
    if (fitsInteger(whole,type)) return whole || 0;
    if (bits===64) return compactInteger(signed?BigInt.asIntN(64,BigInt(whole)):BigInt.asUintN(64,BigInt(whole)));
    const scale=2**bits, residue=((whole%scale)+scale)%scale;
    return signed && residue>=scale/2 ? residue-scale : residue;
}

export const maskRound = type => type==='float16' ? roundHalf : componentType(type)==='float32' ? Math.fround : value=>value;
export function maskAbs(type) {
    if (isComplexType(type)) {
        const round=maskRound(type);
        return value=>round(magnitude(asComplex(value)));
    }
    return isIntegerType(type) ? value=>Number(castNumber(
        typeof value==='bigint' ? (value<0n?-value:value) : Math.abs(value),type)) : Math.abs;
}

const integerOps = new Set(['+','-','*','//','%','mod','**','neg','pos','abs','~','&','|','^','<<','>>']);
export const exactIntegerOp = op => integerOps.has(op);
const maxResultBits = 1_000_000;

export function integerArithmetic(op,first,second,typed) {
    const a=BigInt(first), b=second===undefined?0n:BigInt(second);
    const bits=typed?integers[typed][0]:0;
    const narrow = value => typed ? castNumber(value,typed) : compactInteger(value);
    let value;
    switch(op) {
        case '+': value=a+b; break;
        case '-': value=a-b; break;
        case '*': value=a*b; break;
        case '//':
        case '%':
        case 'mod': {
            if (!b) {
                if (typed) return 0;
                throw new Error('integer division or modulo by zero');
            }
            const r=a%b, differs=(a<0n)!==(b<0n);
            value=op==='//' ? a/b-(differs && r!==0n?1n:0n) : differs && r!==0n ? r+b : r;
            break;
        }
        case '**': {
            if (b<0n) throw new Error('integers to negative integer powers are not allowed');
            if (typed) {
                let base=BigInt.asUintN(bits,a), exponent=b;
                value=1n;
                while (exponent) {
                    if (exponent&1n) value=BigInt.asUintN(bits,value*base);
                    exponent>>=1n;
                    if (exponent) base=BigInt.asUintN(bits,base*base);
                }
            } else {
                const magnitude=a<0n?-a:a;
                if (magnitude<=1n) value = !b || a===1n || a===-1n && !(b&1n) ? 1n : a;
                else {
                    if (b*BigInt(magnitude.toString(2).length)>maxResultBits) throw new Error('integer result is too large');
                    value=a**b;
                }
            }
            break;
        }
        case '<<':
        case '>>': {
            if (typed && (b<0n || b>=bits)) value=op==='>>' && a<0n?-1n:0n;
            else {
                if (b<0n) throw new Error('negative shift count');
                if (op==='<<' && a && b>maxResultBits) throw new Error('integer result is too large');
                value=op==='<<' ? (a?a<<b:0n) : a>>b;
            }
            break;
        }
        case 'neg': value=-a; break;
        case 'pos': value=a; break;
        case 'abs': value=a<0n?-a:a; break;
        case '&': value=a&b; break;
        case '|': value=a|b; break;
        case '^': value=a^b; break;
        case '~': value=~a; break;
        default: throw new Error('invalid integer operation');
    }
    return narrow(value);
}
