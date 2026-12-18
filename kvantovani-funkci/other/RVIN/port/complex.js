// NumPy evaluates real arrays as real unless an operand supplies a complex
// dtype. Keep the existing scalar fast path and promote explicit complex
// operands, rather than turning real-domain NaNs into complex values.
export const pair = (real,imag) => ({real,imag});
export const isComplex = value => value !== null && typeof value === 'object';
export const realPart = value => isComplex(value) ? value.real : value;
export const imaginaryPart = value => isComplex(value) ? value.imag : 0;
const asPair = value => isComplex(value) ? value : pair(value,0);

export function add(a,b) {
  if(!isComplex(a)&&!isComplex(b))return a+b;
  if(!isComplex(a))return pair(a+b.real,b.imag);
  if(!isComplex(b))return pair(a.real+b,a.imag);
  return pair(a.real+b.real,a.imag+b.imag);
}

export function multiply(a,b) {
  if(!isComplex(a)&&!isComplex(b))return a*b;
  a=asPair(a);b=asPair(b);
  return pair(a.real*b.real-a.imag*b.imag,a.real*b.imag+a.imag*b.real);
}

function divide(a,b) {
  a=asPair(a);b=asPair(b);
  const {real:ar,imag:ai}=a,{real:br,imag:bi}=b;
  // Scale by the larger component to avoid squaring extreme divisors.
  if(Math.abs(br)>=Math.abs(bi)){
    const ratio=bi/br,denominator=br+bi*ratio;
    return pair((ar+ai*ratio)/denominator,(ai-ar*ratio)/denominator);
  }
  const ratio=br/bi,denominator=bi+br*ratio;
  return pair((ar*ratio+ai)/denominator,(ai*ratio-ar)/denominator);
}

export const magnitude = value => isComplex(value) ? Math.hypot(value.real,value.imag) : Math.abs(value);

const exponential = ({real,imag}) => {
  const scale=Math.exp(real);
  return pair(scale*Math.cos(imag),scale*Math.sin(imag));
};
const logarithm = z => pair(Math.log(magnitude(z)),Math.atan2(z.imag,z.real));

export function principalLambertW(real,imag=0) {
  const branchPoint=-1/Math.E;
  // The rounded double is below the exact branch point by this amount.
  const distance=(real-branchPoint)-1.2428753672788363e-17;
  if(Math.hypot(distance,imag)<1e-8){
    const delta=multiply(2*Math.E,pair(distance,imag));
    const p=power(delta,.5);
    const tail=add(-1/3,multiply(p,add(11/72,multiply(-43/540,p))));
    const value=add(-1,add(p,multiply(delta,tail)));
    return imag===0&&distance>0?value.real:value;
  }
  if(imag===0&&real>branchPoint){
    if(real===0||real===Infinity)return real;
    const p=Math.sqrt(2*Math.E*distance);
    const log=Math.log(real);
    let w=real<-.25?-1+p-p*p/3:real<3?Math.log1p(real):log-Math.log(log);
    for(let i=0;i<60;i++){
      // Halley's update, divided through by exp(w) to avoid overflow.
      const error=w-real*Math.exp(-w),slope=1+w;
      if(slope===0)return w;
      const next=w-error/(slope-(w+2)*error/(2*slope));
      if(Math.abs(next-w)<=Number.EPSILON*Math.abs(next))return next;
      w=next;
    }
    return w;
  }
  const z=pair(real,imag),size=magnitude(z);
  if(!Number.isFinite(size))return null;
  const branch=multiply(Math.E,pair(distance,imag));
  let w;
  if(size<.3)w=z;
  else if(magnitude(branch)<.5||imag===0&&real>-2){
    // The local expansion at -1/e chooses the principal square root.
    const p=power(multiply(2,branch),.5);
    w=add(-1,add(p,multiply(-2/3,branch)));
  }else if(size<2&&real>=-.5)w=logarithm(add(1,z));
  else {
    const log=logarithm(z);
    w=add(log,multiply(-1,logarithm(log)));
  }
  for(let i=0;i<60;i++){
    const error=subtract(w,multiply(z,exponential(multiply(-1,w))));
    const slope=add(1,w);
    const correction=divide(multiply(add(2,w),error),multiply(2,slope));
    const step=divide(error,subtract(slope,correction));
    const next=subtract(w,step);
    if(magnitude(step)<=Number.EPSILON*magnitude(next))return next;
    w=next;
  }
  return Number.isFinite(magnitude(w))?w:null;
}
const sine = ({real,imag}) => pair(Math.sin(real)*Math.cosh(imag),Math.cos(real)*Math.sinh(imag));
const cosine = ({real,imag}) => pair(Math.cos(real)*Math.cosh(imag),-Math.sin(real)*Math.sinh(imag));
const signed=(value,sign)=>sign<0||Object.is(sign,-0)?-value:value;
const complexOne=pair(1,0);
const complexI=pair(0,1);
const timesI=z=>pair(-z.imag,z.real);
const subtract=(a,b)=>pair(a.real-b.real,a.imag-b.imag);
function legacyHypot(x,y) {
  const a=Math.max(Math.abs(x),Math.abs(y)),b=Math.min(Math.abs(x),Math.abs(y));
  if(a===0||Math.abs(x)===Infinity||Math.abs(y)===Infinity)return a===0?0:Infinity;
  const q=b/a;
  return a*Math.sqrt(1+q*q);
}
const legacyLog=({real,imag})=>pair(Math.log(legacyHypot(real,imag)),Math.atan2(imag,real));
function legacySqrt({real,imag}){
  if(real===0&&imag===0)return pair(0,imag);
  if(Math.abs(imag)===Infinity)return pair(Infinity,imag);
  if(real===Infinity)return pair(Infinity,Number.isFinite(imag)?signed(0,imag):NaN);
  if(real===-Infinity)return pair(Number.isFinite(imag)?0:NaN,signed(Infinity,imag));
  if(Number.isNaN(real))return pair(NaN,NaN);
  const scale=Math.max(Math.abs(real),Math.abs(imag))>=Number.MAX_VALUE/(1+Math.SQRT2)?0.25:1;
  const a=real*scale,b=imag*scale,t=Math.sqrt((Math.abs(a)+legacyHypot(a,b))/2),factor=scale===1?1:2;
  // The archived fallback rescales the stored real component only.
  return a>=0?pair(t*factor,b/(2*t)):pair(Math.abs(b)/(2*t)*factor,signed(t,b));
}
function legacyQuotient(a,b){
  const d=b.real*b.real+b.imag*b.imag;
  return pair((a.real*b.real+a.imag*b.imag)/d,(a.imag*b.real-a.real*b.imag)/d);
}
function smallInverseSeries(z,coefficients){
  const square=multiply(z,z);
  let term=complexOne;
  for(const c of coefficients){
    const p=multiply(term,square);
    term=pair(1+p.real*c,p.imag*c);
  }
  return multiply(term,z);
}
// NumPy 1.8 funcs.inc.src uses these log/sqrt formulas and a series
// near zero. The order also preserves the tiny signed residual from
// asinh on the imaginary axis, which affects RVIN's sign plots.
// NumPy attribution and terms are in 3rdparty/numpy-LICENSE.txt.
const smallComplex=z=>Math.abs(z.real)<=1e-3&&Math.abs(z.imag)<=1e-3;
const inverseTrigRoot=z=>legacySqrt(subtract(complexOne,multiply(z,z)));
function inverseSine(z){
  if(smallComplex(z))return smallInverseSeries(z,[25/42,9/20,1/6]);
  const l=legacyLog(add(timesI(z),inverseTrigRoot(z)));
  return pair(l.imag,-l.real);
}
function inverseCosine(z){
  const l=legacyLog(add(z,timesI(inverseTrigRoot(z))));
  return pair(l.imag,-l.real);
}
function inverseTangent(z){
  if(smallComplex(z))return smallInverseSeries(z,[-5/7,-3/5,-1/3]);
  return multiply(pair(0,.5),legacyLog(legacyQuotient(add(complexI,z),subtract(complexI,z))));
}
const hyperbolicSine=({real,imag})=>pair(Math.cos(imag)*Math.sinh(real),Math.sin(imag)*Math.cosh(real));
const hyperbolicCosine=({real,imag})=>pair(Math.cos(imag)*Math.cosh(real),Math.sin(imag)*Math.sinh(real));
function inverseSinh(z){
  if(smallComplex(z))return smallInverseSeries(z,[-25/42,-9/20,-1/6]);
  return legacyLog(add(legacySqrt(add(complexOne,multiply(z,z))),z));
}
function inverseCosh(z){
  return legacyLog(add(z,multiply(legacySqrt(add(z,complexOne)),legacySqrt(subtract(z,complexOne)))));
}
function inverseTanh(z){
  if(smallComplex(z))return smallInverseSeries(z,[5/7,3/5,1/3]);
  return multiply(pair(.5,0),legacyLog(legacyQuotient(add(complexOne,z),subtract(complexOne,z))));
}

export function power(a,b) {
  if(!isComplex(a)&&!isComplex(b))return a**b;
  const z=asPair(a),w=asPair(b);
  if(w.real===0&&w.imag===0)return pair(1,0);
  if(z.real===0&&z.imag===0)return w.imag===0&&w.real>0 ? pair(0,0) : pair(NaN,NaN);
  if(w.imag===0&&Number.isSafeInteger(w.real)){
    let n=Math.abs(w.real),factor=z,result=pair(1,0);
    while(n){
      if(n%2)result=multiply(result,factor);
      n=Math.floor(n/2);
      if(n)factor=multiply(factor,factor);
    }
    return w.real<0?divide(1,result):result;
  }
  return exponential(multiply(w,logarithm(z)));
}

export function greaterThan(a,b) {
  const re=realPart(a),other=realPart(b);
  return re>other || re===other && imaginaryPart(a)>imaginaryPart(b);
}

export function apply(name,real,values) {
  if(name==='Abs')return magnitude(values[0]);
  if(name==='re')return realPart(values[0]);
  if(name==='im')return imaginaryPart(values[0]);
  if(!values.some(isComplex)){
    if(name==='conjugate')return values[0];
    if(!real)throw new Error(`name '${name}' is not defined`);
    return real(...values);
  }
  const z=values[0];
  switch(name){
    case 'arg':return Math.atan2(z.imag,z.real);
    // NumPy 1.8 uses the sign of the first nonzero component, not z/abs(z).
    case 'sign':return pair(Math.sign(z.real===0?z.imag:z.real),0);
    case 'exp':return exponential(z);
    case 'log':return logarithm(z);
    case 'sin':return sine(z);
    case 'cos':return cosine(z);
    case 'tan':return divide(sine(z),cosine(z));
    case 'asin':return inverseSine(z);
    case 'acos':return inverseCosine(z);
    case 'atan':return inverseTangent(z);
    case 'sinh':return hyperbolicSine(z);
    case 'cosh':return hyperbolicCosine(z);
    case 'tanh':return legacyQuotient(hyperbolicSine(z),hyperbolicCosine(z));
    case 'asinh':return inverseSinh(z);
    case 'acosh':return inverseCosh(z);
    case 'atanh':return inverseTanh(z);
    case 'conjugate':return pair(z.real,-z.imag);
    default:throw new Error(`Complex arguments to '${name}' are not supported`);
  }
}
