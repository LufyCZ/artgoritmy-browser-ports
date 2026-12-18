// The bundled mpmath harmonic function adds one to the argument at its
// working precision, evaluates digamma, then adds a rounded Euler constant.
// Keep those intermediate roundings before returning the symbolic Float.
const workingBits=57n;
const inputScale=1074n;
const binary64=new DataView(new ArrayBuffer(8));
const abs=n=>n<0n?-n:n;
const bitLength=n=>BigInt(abs(n).toString(2).length);
// Euler's constant, scaled by 2**192 and rounded to 62 bits at evaluation.
const euler=0x93c467e37db0c7a4d1be3f810152cb56a1cecc3af65cc019n;
const bernoulli=[
  [1n,6n],[-1n,30n],[1n,42n],[-1n,30n],[5n,66n],[-691n,2730n],
  [7n,6n],[-3617n,510n],[43867n,798n],[-174611n,330n],[854513n,138n],
  [-236364091n,2730n],[8553103n,6n],[-23749461029n,870n],
  [8615841276005n,14322n],[-7709321041217n,510n],[2577687858367n,6n],
  [-26315271553053477373n,1919190n],[2929993913841559n,6n],
  [-261082718496449122051n,13530n],
];

function truncate(n,bits){
  const shift=bitLength(n)-bits;
  if(shift<=0n)return n;
  const magnitude=(abs(n)>>shift)<<shift;
  return n<0n?-magnitude:magnitude;
}

function roundedMagnitude(n,shift){
  if(shift<=0n)return n;
  const head=n>>shift,tail=n-(head<<shift),half=1n<<(shift-1n);
  return head+(tail>half||tail===half&&(head&1n)===1n?1n:0n);
}

function nearest(n,bits){
  const shift=bitLength(n)-bits;
  if(shift<=0n)return n;
  const magnitude=roundedMagnitude(abs(n),shift)<<shift;
  return n<0n?-magnitude:magnitude;
}

function fixedInput(n){
  binary64.setFloat64(0,n);
  const bits=binary64.getBigUint64(0);
  const exponent=bits>>52n&0x7ffn;
  const fraction=bits&0xfffffffffffffn;
  const magnitude=exponent?(fraction|0x10000000000000n)<<(exponent-1n):fraction;
  return n<0?-magnitude:magnitude;
}

function asNumber(n,scale){
  // Rescale the integer before conversion so its fixed-point representation
  // cannot overflow, including when a complex argument approaches a pole.
  const magnitude=abs(n);
  const significantShift=bitLength(n)-53n;
  const subnormalShift=scale-inputScale;
  const drop=significantShift>subnormalShift?significantShift:subnormalShift;
  const shift=drop>0n?drop:0n;
  const significand=roundedMagnitude(magnitude,shift);
  const value=Number(significand)*2**Number(shift-scale);
  return n<0n?-value:value;
}

function floorDiv(a,b){
  const q=a/b;
  return b<0n&&a%b!==0n?q-1n:q;
}

const constants=new Map();
function fixedMath(scale){
  const one=1n<<scale;
  const div=(a,b)=>a*one/b;
  const mul=(a,b)=>a*b/one;
  function inverseTangentSeries(x,hyperbolic){
    const square=mul(x,x)*(hyperbolic?1n:-1n);
    let sum=x,term=x;
    for(let odd=3n;term;odd+=2n){
      term=mul(term,square);
      sum+=term/odd;
    }
    return sum;
  }
  if(!constants.has(scale)){
    constants.set(scale,{
      ln2:2n*inverseTangentSeries(one/3n,true),
      pi:16n*inverseTangentSeries(one/5n,false)-4n*inverseTangentSeries(one/239n,false),
    });
  }
  const {ln2,pi}=constants.get(scale);
  function log(x){
    const exponent=bitLength(x)-scale-1n;
    const mantissa=x>>exponent;
    return exponent*ln2+2n*inverseTangentSeries(div(mantissa-one,mantissa+one),true);
  }
  function angle(x,y){
    const ratio=div(abs(y)<x?abs(y):x,abs(y)<x?x:abs(y));
    let atan=ratio>one/2n?pi/4n+inverseTangentSeries(div(ratio-one,ratio+one),false)
      :inverseTangentSeries(ratio,false);
    if(abs(y)>x)atan=pi/2n-atan;
    return y<0n?-atan:atan;
  }
  function sinCosPi(x){
    const remainder=x%one;
    const centered=remainder>one/2n?remainder-one:remainder < -one/2n?remainder+one:remainder;
    const a=mul(pi,centered),square=mul(a,a);
    let sine=a,cosine=one,s=a,c=one;
    for(let n=2n;s||c;n+=2n){
      s=-mul(s,square)/(n*(n+1n));
      c=-mul(c,square)/(n*(n-1n));
      sine+=s;cosine+=c;
    }
    return [sine,cosine];
  }
  function expNegative(x){
    const shift=x/ln2;
    const r=-(x%ln2);
    let sum=one,term=one;
    for(let i=1n;term;i++){
      term=mul(term,r)/i;
      sum+=term;
    }
    return sum>>shift;
  }
  return {one,div,mul,pi,log,angle,sinCosPi,expNegative};
}

function realDigamma(x,precision,scale,math){
  const {one,div,mul,pi,log,sinCosPi}=math;
  const bits=precision+10n;
  if(x<=-8n*one){
    const [sin,cos]=sinCosPi(x);
    const correction=truncate(mul(truncate(div(cos,sin),bits),truncate(pi,bits)),bits);
    return truncate(realDigamma(truncate(one-x,bits),bits,scale,math)-correction,precision);
  }
  if(x>0n&&bitLength(x)-scale>bits)
    return truncate(log(truncate(x-one,bits)),precision);
  const unit=1n<<bits;
  const shift=scale-bits;
  let z=x>>shift,sum=0n;
  const bound=bits*11n/100n+2n;
  for(let k=x/one;k<bound;k++){
    sum-=floorDiv(unit*unit,z);
    z+=unit;
  }
  z-=unit;
  sum+=truncate(log(z<<shift),bits)>>shift;
  sum+=unit*unit/(2n*z);
  const square=z*z>>bits;
  let previous=0n,power=unit;
  for(const [index,[numerator,denominator]] of bernoulli.entries()){
    power=power*square>>bits;
    const term=abs(numerator)*unit*unit/(denominator*power*BigInt(2*(index+1)));
    sum+=numerator<0n?term:-term;
    if(index>=2&&term>=previous)break;
    previous=term;
  }
  return truncate(sum<<shift,bits);
}

function complexDigamma(x,y,precision,scale,math){
  const {one,div,mul,pi,log,angle,sinCosPi,expNegative}=math;
  const bits=precision+20n;
  const round=n=>truncate(n,bits);
  if(x<=-8n*one){
    const [real,imag]=complexDigamma(round(one-x),-y,bits,scale,math);
    const [s,c]=sinCosPi(x);
    const decay=expNegative(2n*mul(pi,abs(y)));
    const denom=mul(one-decay,one-decay)+4n*mul(decay,mul(s,s));
    const cotReal=div(4n*mul(decay,mul(s,c)),denom);
    const cotImag=div((y<0n?1n:-1n)*(one-mul(decay,decay)),denom);
    return [truncate(real-round(mul(pi,cotReal)),precision),truncate(imag-round(mul(pi,cotImag)),precision)];
  }
  function logComplex(a,b){
    return [log(truncate(mul(a,a)+mul(b,b),bits+20n))/2n,angle(a,b)];
  }
  if(x>0n&&bitLength(x)-scale>bits)return logComplex(round(x-one),y).map(value=>truncate(value,precision));
  function reciprocal(a,b,numerator=one){
    const denominator=truncate(mul(a,a)+mul(b,b),bits+10n);
    return [round(div(mul(a,numerator),denominator)),round(div(-mul(b,numerator),denominator))];
  }
  let real=0n,imag=0n,z=x;
  const bound=bits*11n/100n+2n;
  for(let k=x/one;k<bound;k++){
    const [u,v]=reciprocal(z,y);
    real=round(real-u);imag=round(imag-v);
    z=round(z+one);
  }
  z=round(z-one);
  const [u,v]=logComplex(z,y);
  const [a,b]=reciprocal(z,y);
  real=round(round(real+round(u))+a/2n);
  imag=round(round(imag+round(v))+b/2n);
  const [squareReal,squareImag]=[round(mul(z,z)-mul(y,y)),2n*round(mul(z,y))];
  let p=one,q=0n;
  for(const [index,[numerator,denominator]] of bernoulli.entries()){
    [p,q]=[round(mul(p,squareReal)-mul(q,squareImag)),round(mul(p,squareImag)+mul(q,squareReal))];
    const factor=BigInt(2*(index+1));
    const [termReal,termImag]=reciprocal(round(p*factor),round(q*factor),numerator*one/denominator);
    real=round(real-termReal);imag=round(imag-termImag);
    if(index>=2&&abs(termReal)+abs(termImag)<=1n<<(scale-bits+2n))break;
  }
  return [real,imag];
}

export function symbolicHarmonic(real,imag=0){
  if(real===0&&imag===0)return [0,0];
  const realInput=fixedInput(real),imaginary=fixedInput(imag);
  // A complex number can approach a pole along an arbitrarily small
  // imaginary component. Keep enough bits for its square and for the
  // angle when one component is much larger than the other.
  const small=imag===0?0n:abs(bitLength(realInput)-bitLength(imaginary));
  const exponent=imag===0?0n:inputScale-bitLength(imaginary)+1n;
  const extra=small>exponent?small:exponent;
  const scale=extra>48n?2n*extra+96n:192n;
  const math=fixedMath(scale);
  const x=truncate(realInput+(1n<<inputScale),workingBits+5n)>>(inputScale-scale);
  if(!imaginary&&x<=0n&&x%math.one===0n)return null;
  const gamma=nearest(euler,workingBits+5n)<<(scale-192n);
  const value=imaginary
    ? complexDigamma(x,imaginary>>(inputScale-scale),workingBits,scale,math)
    : [realDigamma(x,workingBits,scale,math),0n];
  return [
    asNumber(nearest(value[0]+gamma,workingBits),scale),
    asNumber(nearest(value[1],workingBits),scale),
  ];
}
