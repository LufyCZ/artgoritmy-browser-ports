export class EOverflow extends Error {constructor(){super('Floating point overflow');}}

// The display range uses Single endpoints, a stored Double increment and
// extended multiply/add before the result is stored as a Single.
const bits = new DataView(new ArrayBuffer(8));

function dyadic(value) {
  bits.setFloat64(0, value);
  const raw = bits.getBigUint64(0), exponent = Number((raw >> 52n) & 2047n);
  const fraction = raw & ((1n << 52n) - 1n);
  const n = exponent ? (1n << 52n) | fraction : fraction;
  return [raw >> 63n ? -n : n, exponent ? exponent - 1075 : -1074];
}

function nearest(n, d) {
  const q = n / d, twice = 2n * (n % d);
  return q + (twice > d || (twice === d && (q & 1n)) ? 1n : 0n);
}

function roundDyadic(n, exponent, precision, minExponent = -Infinity) {
  if (!n) return [n, exponent];
  const positive = n < 0n ? -n : n;
  const shift = Math.max(positive.toString(2).length - precision, minExponent - exponent);
  if (shift <= 0) return [n, exponent];
  const q = nearest(positive, 1n << BigInt(shift));
  return [n < 0n ? -q : q, exponent + shift];
}

function add([a, ae], [b, be]) {
  const exponent = Math.min(ae, be);
  return roundDyadic((a << BigInt(ae - exponent)) + (b << BigInt(be - exponent)), exponent, 64);
}

function divideSignificand([n, exponent], d, minExponent = -Infinity) {
  if (!n) return [0n, 0];
  const positive = n < 0n ? -n : n;
  let log = positive.toString(2).length - d.toString(2).length;
  if (log >= 0 ? positive < (d << BigInt(log)) : (positive << BigInt(-log)) < d) log--;
  const shift = Math.min(63 - log, exponent - minExponent);
  const q = shift < 0 ? nearest(positive, d << BigInt(-shift)) : nearest(positive << BigInt(shift), d);
  return [n < 0n ? -q : q, exponent - shift];
}

// Pan and aspect adaptation store the scaled span as a Single only after
// extended subtraction, multiplication and division.
export function scaledSpanSingle(from, to, multiplier, divisor) {
  if (![from,to,multiplier].every(Number.isFinite)) return (to-from)*multiplier/divisor;
  const span = add(dyadic(to), dyadic(-from));
  const product = multiplyExtended(span, dyadic(multiplier));
  const [n,e] = divideSignificand(product, BigInt(divisor));
  const [single,se] = roundDyadic(n,e,24,-149);
  return single===0n&&n<0n ? -0 : toNumber([single,se]);
}

// Normalizing within an ascending color span stores a Single after the
// extended differences and quotient. Replay the extended operations
// when binary64 error can affect which side of a midpoint is selected.
export function normalizeSingle(value, from, to) {
  const estimate = (value-from)/(to-from);
  const rounded = Math.fround(estimate);
  if (!Number.isFinite(estimate) || estimate===0) return rounded;
  const uncertainty = Math.abs(estimate)*4*Number.EPSILON;
  if (Math.fround(estimate-uncertainty)===Math.fround(estimate+uncertainty)) return rounded;
  const [numerator,ne] = add(dyadic(value),dyadic(-from));
  const [denominator,de] = add(dyadic(to),dyadic(-from));
  const [quotient,qe] = divideSignificand([numerator,ne-de],denominator);
  const [single,se] = roundDyadic(quotient,qe,24,-149);
  return single===0n&&quotient<0n ? -0 : toNumber([single,se]);
}

export function sampleAxis(from, to, count) {
  const samples = new Float32Array(count);
  if (!count) return samples;
  if (!Number.isFinite(from) || !Number.isFinite(to)) {
    const step = (to - from) / count;
    for (let i = 0; i < count; i++) samples[i] = from + i * step;
    return samples;
  }
  const start = dyadic(from);
  const [step, exponent] = dyadic(toNumber(divideSignificand(add(dyadic(to), dyadic(-from)), BigInt(count))));
  for (let i = 0; i < count; i++) {
    const product = roundDyadic(BigInt(i) * step, exponent, 64);
    const [sum, sumExponent] = add(start, product);
    const [value, valueExponent] = roundDyadic(sum, sumExponent, 24, -149);
    samples[i] = value === 0n && sum < 0n ? -0 : Number(value) * 2 ** valueExponent;
  }
  return samples;
}

// FSIN and FCOS reduce against a truncated 66-bit pi/2. Reduce the Single
// input in integers so binary64's more accurate pi does not change phase
// near the x87 instruction limit. Only the small polynomial input is double.
const halfPi = 0x3243f6a8885a308d3n;
function reduceLargeTrig(magnitude) {
  const [n, exponent] = dyadic(magnitude);
  const scaled = n << BigInt(exponent + 65);
  const q = nearest(scaled, halfPi);
  return [Number(scaled - q * halfPi) * 2 ** -65, Number(q & 3n)];
}

function trig(value, cosine) {
  const magnitude = Math.abs(value);
  if (Number.isNaN(magnitude)) return NaN;
  if (magnitude >= 2 ** 63) return 0;
  if (magnitude < 2 ** 16) return cosine ? Math.cos(value) : Math.sin(value);
  const [r, q] = reduceLargeTrig(magnitude);
  const quadrant = (q + (cosine ? 1 : 0)) & 3;
  const out = quadrant & 1 ? Math.cos(r) : Math.sin(r);
  return (quadrant & 2 ? -out : out) * (value < 0 && !cosine ? -1 : 1);
}

export const sinX87 = value => trig(value, false);
export const cosX87 = value => trig(value, true);

// Delphi Math TAN/COTAN both use FPTAN. Odd multiples of pi/2 invert
// the reduced tangent and change its sign. The parser guards FPTAN's
// out-of-range operands with the original FSIN/FCOS zero checks.
export function tanX87(value) {
  const magnitude = Math.abs(value);
  if (magnitude < 2 ** 16) return Math.tan(value);
  if (!(magnitude < 2 ** 63)) return NaN;
  const [r, q] = reduceLargeTrig(magnitude);
  const t = Math.tan(r);
  return (q & 1 ? -1 / t : t) * (value < 0 ? -1 : 1);
}

const extendedMinExponent = -16445; // minimum x87 subnormal exponent

function multiplyExtended([a,ae],[b,be]) {
  const [m,e]=roundDyadic(a*b,ae+be,64,extendedMinExponent);
  if(m && (m<0n?-m:m).toString(2).length-1+e>16383)throw new EOverflow();
  return [m,e];
}

function reciprocalExtended([n,e]) {
  const m=n<0n?-n:n;
  const log=-(m.toString(2).length-Number((m&(m-1n))===0n));
  const exponent=Math.max(-e+log-63,extendedMinExponent),shift=-e-exponent;
  const q=shift>=0?nearest(1n<<BigInt(shift),m):nearest(1n,m<<BigInt(-shift));
  return [n<0n?-q:q,exponent];
}

const one = [1n, 0];
const negate = ([n, e]) => [-n, e];
const toNumber = ([n, e]) => Number(n) * 2 ** e;

const decimalPowers=new Map();
function decimalPower(exponent) {
  if(!decimalPowers.has(exponent))decimalPowers.set(exponent,roundDyadic(10n**BigInt(exponent),0,64));
  return decimalPowers.get(exponent);
}

function decimalMantissa(digits) {
  let value=[0n,0];
  for(const digit of digits){
    if(digit!=='.')value=add(multiplyExtended(value,[10n,0]),[BigInt(digit),0]);
  }
  return value;
}

function scaleDecimal(value,scale) {
  if(scale<=-5120)return [0n,0];
  if(scale>=5120)throw new EOverflow();
  if(value[0]===0n)return value;
  const magnitude=Math.abs(scale);
  for(const power of [magnitude%32,(magnitude>>5&15)*32,(magnitude>>9)*512]){
    if(!power)continue;
    const coefficient=decimalPower(power);
    if(scale>0)value=multiplyExtended(value,coefficient);
    else{
      const [m,e]=coefficient;
      value=divideSignificand([value[0],value[1]-e],m,extendedMinExponent);
    }
  }
  return value;
}

function storeDecimalSingle([n,e],negative=false){
  const single=toNumber(roundDyadic(n,e,24,-149));
  if(single>=2**128)throw new EOverflow();
  return negative?-single:single;
}

// Delphi Val accumulates each digit in extended precision, then scales
// using its three pre-rounded power tables before the parser stores a
// Single. Going through binary64 first can erase a Single midpoint tie.
export function decimalSingleX87(text) {
  const [mantissa,exponent]=text.toLowerCase().split('e');
  const point=mantissa.indexOf('.');
  const fraction=point<0?0:mantissa.length-point-1;
  let scale=-fraction;
  if(exponent!==undefined) {
    // The scanner accumulates the explicit exponent in a signed 32-bit
    // register and sign-extends the low byte of the fractional count.
    const sign=exponent[0]==='-'?-1:1;
    let power=0;
    for(let i=/^[+-]/.test(exponent)?1:0;i<exponent.length;i++)
      power=(Math.imul(power,10)+Number(exponent[i]))|0;
    scale=(((scale<<24)>>24)+sign*power)|0;
  }
  return storeDecimalSingle(scaleDecimal(decimalMantissa(mantissa),scale));
}

const editPatterns=new Map();
export function strToExtended(text,separator) {
  const invalid=()=>{
    const error=new Error("'"+text+"' is not a valid floating point value");
    error.name='EConvertError';
    return error;
  };
  if(!editPatterns.has(separator)){
    const escaped=separator.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    editPatterns.set(separator,new RegExp(`^ *([+-]?)(\\d*)(?:${escaped}(\\d*))?(?:[eE]([+-]?\\d*))? *(?![\\s\\S])`));
  }
  const match=editPatterns.get(separator).exec(text);
  // StrToFloat consumes a separator even if no digits were supplied.
  if(!match||(!match[2]&&match[3]===undefined))throw invalid();
  const fraction=match[3]??'',exponent=Number(match[4])||0;
  // Unlike Val, the edit parser stops consuming the exponent once it
  // reaches 500. The last consumed digit can take it as far as 4999.
  if(Math.abs(exponent)>4999)throw invalid();
  try{
    const [significand,shift]=scaleDecimal(decimalMantissa(match[2]+fraction),exponent-fraction.length);
    return {significand,shift,negative:match[1]==='-'};
  }catch(error){
    if(error instanceof EOverflow)throw invalid();
    throw error;
  }
}

export function extendedToSingle({significand,shift,negative},divisor=1) {
  const extended=[significand,shift];
  const value=divisor===1?extended:divideSignificand(extended,BigInt(divisor),extendedMinExponent);
  return storeDecimalSingle(value,negative);
}

// The parser's remainder is a signed Int64 truncation followed by an
// extended product and subtraction, not FPREM or JavaScript's % operator.
export function moduloX87(dividend, divisor) {
  const estimate=dividend/divisor;
  // With Single operands, division near a nonzero integer cannot come
  // within the binary64 rounding distance here. The truncated quotient
  // times the divisor has at most 50 significant bits.
  if(Math.abs(estimate)<2**26)return dividend-(Math.trunc(estimate)||0)*divisor;
  if(!Number.isFinite(estimate))return NaN;
  const [a,ae]=dyadic(dividend),[b,be]=dyadic(divisor);
  const [q,qe]=divideSignificand([b<0n?-a:a,ae-be],b<0n?-b:b);
  const whole=qe>=0?q<<BigInt(qe):q/(1n<<BigInt(-qe));
  if(whole<-(1n<<63n)||whole>=(1n<<63n))return NaN;
  const product=multiplyExtended([whole,0],[b,be]);
  const [n,e]=add([a,ae],negate(product));
  return toNumber(roundDyadic(n,e,24,-149));
}

function sqrtExtended([n, exponent]) {
  const scale = Math.floor((n.toString(2).length - 1 + exponent) / 2) - 63;
  const radicand = n << BigInt(exponent - 2 * scale);
  let root = 1n << 64n;
  // Integer Newton iteration gives the floor before the half-step test.
  for (;;) {
    const next = (root + radicand / root) >> 1n;
    if (next >= root) break;
    root = next;
  }
  const midpoint = 2n * root + 1n;
  return [4n * radicand > midpoint * midpoint ? root + 1n : root, scale];
}

export function hypotX87(x, y) {
  const small = Math.min(Math.abs(x), Math.abs(y)), large = Math.max(Math.abs(x), Math.abs(y));
  if (small === 0 || !Number.isFinite(large)) return large;
  // Both operands are Single, so their squares are exact in binary64.
  const estimate = Math.sqrt(small * small + large * large);
  const ulp = 2 ** Math.max(-149, Math.floor(Math.log2(estimate)) - 23);
  const units = estimate / ulp;
  // Binary64 and extended errors can affect the final Single only close
  // to a midpoint. In that band replay the original DIV/MUL/ADD/SQRT/MUL.
  if (Math.abs(units - Math.floor(units) - .5) > 2 ** -24) return estimate;
  const [a, ae] = dyadic(small), [b, be] = dyadic(large);
  const ratio = divideSignificand([a, ae - be], b);
  const root = sqrtExtended(add(one, multiplyExtended(ratio, ratio)));
  const [n, e] = multiplyExtended([b, be], root);
  return toNumber(roundDyadic(n, e, 24, -149));
}

// For small operands the Exp routine has a zero FSCALE exponent. F2XM1
// produces the increment, then FADD rounds 1 + increment to extended.
// Keep that rounding through the Delphi hyperbolic formulas: in this range
// using Math.sinh/tanh directly would remove the original cancellation.
function expNearOne(value) {
  return add(one, dyadic(Math.expm1(value)));
}

// Delphi stores exp(x), halves it, then divides ±1/4 by that result.
// Below 1.5 minimum subnormals, exp(x) rounds to at most one minimum
// subnormal and halving it rounds to zero. The division is then
// undefined, whereas a nonzero denominator can still cause overflow.
const expHalfZeroLimit = extendedMinExponent * Math.LN2 + Math.log(1.5);

export function coshX87(value) {
  if (value < expHalfZeroLimit) return NaN;
  return (Math.exp(value) + Math.exp(-value)) / 2;
}

export function sinhX87(value) {
  if (value < expHalfZeroLimit) return NaN;
  if (!(Math.abs(value) < 2 ** -12)) return Math.sinh(value);
  const exp = expNearOne(value);
  return toNumber(add(exp, negate(reciprocalExtended(exp)))) / 2;
}

export function tanhX87(value) {
  if (!(Math.abs(value) < 2 ** -12)) return Math.tanh(value);
  const exp = expNearOne(value);
  const square = multiplyExtended(exp, exp);
  return toNumber(add(square, negate(one))) / toNumber(add(square, one));
}

// Delphi ArcTanh uses LnXP1(2*abs(x)/(1-abs(x)))/2 and then applies
// the sign. Forming (1+x)/(1-x) in binary64 erases small Single inputs.
export function atanhX87(value) {
  const magnitude=Math.abs(value);
  if(!(magnitude<1))return NaN;
  if(magnitude===0)return 0;
  const [a,e]=dyadic(magnitude);
  const [denominator,de]=add(one,[-a,e]);
  const argument=divideSignificand([a,e+1-de],denominator);
  const x=toNumber(argument);
  const logarithm=x<.25?Math.log1p(x):Math.log(toNumber(add(one,argument)));
  return value<0?-logarithm/2:logarithm/2;
}

// ANG first stores FPATAN(y/x) + Pi/2 as a Single. The negative-x
// correction adds Pi only *after* that store. When atan is close to
// -Pi/2, computing both terms in binary64 erases the visible angle.
const angleHalfPi = [0xc90fdaa22168c235n,-63];
const anglePi = [angleHalfPi[0],-62];
const angleUnit = 1n<<96n;
// Inversion uses the same truncated 66-bit constant as the measured
// x87 trigonometric reduction, not mathematical pi rounded at this scale.
const angleHalfPiFixed = halfPi<<31n;
function arcTangentExtended([n,e]) {
  const magnitude=n<0n?-n:n;
  const numerator=e>=0?magnitude<<BigInt(e):magnitude;
  const denominator=e<0?1n<<BigInt(-e):1n;
  const invert=numerator>denominator;
  let x=invert?angleUnit*denominator/numerator:angleUnit*numerator/denominator;
  let offset=0n;
  if(x>angleUnit/2n){
    x=angleUnit*(x-angleUnit)/(x+angleUnit);
    offset=angleHalfPiFixed/2n;
  }
  const square=x*x/angleUnit;
  let term=x,result=x;
  for(let k=3n;term;k+=2n){
    term=-(term*square/angleUnit);
    result+=term/k;
  }
  result+=offset;
  if(invert)result=angleHalfPiFixed-result;
  return roundDyadic(n<0n?-result:result,-96,64);
}

export function angleX87(y,x) {
  if(x===0)return NaN;
  const estimate=Math.atan(y/x)+Math.PI/2;
  const ulp=2**Math.max(-149,Math.floor(Math.log2(estimate))-23);
  const midpoint=(Math.floor(estimate/ulp)+.5)*ulp;
  let first;
  if(estimate>2**-12&&Math.abs(estimate-midpoint)>16*Number.EPSILON)first=Math.fround(estimate);
  else {
    const [a,ae]=dyadic(y),[b,be]=dyadic(x);
    const ratio=divideSignificand([b<0n?-a:a,ae-be],b<0n?-b:b);
    const [n,e]=add(arcTangentExtended(ratio),angleHalfPi);
    first=toNumber(roundDyadic(n,e,24,-149));
  }
  if(x>0)return first;
  const [n,e]=add(dyadic(first),anglePi);
  return toNumber(roundDyadic(n,e,24,-149));
}

// The logarithmic branch is Ln via FLDLN2/FYL2X, an extended product
// with the exponent, and Exp via FLDL2E/FMUL/FRNDINT/F2XM1/FADD/FSCALE.
// Keep the rounded x87 constants and stores, including the FADD after
// F2XM1. Even a correctly rounded mathematical power can store the
// opposite Single at a midpoint.
const logPowerBits = 128;
const logPowerUnit = 1n << BigInt(logPowerBits);
// floor(2^128 * ln(2)), distinct from the constants the instructions load.
const logPowerLn2 = 0xb17217f7d1cf79abc9e3b39803f2f6afn;
const x87Ln2 = [0xb17217f7d1cf79acn,-64];
const x87Log2e = [0xb8aa3b295c17f0bcn,-63];

function log2Fixed([n,e]) {
  const length=n.toString(2).length-1, unit=1n<<BigInt(length);
  // ln(m) = 2*atanh((m-1)/(m+1)), with 1 <= m < 2.
  const z=(n-unit)*logPowerUnit/(n+unit);
  const square=z*z/logPowerUnit;
  let ln=z, term=z;
  for(let k=3n;term;k+=2n){
    term=term*square/logPowerUnit;
    ln+=term/k;
  }
  return BigInt(length+e)*logPowerUnit+2n*ln*logPowerUnit/logPowerLn2;
}

function naturalLogExtended(value) {
  return roundDyadic(log2Fixed(value)*x87Ln2[0],x87Ln2[1]-logPowerBits,64);
}

function gaussianRadius(u,v) {
  const first=dyadic(u),second=dyadic(v);
  return add(multiplyExtended(first,first),multiplyExtended(second,second));
}

export function randGaussianX87(random,mean,stddev) {
  let u,v,radius,extended;
  do {
    u=2*random.Random()-1;
    v=2*random.Random()-1;
    radius=u*u+v*v;
    extended=Math.abs(radius-1)<=Number.EPSILON?gaussianRadius(u,v):null;
  } while(extended?add(extended,negate(one))[0]>=0n:radius>=1);

  const log=Math.log(radius);
  const contribution=Math.sqrt(-2*log/radius)*u*stddev;
  const estimate=contribution+mean;
  if(!Number.isFinite(estimate))return estimate;
  const magnitude=Math.abs(estimate),scale=Math.abs(contribution)+Math.abs(mean);
  const ulp=2**Math.max(-149,Math.floor(Math.log2(magnitude))-23);
  const midpoint=(Math.floor(magnitude/ulp)+.5)*ulp;
  // The parser stores a Single after the mean is added. Close to a
  // midpoint, especially after cancellation or near a unit radius,
  // retain the native stores.
  const roundoff=(scale+Math.abs(contribution/log))*8*Number.EPSILON;
  if(!extended&&Math.abs(magnitude-midpoint)>roundoff)return estimate;
  const [r,re]=extended??gaussianRadius(u,v);
  const [ln,le]=naturalLogExtended([r,re]);
  const root=sqrtExtended(divideSignificand([-ln,le+1-re],r));
  const deviation=multiplyExtended(multiplyExtended(root,dyadic(u)),dyadic(stddev));
  const [n,e]=add(deviation,dyadic(mean));
  const [single,se]=roundDyadic(n,e,24,-149);
  return single===0n&&n<0n?-0:toNumber([single,se]);
}

function exp2MinusOneExtended([n,e]) {
  // F2XM1 receives only the reduced exponent in [-1/2, 1/2].
  // Compute exp(r*ln(2))-1 directly to retain small increments.
  const shift=BigInt(e+logPowerBits);
  const fixed=shift>=0n?n<<shift:n/(1n<<-shift);
  const x=fixed*logPowerLn2/logPowerUnit;
  let term=x, sum=x;
  for(let k=2n;term;k++){
    term=term*x/(k*logPowerUnit);
    sum+=term;
  }
  return roundDyadic(sum,-logPowerBits,64);
}

let lastLogBase, lastLogExponent, lastLogResult;
function logarithmicPower(base,exponent) {
  if(base===lastLogBase&&exponent===lastLogExponent)return lastLogResult;
  const estimate=Math.pow(base,exponent);
  if(!(estimate>=2**-151&&estimate<=2**129))return estimate;
  // Away from a Single midpoint, the binary64 estimate and the much
  // smaller errors from the extended-precision sequence select the
  // same stored Single. Fall back only in that narrow band.
  const step=2**Math.max(-149,Math.floor(Math.log2(estimate))-23);
  const units=estimate/step;
  if(Math.abs(units-Math.floor(units)-0.5)>2**-23)return estimate;
  const ln=naturalLogExtended(dyadic(base));
  const arg=multiplyExtended(dyadic(exponent),ln);
  const scaled=multiplyExtended(arg,x87Log2e);
  const [i,ie]=roundDyadic(scaled[0],scaled[1],64,0);
  const fraction=add(scaled,[-i,ie]);
  const [m,me]=add(one,exp2MinusOneExtended(fraction));
  const whole=Number(i)*2**ie;
  lastLogBase=base;lastLogExponent=exponent;
  return lastLogResult=toNumber(roundDyadic(m,me+whole,24,-149));
}

// Delphi Math Power calls IntPower only for integral exponents within
// +/-MaxInt. Otherwise it evaluates Exp(exponent * Ln(base)); a negative
// base in that path raises an invalid-operation error instead of yielding
// the mathematically real result for an integer exponent.
export function powerX87(base,exponent) {
  if(exponent===0)return 1;
  if(base===0)return exponent>0?0:NaN;
  if(!Number.isInteger(exponent)||Math.abs(exponent)>0x7fffffff)return base<0?NaN:logarithmicPower(base,exponent);
  if(exponent===1)return base;
  if(exponent===2)return base*base; // exact product of two Single operands
  let factor=dyadic(base),result=[1n,0];
  for(let n=Math.abs(exponent);n;){
    if(n&1)result=multiplyExtended(result,factor);
    n>>>=1;
    if(n)factor=multiplyExtended(factor,factor);
  }
  // The original computes the positive power first. Overflow there has
  // already raised; masked underflow here can leave a zero divisor.
  if(exponent<0){
    if(result[0]===0n)return NaN;
    result=reciprocalExtended(result);
  }
  const [n,e]=roundDyadic(result[0],result[1],24,-149);
  return n===0n?(base<0&&(exponent&1)?-0:0):Number(n)*2**e;
}
