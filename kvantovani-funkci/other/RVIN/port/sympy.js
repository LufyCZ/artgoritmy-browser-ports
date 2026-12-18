// The symbolic operations RVIN calls, with exact rational constants.
import * as complex from './complex.js';
import {polynomialRing} from './polynomial.js';
import {mutationArguments} from './mutation-order.js';
import {symbolicTrig} from './symbolic-trig.js';
import {symbolicHarmonic} from './symbolic-harmonic.js';
import {
  constructMatrix,diagonalMatrix,identityMatrix,isMatrix,matrix,matrixAdd,matrixIndex,
  matrixMethods,matrixMultiply,matrixOperation,matrixPower,matrixString
} from './matrix.js';
const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b){[a,b]=[b,a%b];}return a;};
export function Integer(n) { return Rational(BigInt(n),1n); }
export function Rational(p,q=1n) {
  p=BigInt(p);q=BigInt(q);
  if(q===0n)return p===0n?constant('nan'):constant('zoo');
  if(q<0n){p=-p;q=-q;}const g=gcd(p,q);return {op:'num',p:p/g,q:q/g};
}
export const Float=v=>({op:'float',value:Number(v)});
export const symbol=name=>({op:'symbol',name});
export const constant=name=>({op:'constant',name});
export const x=symbol('x'),y=symbol('y'),z=symbol('z');
const zero=()=>Integer(0), one=()=>Integer(1);
export const isNumber=e=>e?.op==='num'||e?.op==='float';
export const number=e=>e.op==='num'?Number(e.p)/Number(e.q):e.value;
// Rational denominators are positive. BigInt division truncates toward
// zero, so floor and ceiling adjust only a nonzero signed remainder.
const floorRatio=({p,q})=>p/q-(p%q<0n?1n:0n);
const ceilRatio=({p,q})=>p/q+(p%q>0n?1n:0n);
const bigSign=n=>n<0n?-1:n>0n?1:0;
const foldableExponent=n=>n>-10000n&&n<10000n;
function exactRoot(n,degree){
  if(n<2n)return n;
  const bits=BigInt(n.toString(2).length);
  if(degree>=bits)return null;
  // Newton iteration from an upper bound. Only a proven perfect power
  // can replace a symbolic radical, even if a float rounds to an integer.
  const shift=(bits+degree-1n)/degree;
  let x=1n<<shift;
  for(;;){
    const next=((degree-1n)*x+n/x**(degree-1n))/degree;
    if(next>=x)return x**degree===n?x:null;
    x=next;
  }
}
function integerPower(p,q,n){
  return n<0n?Rational(q**(-n),p**(-n)):Rational(p**n,q**n);
}
function mayBeComplex(e) {
  if(isNumber(e))return false;
  if(e.op==='constant')return e.name==='I'||e.name==='zoo';
  if(e.op==='symbol')return e.name!=='x'&&e.name!=='y';
  if(isCondition(e)||['Abs','re','im','arg','Heaviside'].includes(e.op))return false;
  if(e.op==='Piecewise')return e.args.some(branch=>mayBeComplex(branch.args[0]));
  // Do not assume an unresolved symbolic function has a real codomain.
  if(!['Add','Mul','Pow','conjugate','cot','sec','csc','acot'].includes(e.op)&&
    !realErrorFunctions.has(e.op)&&!Object.hasOwn(numericFunctions,e.op))return true;
  return e.args.some(mayBeComplex);
}

function projection(name,e) {
  if(!mayBeComplex(e))return name==='re'?e:zero();
  if(e.op==='constant'&&e.name==='I')return name==='re'?zero():one();
  if(e.op==='Add')return Add(...e.args.map(arg=>projection(name,arg)));
  if(e.op==='Mul'){
    const real=e.args.filter(arg=>!mayBeComplex(arg)),rest=e.args.filter(mayBeComplex);
    if(real.length)return Mul(...real,projection(name,Mul(...rest)));
  }
  return {op:name,args:[e]};
}

export function nonnegative(e) {
  if(isNumber(e))return e.op==='num'?e.p>=0n:e.value>=0;
  if(e.op==='Abs'||e.op==='exp'&&!mayBeComplex(e))return true;
  if(e.op==='Pow'){
    const [base,exponent]=e.args;
    if(exponent.op==='num'&&exponent.q===1n&&exponent.p%2n===0n&&!mayBeComplex(base))return true;
    return knownReal(exponent)&&(positive(base)||nonnegative(base)&&nonnegative(exponent));
  }
  return (e.op==='Add'||e.op==='Mul')&&e.args.every(nonnegative);
}
export function positive(e) {
  if(isNumber(e))return e.op==='num'?e.p>0n:e.value>0;
  if(e.op==='exp'&&!mayBeComplex(e))return true;
  return e.op==='Add'&&e.args.every(nonnegative)&&e.args.some(positive);
}
const isZero=e=>e?.op==='num'?e.p===0n:e?.op==='float'&&e.value===0;
const isOne=e=>e?.op==='num'?e.p===e.q:e?.op==='float'&&e.value===1;
const exactOne=e=>e.op==='num'&&e.p===e.q;
export function key(e) {
  if(e.op==='num')return `n:${e.p}/${e.q}`;
  if(e.op==='float')return `f:${e.value}`;
  if(e.op==='bool')return `b:${e.value}`;
  if(e.op==='String')return `s:${e.value}`;
  if(e.op==='Wild')return `Wild:${e.name}(${e.exclude.map(key).join(',')})`;
  if(e.op==='Poly')return `Poly:${e.data.domain}(${e.args.map(key).join(',')})`;
  return `${e.op}:${e.name??''}(${(e.args??[]).map(key).join(',')})`;
}
const compare=(a,b)=>{const ka=key(a),kb=key(b);return ka<kb?-1:ka>kb?1:0;};
function numeric(a,b,multiply=false) {
  if(a.op==='float'||b.op==='float')return Float(multiply?number(a)*number(b):number(a)+number(b));
  return multiply?Rational(a.p*b.p,a.q*b.q):Rational(a.p*b.q+b.p*a.q,a.q*b.q);
}
function numericLess(a,b){
  return a.op==='num'&&b.op==='num'?a.p*b.q<b.p*a.q:number(a)<number(b);
}
export function Add(...inputs) {
  if(inputs.some(isMatrix))return matrixAdd(inputs);
  const terms=inputs.flatMap(e=>e.op==='Add'?e.args:[e]);
  let n=zero();const groups=new Map();
  for(const e of terms) {
    if(e.op==='constant'&&e.name==='nan')return e;
    if(isNumber(e)){n=numeric(n,e);continue;}
    let coeff=one(),rest=e;
    if(e.op==='Mul'&&isNumber(e.args[0])){coeff=e.args[0];rest=e.args.length===2?e.args[1]:{op:'Mul',args:e.args.slice(1)};}
    const k=key(rest),old=groups.get(k);groups.set(k,{rest,coeff:old?numeric(old.coeff,coeff):coeff});
  }
  const args=[];
  const poles=terms.filter(e=>e.op==='constant'&&e.name==='zoo').length;
  // Complex infinity absorbs numeric addends. Symbolic addends still
  // participate in the free-symbol check before NumPy sees the pole.
  if(poles>1)return constant('nan');
  if(!poles&&!isZero(n))args.push(n);
  for(const {rest,coeff} of groups.values())if(!isZero(coeff))args.push(exactOne(coeff)?rest:Mul(coeff,rest));
  if(!args.length)return n;
  if(args.length===1)return args[0];
  return {op:'Add',args:args.sort(compare)};
}
export function Mul(...inputs) {
  if(inputs.some(isMatrix))return inputs.reduce(matrixMultiply);
  const factors=inputs.flatMap(e=>e.op==='Mul'?e.args:[e]);
  let n=one();const groups=new Map();let zoo=false;
  for(const e of factors) {
    if(e.op==='constant'&&e.name==='nan')return e;
    if(e.op==='constant'&&e.name==='zoo'){zoo=true;continue;}
    if(isNumber(e)){n=numeric(n,e,true);continue;}
    const base=e.op==='Pow'?e.args[0]:e,exp=e.op==='Pow'?e.args[1]:one(),k=key(base),old=groups.get(k);
    groups.set(k,{base,exp:old?Add(old.exp,exp):exp});
  }
  if(isZero(n))return zoo?constant('nan'):zero();
  const args=[];
  for(const {base,exp} of groups.values())if(!isZero(exp)){
    const factor=exactOne(exp)?base:Pow(base,exp);
    if(isNumber(factor))n=numeric(n,factor,true);
    else args.push(factor);
  }
  if(isZero(n))return zoo?constant('nan'):zero();
  if(zoo){
    const pole=constant('zoo');
    const unresolved=args.filter(factor=>factor.op!=='exp'&&
      !(factor.op==='constant'&&['pi','E','I'].includes(factor.name)));
    return unresolved.length?{op:'Mul',args:[pole,...unresolved].sort(compare)}:pole;
  }
  if(!exactOne(n))args.unshift(n);
  if(!args.length)return n;
  if(args.length===1)return args[0];
  const result={op:'Mul',args:args.sort((a,b)=>isNumber(a)?-1:isNumber(b)?1:compare(a,b))};
  // SymPy distributes a numeric coefficient over an Add, even without expand().
  if(result.args.length===2&&isNumber(result.args[0])&&result.args[1].op==='Add')return Add(...result.args[1].args.map(a=>Mul(result.args[0],a)));
  return result;
}
export function Pow(a,b) {
  if(isMatrix(a))return matrixPower(a,b);
  if(b.op==='num'&&isZero(b))return one();
  if(exactOne(b))return a;
  if(exactOne(a))return one();
  if(a.op==='Abs'&&b.op==='num'&&b.q===1n&&knownReal(a.args[0])){
    if(b.p%2n===0n)return Pow(a.args[0],b);
    if(b.p>1n||b.p<-1n)return Mul(Pow(a.args[0],Integer(b.p-(b.p>0n?1n:-1n))),a);
  }
  if(a.op==='constant'&&a.name==='nan')return a;
  if(a.op==='constant'&&a.name==='zoo'&&isNumber(b))return number(b)>0?a:zero();
  if(a.op==='constant'&&a.name==='I'&&b.op==='num'&&b.q===1n)
    return [one(),a,Integer(-1),{op:'Mul',args:[Integer(-1),a]}][Number((b.p%4n+4n)%4n)];
  if(a.op==='num'&&a.p<0n&&b.op==='num'&&b.p===1n&&b.q===2n)
    return Mul(constant('I'),Pow(Rational(-a.p,a.q),b));
  if(isZero(a)&&isNumber(b)){
    if(a.op==='float'&&b.op==='float'&&isZero(b))return Float(1);
    return (b.op==='num'?b.p<0n:b.value<0)?constant('zoo'):zero();
  }
  if(isNumber(a)&&isNumber(b)) {
    if(a.op==='float')return Float(a.value**number(b));
    if(b.op==='num'&&b.q===1n&&a.p===-1n&&a.q===1n)return Integer(b.p%2n===0n?1n:-1n);
    if(b.op==='num'&&foldableExponent(b.p)){
      if(b.q===1n)return integerPower(a.p,a.q,b.p);
      if(a.p>0n){
        const p=exactRoot(a.p,b.q),q=exactRoot(a.q,b.q);
        if(p!==null&&q!==null)return integerPower(p,q,b.p);
      }
    }
  }
  if(a.op==='Pow'){
    const [base,exponent]=a.args;
    if(isExactInteger(b)||nonnegative(base)&&knownReal(exponent)&&knownReal(b))
      return Pow(base,Mul(exponent,b));
    if(isExactInteger(exponent)&&exponent.p%2n===0n&&knownReal(base)&&knownReal(b))
      return Pow(call('Abs',base),Mul(exponent,b));
  }
  if(a.op==='Mul'&&b.op==='num'&&b.q===1n)return Mul(...a.args.map(v=>Pow(v,b)));
  if(a.op==='Mul'&&isNumber(b)){
    if(isZero(b))return one();
    const [coefficient,...factors]=a.args;
    if(isNumber(coefficient)){
      const negative=number(coefficient)<0;
      const magnitude=negative?negate(coefficient):coefficient;
      const rest=negative?Mul(Integer(-1),...factors):Mul(...factors);
      return Mul(Pow(magnitude,b),{op:'Pow',args:[rest,b]});
    }
  }
  return {op:'Pow',args:[a,b]};
}
export const negate=e=>Mul(Integer(-1),e);
export const divide=(a,b)=>Mul(a,Pow(b,Integer(-1)));
function logarithm(arg,base) {
  if(base && !(base.op==='constant'&&base.name==='E')) {
    if(arg.op==='num'&&arg.p>0n&&base.op==='num'&&base.q===1n&&base.p>1n) {
      // Extract full powers before building log(arg)/log(base). Exact
      // coefficients matter to the editor's free-symbol check and mutation.
      let {p,q}=arg, power=0n;
      while(p%base.p===0n){p/=base.p;power++;}
      while(q%base.p===0n){q/=base.p;power--;}
      if(power!==0n) {
        const rest=Rational(p,q);
        if(isOne(rest))return Integer(power);
        return Add(Integer(power),divide(logarithm(rest),logarithm(base)));
      }
    }
    return divide(logarithm(arg),logarithm(base));
  }
  if(isOne(arg))return zero();
  if(arg.op==='constant') {
    if(arg.name==='E')return one();
    if(arg.name==='oo')return arg;
    if(arg.name==='zoo')return constant('nan');
  }
  if(arg.op==='float')return Float(Math.log(arg.value));
  return {op:'log',args:[arg]};
}
function realRoot(a,n) {
  if(n){
    if(isNumber(a)&&number(a)<0&&n.op==='num'&&n.q===1n&&n.p>0n&&n.p%2n===1n)
      return negate(Pow(negate(a),divide(one(),n)));
    return Pow(a,divide(one(),n));
  }
  if(a.op==='Pow'&&isNumber(a.args[0])&&number(a.args[0])<0&&a.args[1].op==='num'&&
      a.args[1].p===1n&&a.args[1].q%2n===1n)
    return realRoot(a.args[0],Integer(a.args[1].q));
  return a;
}
function imaginaryFactor(e,realOnly=true){
  if(e.op==='constant'&&e.name==='I')return one();
  if(e.op!=='Mul')return null;
  const i=e.args.findIndex(a=>a.op==='constant'&&a.name==='I');
  if(i<0)return null;
  const rest=e.args.filter((_,index)=>index!==i);
  return realOnly&&rest.some(mayBeComplex)?null:Mul(...rest);
}
const isExactInteger=e=>e?.op==='num'&&e.q===1n;
function integerValued(e){
  if(isExactInteger(e))return true;
  if(e.op==='floor'||e.op==='ceiling')return knownReal(e.args[0]);
  if(e.op==='Add'||e.op==='Mul')return e.args.every(integerValued);
  return e.op==='Pow'&&isExactInteger(e.args[1])&&e.args[1].p>=0n&&integerValued(e.args[0]);
}
function roundSymbolic(name,a){
  if(isNumber(a)){
    if(a.op==='num')return Integer(name==='floor'?floorRatio(a):ceilRatio(a));
    return Integer(name==='floor'?Math.floor(a.value):Math.ceil(a.value));
  }
  const imaginary=imaginaryFactor(a);
  if(imaginary)return Mul(constant('I'),call(name,imaginary));
  if(integerValued(a))return a;
  if(a.op==='Add'){
    const real=[],imaginaryParts=[];
    let split=true;
    for(const term of a.args){
      const imaginary=imaginaryFactor(term);
      if(imaginary)imaginaryParts.push(imaginary);
      else if(!mayBeComplex(term))real.push(term);
      else {split=false;break;}
    }
    if(split&&imaginaryParts.length)
      return Add(call(name,Add(...real)),Mul(constant('I'),call(name,Add(...imaginaryParts))));
    const integers=a.args.filter(integerValued);
    if(integers.length)return Add(...integers,call(name,Add(...a.args.filter(e=>!integerValued(e)))));
  }
  return {op:name,args:[a]};
}
function combinatorial(name,args){
  const [a,b]=args;
  if(name==='binomial'){
    if(!isExactInteger(b))return null;
    if(b.p<0n)return zero();
    if(b.p===0n)return one();
    if(a.op!=='num')return null;
    if(a.q!==1n){
      if(b.p>10000n)return null;
      let numerator=1n,denominator=1n;
      for(let i=1n;i<=b.p;i++){
        numerator*=a.p-(i-1n)*a.q;
        denominator*=a.q*i;
      }
      return Rational(numerator,denominator);
    }
    if(a.p>=0n&&b.p>a.p)return zero();
    // Use the shorter product for nonnegative upper arguments.
    const k=a.p>=0n&&a.p-b.p<b.p?a.p-b.p:b.p;
    if(k>10000n)return null;
    let result=1n;
    for(let i=1n;i<=k;i++)result=result*(a.p+1n-i)/i;
    return Integer(result);
  }
  if(!isExactInteger(a)||a.p>10000n)return null;
  if(a.p<0n){
    if(name==='factorial')return constant('zoo');
    return a.p===-1n?one():null;
  }
  let result=1n;
  for(let i=a.p;i>1n;i-=name==='factorial2'?2n:1n)result*=i;
  return Integer(result);
}
function exactGamma(argument){
  if(isExactInteger(argument))return combinatorial('factorial',[Integer(argument.p-1n)]);
  if(argument.op!=='num'||argument.q!==2n||argument.p>20001n||argument.p< -19999n)return null;
  let numerator=1n,denominator=1n;
  for(let i=1n;i<argument.p;i+=2n){
    numerator*=i;
    denominator*=2n;
  }
  for(let i=argument.p;i<1n;i+=2n){
    numerator*=2n;
    denominator*=i;
  }
  return Mul(Rational(numerator,denominator),Pow(constant('pi'),Rational(1n,2n)));
}
function factorialProduct(name,base,count){
  if(!isExactInteger(count))return null;
  const length=count.p<0n?-count.p:count.p;
  const direction=name==='RisingFactorial'?1n:-1n;
  if(base.op==='num'){
    if(length>10000n)return null;
    let numerator=1n,denominator=1n;
    for(let i=0n;i<length;i++){
      const step=count.p<0n?-i-1n:i;
      numerator*=base.p+direction*step*base.q;
      denominator*=base.q;
    }
    return count.p<0n?Rational(denominator,numerator):Rational(numerator,denominator);
  }
  if(length>100n)return null;
  const factors=[];
  for(let i=0n;i<length;i++)factors.push(Add(base,Integer(direction*(count.p<0n?-i-1n:i))));
  const product=Mul(...factors);
  return count.p<0n?Pow(product,Integer(-1n)):product;
}

// Each recurrence supplies the linear multiplier of the preceding
// polynomial, the multiplier of the polynomial before it, and a divisor.
// Coefficient arrays keep the argument unexpanded until substitution.
const orthogonalRecurrences={
  chebyshevt:k=>[Integer(k===1?1:2),zero(),Integer(-1),one()],
  chebyshevu:()=>[Integer(2),zero(),Integer(-1),one()],
  legendre:k=>[Integer(2*k-1),zero(),Integer(1-k),Integer(k)],
  hermite:k=>[Integer(2),zero(),Integer(2-2*k),one()],
  laguerre:k=>[Integer(-1),Integer(2*k-1),Integer(1-k),Integer(k)],
  assoc_laguerre:(k,a)=>[Integer(-1),Add(Integer(2*k-1),a),Add(Integer(1-k),negate(a)),Integer(k)],
  gegenbauer:(k,a)=>[
    Mul(Integer(2),Add(Integer(k-1),a)),zero(),negate(Add(Integer(k-2),Mul(Integer(2),a))),Integer(k)
  ],
  jacobi:(k,a,b)=>{
    const sum=Add(a,b),difference=Add(a,negate(b));
    if(k===1)return [Add(Integer(2),sum),difference,zero(),Integer(2)];
    const s=Add(Integer(2*k),sum),previous=Add(s,Integer(-1)),before=Add(s,Integer(-2));
    return [
      Mul(previous,s,before),Mul(previous,difference,sum),
      Mul(Integer(-2),Add(Integer(k-1),a),Add(Integer(k-1),b),s),
      Mul(Integer(2*k),Add(Integer(k),sum),before)
    ];
  }
};

function orthogonalCoefficients(name,degree,parameters){
  const recurrence=orthogonalRecurrences[name];
  let older=[],previous=[one()];
  for(let k=1;k<=degree;k++){
    const [slope,intercept,back,divisor]=recurrence(k,...parameters);
    if(isZero(divisor))return null;
    const symbolicDivisor=free_symbols(divisor).size>0;
    const next=Array.from({length:k+1},(_,power)=>{
      const numerator=Add(Mul(slope,previous[power-1]??zero()),
        Mul(intercept,previous[power]??zero()),Mul(back,older[power]??zero()));
      const coefficient=divide(numerator,divisor);
      if(isNumber(coefficient))return coefficient;
      const reduced=symbolicDivisor?rationalReduce(coefficient,'cancel'):coefficient;
      return expandSymbolic('expand',reduced);
    });
    older=previous;
    previous=next;
  }
  return previous;
}

function evaluatePolynomial(coefficients,point){
  return Add(...coefficients.map((coefficient,power)=>Mul(coefficient,Pow(point,Integer(power)))));
}

const rejectsNegativeDegree=new Set(['legendre','hermite','laguerre','assoc_laguerre','assoc_legendre']);
function orthogonalPolynomial(name,args){
  const [degree]=args;
  const point=args.at(-1),parameters=args.slice(1,-1);
  if(isNumber(degree)&&number(degree)<0&&rejectsNegativeDegree.has(name))
    throw new SymbolicEvaluationError(`The index n must be nonnegative integer (got ${str(degree)})`);
  if(!isExactInteger(degree))return null;
  let n=degree.p,scale=one();
  if(n<0n){
    if(name==='gegenbauer')return zero();
    if(name==='chebyshevt')n=-n;
    else if(name==='chebyshevu'){
      if(n===-1n)return zero();
      n=-n-2n;
      scale=Integer(-1);
    }else return null;
  }
  if(n>64n||parameters.some(p=>!isNumber(p))&&n>32n)return null;
  if(name==='assoc_legendre'){
    const [order]=parameters;
    if(!isExactInteger(order))return null;
    const m=order.p<0n?-order.p:order.p;
    if(m>n)throw new SymbolicEvaluationError(
      `assoc_legendre : abs('2nd index') must be <= '1st index' (got ${n}, ${order.p})`);
    const coefficients=orthogonalCoefficients('legendre',Number(n),[]);
    const derivative=coefficients.slice(Number(m)).map((coefficient,k)=>{
      const falling=factorialProduct('FallingFactorial',Integer(BigInt(k)+m),Integer(m));
      return Mul(coefficient,falling);
    });
    const envelope=Pow(Add(one(),negate(Pow(point,Integer(2)))),Rational(m,2n));
    const normalization=order.p<0n?
      divide(combinatorial('factorial',[Integer(n-m)]),combinatorial('factorial',[Integer(n+m)])):
      Integer(m%2n?-1n:1n);
    return Mul(normalization,envelope,evaluatePolynomial(derivative,point));
  }
  const coefficients=orthogonalCoefficients(name,Number(n),parameters);
  return coefficients===null?null:Mul(scale,evaluatePolynomial(coefficients,point));
}

const chebyshevRootNames=new Set(['chebyshevt_root','chebyshevu_root']);
function chebyshevRoot(name,degree,index){
  if(!isExactInteger(degree)||!isExactInteger(index))return null;
  if(index.p<0n||index.p>=degree.p)
    throw new SymbolicEvaluationError(`must have 0 <= k < n, got k = ${index.p} and n = ${degree.p}`);
  const angle=name==='chebyshevt_root'?radians(2n*index.p+1n,2n*degree.p):radians(index.p+1n,degree.p+1n);
  return call('cos',angle);
}
function provenSign(e) {
  if(isNumber(e))return e.op==='num'?bigSign(e.p):Number.isNaN(e.value)?null:Math.sign(e.value);
  if(e.op==='constant'&&['pi','E','oo'].includes(e.name))return 1;
  if(positive(e))return 1;
  if(e.op==='Abs'){
    const sign=provenSign(e.args[0]);
    return sign===null?null:Math.abs(sign);
  }
  if(e.op==='Pow'&&e.args[1].op==='num'){
    const [base,power]=e.args,sign=provenSign(base);
    if(sign===1)return 1;
    if(sign===-1&&power.q===1n)return power.p%2n===0n?1:-1;
  }
  if(e.op==='Mul'){
    const signs=e.args.map(provenSign);
    if(signs.every(s=>s!==null))return signs.reduce((a,b)=>a*b,1);
  }
  return null;
}

function absoluteFactorSign(e) {
  const sign=provenSign(e);
  if(sign!==null)return sign;
  if(nonnegative(e))return 1;
  if(e.op==='Pow'&&isExactInteger(e.args[1])){
    const [base,power]=e.args,baseSign=absoluteFactorSign(base);
    if(baseSign!==null&&baseSign!==0)return power.p%2n===0n?1:baseSign;
  }
  const trig={sin:Math.sin,cos:Math.cos,tan:Math.tan};
  if(Object.hasOwn(trig,e.op)&&closedTrigonometricArgument(e.args[0])){
    const value=trig[e.op](evaluate(e.args[0]));
    if(Math.abs(value)>1e-12)return Math.sign(value);
  }
  return null;
}

function closedTrigonometricArgument(e) {
  return isNumber(e)||['sin','cos','tan'].includes(e.op)&&closedTrigonometricArgument(e.args[0]);
}

function symbolicSign(e) {
  if(e.op==='sign')return e;
  if(e.op==='constant'&&e.name==='I')return e;
  const known=provenSign(e);
  if(known!==null)return Integer(known);
  if(e.op==='Mul'){
    // SymPy extracts known real signs and factors of I before plotting.
    let coefficient=one();
    const unknown=[];
    for(const factor of e.args){
      const sign=provenSign(factor);
      if(sign!==null)coefficient=Mul(coefficient,Integer(sign));
      else if(factor.op==='constant'&&factor.name==='I')coefficient=Mul(coefficient,factor);
      else unknown.push(factor);
    }
    if(unknown.length!==e.args.length)return Mul(coefficient,unknown.length?symbolicSign(Mul(...unknown)):one());
  }
  return {op:'sign',args:[e]};
}

function symbolicArgument(e) {
  const imaginary=imaginaryFactor(e);
  const a=imaginary?zero():projection('re',e),b=imaginary??projection('im',e);
  const sa=provenSign(a),sb=provenSign(b);
  if(sa===0&&sb!==null)return sb===0?constant('nan'):radians(sb,2);
  if(sb===0&&sa!==null)return sa<0?constant('pi'):zero();
  if(sa!==null&&sa!==0&&sb!==null){
    const angle=call('atan',divide(b,a));
    const result=sa<0?Add(angle,radians(sb<0?-1:1,1)):angle;
    if(!free_symbols(result).size)return result;
  }
  return {op:'arg',args:[e]};
}

const imaginaryRewrites=Object.freeze({
  asinh:'asin',atanh:'atan',asin:'asinh',atan:'atanh',sinh:'sin',cosh:'cos',tanh:'tan',coth:'cot',acoth:'acot',
});
const truth=(value,python=false)=>({op:'bool',value,python});
const comparisons=new Map([['<','LessThan'],['<=','LessThanOrEqual'],
  ['>','GreaterThan'],['>=','GreaterThanOrEqual']]);
const operators=new Map([...comparisons].map(([text,op])=>[op,text]));
operators.set('Equality','==');operators.set('Unequality','!=');
const relationNames=new Map([
  ['Eq','Equality'],['Ne','Unequality'],['Lt','LessThan'],['Le','LessThanOrEqual'],
  ['Gt','GreaterThan'],['Ge','GreaterThanOrEqual'],['Equality','Equality'],['Unequality','Unequality'],
  ['StrictLessThan','LessThan'],['StrictGreaterThan','GreaterThan'],
  ['LessThan','LessThanOrEqual'],['GreaterThan','GreaterThanOrEqual'],
]);
const logical=new Set(['And','Or','Not','Xor']);
const isCondition=e=>e.op==='bool'||operators.has(e.op)||logical.has(e.op);
function compareValues(op,a,b) {
  const greater=complex.greaterThan;
  const equal=complex.realPart(a)===complex.realPart(b)&&complex.imaginaryPart(a)===complex.imaginaryPart(b);
  if(op==='Equality')return equal;
  if(op==='Unequality')return !equal;
  if(op==='LessThan')return greater(b,a);
  if(op==='GreaterThan')return greater(a,b);
  if(op==='LessThanOrEqual')return greater(b,a)||equal;
  return greater(a,b)||equal;
}
function positiveRationalRadical(e) {
  if(e.op!=='Pow')return false;
  const [base,exp]=e.args;
  return base.op==='num'&&base.p>0n&&exp.op==='num'&&exp.q!==1n;
}
function relation(op,a,b) {
  if(key(a)===key(b)&&!(a.op==='constant'&&a.name==='nan'))
    return truth(op==='Equality'||op==='LessThanOrEqual'||op==='GreaterThanOrEqual');
  if(a.op==='num'&&b.op==='num')return truth(compareValues(op,bigSign(a.p*b.q-b.p*a.q),0));
  // The frozen SymPy distribution lacks its order module. Named
  // comparisons between distinct unresolved real radicals and scalar
  // numbers try to load it; structural == and array conditions do not.
  const rootA=positiveRationalRadical(a),rootB=positiveRationalRadical(b);
  if((rootA&&(isNumber(b)||rootB))||(rootB&&isNumber(a)))throw new MissingOrderError();
  if(isNumber(a)&&isNumber(b))return truth(compareValues(op,number(a),number(b)));
  return {op,args:[a,b]};
}
function logic(op,args) {
  if(args.some(arg=>!isCondition(arg)))throw new TypeError('Expected a Boolean condition');
  if(op==='Not'){
    const [arg]=args;
    if(arg.op==='bool')return truth(!arg.value);
    return arg.op==='Not'?arg.args[0]:{op,args};
  }
  if(op==='Xor'){
    return args.reduce((a,b)=>logic('Or',[logic('And',[logic('Not',[a]),b]),logic('And',[logic('Not',[b]),a])]),truth(false));
  }
  const short=op==='Or';
  args=args.flatMap(arg=>arg.op===op?arg.args:[arg]);
  if(args.some(arg=>arg.op==='bool'&&arg.value===short))return truth(short);
  const items=[...new Map(args.filter(arg=>arg.op!=='bool').map(arg=>[key(arg),arg])).values()];
  return items.length===0?truth(!short):items.length===1?items[0]:{op,args:items};
}
// lambdarepr sorts supported relational leaves by their SymPy class
// and arguments before printing Python's short-circuit and/or.
function conditionOrder(a,b) {
  const sortName=op=>({LessThan:'StrictLessThan',GreaterThan:'StrictGreaterThan',
    LessThanOrEqual:'LessThan',GreaterThanOrEqual:'GreaterThan'}[op]??op);
  const ak=sortName(a.op),bk=sortName(b.op);
  if(ak!==bk)return ak<bk?-1:1;
  for(let i=0;i<Math.min(a.args?.length??0,b.args?.length??0);i++){
    const x=a.args[i],y=b.args[i];
    const c=isNumber(x)&&isNumber(y)?(numericLess(x,y)?-1:numericLess(y,x)?1:0):operators.has(x.op)||logical.has(x.op)?conditionOrder(x,y):compare(x,y);
    if(c)return c;
  }
  return compare(a,b);
}
function piecewise(args) {
  const branches=[];
  for(const branch of args) {
    if(branch.op!=='Tuple'||branch.args.length!==2)throw new TypeError('Expected an expression and condition pair');
    const [value,condition]=branch.args;
    if(condition.op==='bool'){
      if(!condition.value)continue;
      if(!branches.length)return value;
      branches.push(branch);
      break;
    }
    if(!isCondition(condition))throw new TypeError('Second argument must be a Boolean condition');
    branches.push(branch);
  }
  return {op:'Piecewise',args:branches};
}
const modulo=(p,q)=>(p%q+q)%q;
const half=()=>Rational(1,2);
const sqrtInt=n=>Pow(Integer(n),half());
const radians=(p,q)=>Mul(Rational(p,q),constant('pi'));
function piRatio(e) {
  const isPi=v=>v.op==='constant'&&v.name==='pi';
  if(isPi(e))return one();
  if(e.op==='Mul'&&e.args.length===2&&e.args[0].op==='num'&&isPi(e.args[1]))return e.args[0];
  return null;
}

function firstQuadrant(name,{p,q}) {
  // Reduce the exact coefficient, not its floating-point product with pi.
  if(name==='tan'||name==='cot'){
    const t=modulo(p,q);
    return t*2n>q?{angle:Rational(q-t,q),negative:true}:{angle:Rational(t,q),negative:false};
  }
  const t=modulo(p,2n*q);
  if(name==='sin'){
    const u=t%q;
    return {angle:Rational(u*2n>q?q-u:u,q),negative:t>=q};
  }
  const u=t>q?2n*q-t:t, negative=2n*u>q;
  return {angle:Rational(negative?q-u:u,q),negative};
}

function exactCosine(angle) {
  const {angle:{p,q},negative}=firstQuadrant('cos',angle);
  let value;
  if(p===0n)value=one();
  else if(q===2n)value=zero();
  else if(q===3n)value=half();
  else if(q===4n)value=Mul(half(),sqrtInt(2));
  else if(q===5n)value=Mul(Rational(1,4),Add(sqrtInt(5),Integer(p===1n?1:-1)));
  else if(q===6n)value=Mul(half(),sqrtInt(3));
  else if(q===8n||q===10n||q===12n) {
    // The old engine uses the half-angle form for these denominators.
    const doubled=exactCosine(Rational(2n*p,q));
    if(doubled===null)return null;
    value=Pow(Mul(half(),Add(one(),doubled)),half());
  } else return null;
  return negative?negate(value):value;
}

const inverseCircularNames=new Set(['asin','acos','atan','acot']);
const square=e=>Pow(e,Integer(2));
const root=e=>Pow(e,half());
function circularComposition(name,arg) {
  if(arg.op==='atan2'){
    const [y,x]=arg.args;
    if(name==='tan')return divide(y,x);
    if(name==='cot')return divide(x,y);
    return divide(name==='sin'?y:x,root(Add(square(x),square(y))));
  }
  if(!inverseCircularNames.has(arg.op))return null;
  const [a]=arg.args;
  let sine,cosine;
  if(arg.op==='asin'||arg.op==='acos'){
    const other=root(Add(one(),negate(square(a))));
    [sine,cosine]=arg.op==='asin'?[a,other]:[other,a];
  }else if(arg.op==='atan'){
    if(name==='tan')return a;
    if(name==='cot')return divide(one(),a);
    const hypotenuse=root(Add(one(),square(a)));
    return divide(name==='sin'?a:one(),hypotenuse);
  }else{
    if(name==='cot')return a;
    if(name==='tan')return divide(one(),a);
    const hypotenuse=root(Add(one(),Pow(a,Integer(-2))));
    // SymPy 0.7.5 chooses this branch rather than rewriting through atan.
    return divide(one(),name==='sin'?Mul(hypotenuse,a):hypotenuse);
  }
  if(name==='sin')return sine;
  if(name==='cos')return cosine;
  return name==='tan'?divide(sine,cosine):divide(cosine,sine);
}

let inverseAngleKeys;
function exactInverseAngleKeys() {
  if(inverseAngleKeys)return inverseAngleKeys;
  const R=Rational, N=Integer;
  const two=sqrtInt(2),three=sqrtInt(3),five=sqrtInt(5),oneOverTwo=divide(one(),two),oneOverThree=divide(one(),three);
  const first=Mul(half(),two),second=Mul(half(),three);
  const skew=Add(two,N(-1)),plus=Add(one(),two),narrow=Add(N(2),negate(three));
  const dodecimal=divide(Add(three,N(-1)),sqrtInt(8));
  const pentagonal=root(Mul(R(1,8),Add(N(5),negate(five))));
  const tall=root(Add(N(5),Mul(N(2),five)));
  const entries={
    asin:[[first,1,4],[oneOverTwo,1,4],[second,1,3],[half(),1,6],
      [pentagonal,1,5],[Mul(half(),root(Add(N(2),negate(two)))),1,8],
      [Mul(R(1,4),Add(five,N(-1))),1,10],[dodecimal,1,12],[Mul(R(1,4),Add(five,one())),3,10]],
    acos:[[first,1,4],[oneOverTwo,1,4],[second,1,6],[half(),1,3]],
    atan:[[Mul(R(1,3),three),1,6],[oneOverThree,1,6],[three,1,3],[plus,3,8],[skew,1,8],[tall,2,5],[narrow,1,12]],
    acot:[[Mul(R(1,3),three),1,3],[oneOverThree,1,3],[three,1,6],[plus,1,8],[skew,3,8],[tall,1,10],
      [Add(N(2),three),1,12],[narrow,5,12]],
  };
  inverseAngleKeys=Object.fromEntries(Object.entries(entries).map(([name,values])=>{
    const angles=new Map();
    for(const [arg,p,q] of values){
      angles.set(key(arg),[p,q]);
      angles.set(key(negate(arg)),[name==='acos'?q-p:-p,q]);
    }
    return [name,angles];
  }));
  return inverseAngleKeys;
}

function inverseCircular(name,arg) {
  if(arg.op==='num'){
    if(isZero(arg))return name==='acos'||name==='acot'?radians(1,2):zero();
    if(isOne(arg))return name==='asin'?radians(1,2):name==='acos'?zero():radians(1,4);
    if(arg.p===-arg.q)return name==='asin'?radians(-1,2):name==='acos'?constant('pi'):radians(-1,4);
  }
  const exact=exactInverseAngleKeys()[name].get(key(arg));
  if(exact)return radians(...exact);
  return null;
}

function quadrantAngle(y,x) {
  if(x.op==='constant'&&x.name==='oo')return zero();
  if(!(knownReal(x)&&knownReal(y)))return null;
  if(positive(x))return call('atan',divide(y,x));
  if(positive(negate(x))){
    // A real y of unknown sign uses the legacy +pi symbolic branch.
    return Add(call('atan',divide(y,x)),radians(positive(negate(y))?-1:1,1));
  }
  if(isZero(x)){
    if(isZero(y))return constant('nan');
    if(positive(y))return radians(1,2);
    if(positive(negate(y)))return radians(-1,2);
  }
  return null;
}

function circular(name,arg) {
  const ratio=piRatio(arg);
  if(ratio) {
    const {angle,negative}=firstQuadrant(name,ratio),{p,q}=angle;
    let value;
    if(name==='cos')value=exactCosine(angle);
    else {
      value=exactCosine(Rational(q-2n*p,2n*q));
      if(name==='tan'||name==='cot'){
        const c=exactCosine(angle);
        const [numerator,denominator]=name==='tan'?[value,c]:[c,value];
        if(denominator!==null&&isZero(denominator))return constant('zoo');
        value=numerator===null||denominator===null?null:divide(numerator,denominator);
      }
    }
    value??={op:name,args:[radians(p,q)]};
    return negative?negate(value):value;
  }
  if(arg.op==='Add'){
    const shift=arg.args.map(piRatio).find(Boolean);
    if(shift){
      const quarterTurns=floorRatio(Rational(2n*shift.p,shift.q));
      if(quarterTurns!==0n){
        const rest=Add(arg,radians(-quarterTurns,2n)),turn=Number(modulo(quarterTurns,4n));
        if(name==='tan'||name==='cot')
          return turn%2?negate(call(name==='tan'?'cot':'tan',rest)):call(name,rest);
        if(name==='sin'){
          const value=call(turn%2?'cos':'sin',rest);
          return turn>=2?negate(value):value;
        }
        const value=call(turn%2?'sin':'cos',rest);
        return turn===1||turn===2?negate(value):value;
      }
    }
  }
  if(circularMinusSign(arg)){
    const reflected=call(name,negate(arg));
    return name==='cos'?reflected:negate(reflected);
  }
  return circularComposition(name,arg);
}

const negativeTerm=e=>isNumber(e)?number(e)<0:e.op==='Mul'&&isNumber(e.args[0])&&number(e.args[0])<0;
const explicitlyNegative=e=>negativeTerm(e)||e.op==='Add'&&e.args.every(negativeTerm);
function circularMinusSign(arg) {
  if(arg.op!=='Add')return negativeTerm(arg);
  const negative=arg.args.filter(negativeTerm).length;
  if(2*negative!==arg.args.length)return 2*negative>arg.args.length;
  return comparePrintKeys(printSortKey(arg),printSortKey(negate(arg)))<0;
}
const hyperbolicNames=new Set(['sinh','cosh','tanh','coth']);
function hyperbolicComposition(name,arg) {
  const [a]=arg.args??[];
  switch(arg.op) {
    case 'asinh': {
      if(name==='sinh')return a;
      const length=root(Add(one(),square(a)));
      if(name==='cosh')return length;
      return name==='tanh'?divide(a,length):divide(length,a);
    }
    case 'acosh': {
      if(name==='cosh')return a;
      // Separate roots preserve the original NumPy domain. Combining them
      // into sqrt(a²-1) would make some masked real inputs visible.
      const length=Mul(root(Add(a,Integer(-1))),root(Add(a,one())));
      if(name==='sinh')return length;
      return name==='tanh'?divide(length,a):divide(a,length);
    }
    case 'atanh': {
      if(name==='tanh')return a;
      if(name==='coth')return divide(one(),a);
      return divide(name==='sinh'?a:one(),root(Add(one(),negate(square(a)))));
    }
    case 'acoth': {
      if(name==='coth')return a;
      if(name==='tanh')return divide(one(),a);
      const length=Mul(root(Add(a,Integer(-1))),root(Add(a,one())));
      return divide(name==='cosh'?a:one(),length);
    }
    default:return null;
  }
}
// Secant and cosecant have symbolic forms even when the NumPy printer
// cannot sample them. The original only takes the reciprocal when evaluating
// the corresponding circular function actually produces a reduction.
function reciprocalCircular(name,arg) {
  const primary=name==='sec'?'cos':'sin';
  if(isZero(arg))return name==='sec'?one():constant('zoo');
  if(explicitlyNegative(arg)){
    const positive=call(name,negate(arg));
    return name==='sec'?positive:negate(positive);
  }
  if(arg.op==='float')return Float(1/numericFunctions[primary](arg.value));
  const imaginary=imaginaryFactor(arg);
  if(imaginary){
    const inverse=divide(one(),call(name==='sec'?'cosh':'sinh',imaginary));
    return name==='sec'?inverse:Mul(Integer(-1),constant('I'),inverse);
  }
  const value=circular(primary,arg);
  if(value===null||piRatio(arg)&&containsCircularCall(value,primary))return null;
  return divide(one(),value);
}
function containsCircularCall(e,name) {
  return e.op===name||Boolean(e.args?.some(v=>containsCircularCall(v,name)));
}

const errorFunctionArities=Object.freeze({erf:1,erfc:1,erfi:1,erf2:2,erfinv:1,erfcinv:1,erf2inv:2});
const realErrorFunctions=new Set(['erf','erfc','erfi','erf2']);
const isPositiveInfinity=e=>e.op==='constant'&&e.name==='oo';
const isInfiniteArgument=e=>isPositiveInfinity(e)||(explicitlyNegative(e)&&isPositiveInfinity(negate(e)));

// The bundled SymPy reduces these identities before making the NumPy
// lambda. Surviving special-function calls still use the original
// missing-backend path.
function errorFunctionValue(name,a,b){
  if(name==='erf'||name==='erfc'){
    const complement=name==='erfc';
    const fromErf=value=>complement?Add(one(),negate(value)):value;
    if(isZero(a))return fromErf(zero());
    if(isPositiveInfinity(a))return fromErf(one());
    if(a.op==='erfinv')return fromErf(a.args[0]);
    if(a.op==='erfcinv')return complement?a.args[0]:Add(one(),negate(a.args[0]));
    if(!complement&&a.op==='erf2inv'&&isZero(a.args[0]))return a.args[1];
    const imaginary=imaginaryFactor(a);
    if(imaginary&&isInfiniteArgument(imaginary))return complement?negate(a):a;
    if(explicitlyNegative(a)){
      const reflected=negate(call(name,negate(a)));
      return complement?Add(Integer(2),reflected):reflected;
    }
  }
  if(name==='erfi'){
    if(isZero(a)||isPositiveInfinity(a))return a;
    if(explicitlyNegative(a))return negate(call(name,negate(a)));
    const imaginary=imaginaryFactor(a,false);
    if(imaginary){
      if(isPositiveInfinity(imaginary))return constant('I');
      if(imaginary.op==='erfinv'||imaginary.op==='erfcinv'||
        imaginary.op==='erf2inv'&&isZero(imaginary.args[0]))
        return Mul(constant('I'),call('erf',imaginary));
    }
  }
  if(name==='erf2'){
    if(key(a)===key(b))return zero();
    if(isZero(a)||isZero(b)||isInfiniteArgument(a)||isInfiniteArgument(b))
      return Add(call('erf',b),negate(call('erf',a)));
    if(b.op==='erf2inv'&&key(b.args[0])===key(a))return b.args[1];
    const negativeA=explicitlyNegative(a),negativeB=explicitlyNegative(b);
    if(negativeA&&negativeB)return negate(call('erf2',negate(a),negate(b)));
    if(negativeA||negativeB)return Add(call('erf',b),negate(call('erf',a)));
  }
  if(name==='erfinv'){
    if(isZero(a))return zero();
    if(isOne(a))return constant('oo');
    if(isOne(negate(a)))return negate(constant('oo'));
    if(a.op==='erf'&&knownReal(a.args[0]))return a.args[0];
    if(explicitlyNegative(a)){
      const positiveArg=negate(a);
      if(positiveArg.op==='erf'&&knownReal(positiveArg.args[0]))return negate(positiveArg.args[0]);
    }
  }
  if(name==='erfcinv'){
    if(isZero(a))return constant('oo');
    if(isOne(a))return zero();
    if(isNumber(a)&&number(a)===2)return negate(constant('oo'));
  }
  if(name==='erf2inv'){
    if(isZero(a))return call('erfinv',b);
    if(isPositiveInfinity(a))return call('erfcinv',negate(b));
    if(isZero(b))return a;
    if(isPositiveInfinity(b))return call('erfinv',a);
  }
  return null;
}

function gaussianSlope(value,sign){
  return Mul(Integer(2),Pow(constant('pi'),Rational(-1,2)),call('exp',Mul(Integer(sign),square(value))));
}

function differentiate(e,variable) {
  const name=variable.name, derivative=arg=>differentiate(arg,variable);
  if(!free_symbols(e).has(name))return zero();
  if(e.op==='symbol')return one();
  if(e.op==='Add')return Add(...e.args.map(derivative));
  if(e.op==='Mul'){
    const terms=[];
    for(let i=0;i<e.args.length;i++){
      const factor=derivative(e.args[i]);
      if(!isZero(factor))terms.push(Mul(...e.args.slice(0,i),factor,...e.args.slice(i+1)));
    }
    return Add(...terms);
  }
  if(e.op==='Pow'){
    const [base,exponent]=e.args, db=derivative(base), de=derivative(exponent);
    if(isNumber(exponent))return Mul(exponent,Pow(base,Add(exponent,Integer(-1))),db);
    // Keep x**y * y/x as a product, as the bundled SymPy does. Combining
    // the powers would change the sampled result at x=0.
    const logarithmic=Add(Mul(de,logarithm(base)),Mul(exponent,divide(db,base)));
    if(isZero(logarithmic))return zero();
    return {op:'Mul',args:[e,logarithmic]};
  }
  if(e.op==='Max'||e.op==='Min'){
    const terms=[];
    for(const [index,arg] of e.args.entries()){
      const slope=derivative(arg);
      if(isZero(slope))continue;
      const other=symbolicExtremum(e.op,e.args.filter((_,i)=>i!==index));
      const gap=e.op==='Max'?Add(arg,negate(other)):Add(other,negate(arg));
      terms.push(Mul(slope,call('Heaviside',gap)));
    }
    return Add(...terms);
  }
  const [a]=e.args??[];
  if(e.op==='DiracDelta'){
    const order=Add(e.args[1]??zero(),one());
    return Mul(call('DiracDelta',a,order),derivative(a));
  }
  if(e.op==='polygamma'&&!free_symbols(a).has(variable.name)){
    const point=e.args[1];
    return Mul(polygamma(Add(a,one()),point),derivative(point));
  }
  if(e.op==='erf2'){
    const b=e.args[1];
    return Add(Mul(gaussianSlope(b,-1),derivative(b)),negate(Mul(gaussianSlope(a,-1),derivative(a))));
  }
  if(e.op==='erf2inv'){
    const b=e.args[1],squared=square(e);
    const xSlope=call('exp',Add(squared,negate(square(a))));
    const ySlope=Mul(Rational(1,2),root(constant('pi')),call('exp',squared));
    return Add(Mul(xSlope,derivative(a)),Mul(ySlope,derivative(b)));
  }
  if(e.args?.length===1){
    let slope;
    switch(e.op){
      case 'sin': slope=call('cos',a);break;
      case 'cos': slope=negate(call('sin',a));break;
      case 'tan': slope=Add(one(),Pow(e,Integer(2)));break;
      case 'cot': slope=negate(Add(one(),Pow(e,Integer(2))));break;
      case 'exp': slope=e;break;
      case 'log': slope=divide(one(),a);break;
      case 'loggamma': slope=polygamma(zero(),a);break;
      case 'LambertW': slope=divide(e,Mul(a,Add(one(),e)));break;
      case 'sinh': slope=call('cosh',a);break;
      case 'cosh': slope=call('sinh',a);break;
      case 'tanh': slope=Add(one(),negate(Pow(e,Integer(2))));break;
      case 'atan': slope=divide(one(),Add(one(),Pow(a,Integer(2))));break;
      case 'asin': slope=Pow(Add(one(),negate(Pow(a,Integer(2)))),Rational(-1,2));break;
      case 'acos': slope=negate(Pow(Add(one(),negate(Pow(a,Integer(2)))),Rational(-1,2)));break;
      case 'asinh': slope=Pow(Add(one(),Pow(a,Integer(2))),Rational(-1,2));break;
      case 'atanh': slope=divide(one(),Add(one(),negate(Pow(a,Integer(2)))));break;
      case 'erf': slope=gaussianSlope(a,-1);break;
      case 'erfc': slope=negate(gaussianSlope(a,-1));break;
      case 'erfi': slope=gaussianSlope(a,1);break;
      case 'erfinv':
      case 'erfcinv':
        slope=Mul(Rational(e.op==='erfinv'?1:-1,2),root(constant('pi')),call('exp',square(e)));
        break;
      case 'Abs': if(!mayBeComplex(a))slope=call('sign',a);break;
      case 'sign': if(!mayBeComplex(a))slope=Mul(Integer(2),call('DiracDelta',a));break;
      case 'Heaviside': slope=call('DiracDelta',a);break;
    }
    if(slope)return Mul(slope,derivative(a));
  }
  return {op:'Derivative',args:[e,variable]};
}

function derivativeCall(expression,...args){
  if(!args.length){
    const symbols=[...free_symbols(expression)];
    if(!symbols.length)return zero();
    if(symbols.length!==1)throw new SymbolicDerivativeError(
      '\nSince there is more than one variable in the expression, the\n'+
      'variable(s) of differentiation must be supplied to differentiate '+str(expression));
    args=[symbol(symbols[0])];
  }
  let e=expression;
  for(let i=0;i<args.length;i++){
    const variable=args[i];
    if(variable.op!=='symbol')throw new SymbolicDerivativeError(
      variable.op==='Tuple'?"'Tuple' object has no attribute '_diff_wrt'":
      "\nCan't differentiate wrt the variable: "+str(variable)+', 1',
      variable.op==='Tuple'?'AttributeError':'ValueError');
    let count=isExactInteger(args[i+1])?args[++i].p:1n;
    if(count>64n)return {op:'Derivative',args:[e,variable,Integer(count),...args.slice(i+1)]};
    while(count>0n&&!isZero(e)){
      const next=differentiate(e,variable);
      count--;
      if(next.op==='Derivative'&&count>0n)
        return {op:'Derivative',args:[e,variable,Integer(count+1n),...args.slice(i+1)]};
      e=next;
    }
  }
  return e;
}

function antiderivative(expression,variable){
  if(!free_symbols(expression).has(variable.name))return Mul(expression,variable);
  if(expression.op==='symbol')return divide(Pow(variable,Integer(2)),Integer(2));
  if(expression.op==='Add'){
    const terms=expression.args.map(term=>antiderivative(term,variable));
    return terms.every(Boolean)?Add(...terms):null;
  }
  if(expression.op==='Mul'){
    const coefficient=[],dependent=[];
    for(const factor of expression.args)
      (free_symbols(factor).has(variable.name)?dependent:coefficient).push(factor);
    if(dependent.length!==1)return null;
    const primitive=antiderivative(dependent[0],variable);
    return primitive?Mul(...coefficient,primitive):null;
  }
  if(!['Pow','sin','cos','exp'].includes(expression.op))return null;
  const [base,exponent]=expression.args,slope=differentiate(base,variable);
  if(!isNumber(slope)||isZero(slope))return null;
  if(expression.op==='Pow'){
    if(exponent.op!=='num')return null;
    const power=Add(exponent,one());
    return isZero(power)?divide(call('log',base),slope):divide(Pow(base,power),Mul(slope,power));
  }
  if(expression.op==='sin')return divide(negate(call('cos',base)),slope);
  if(expression.op==='cos')return divide(call('sin',base),slope);
  return divide(expression,slope);
}

function univariateCoefficients(expression,variable,maxDegree){
  const inside=[],outside=[];
  for(const factor of expression.op==='Mul'?expression.args:[expression])
    (free_symbols(factor).has(variable.name)?inside:outside).push(factor);
  const scale=Mul(...outside);
  if(!inside.length)return [scale];
  const expanded=expandSymbolic('expand',Mul(...inside));
  const terms=expanded.op==='Add'?expanded.args:[expanded];
  const coefficients=[zero()];
  for(const term of terms){
    const factors=term.op==='Mul'?term.args:[term];
    let degree=0n;
    const coefficient=[];
    for(const factor of factors){
      if(!free_symbols(factor).has(variable.name)){coefficient.push(factor);continue;}
      const [base,power]=factor.op==='Pow'?factor.args:[factor,one()];
      if(base.op!=='symbol'||base.name!==variable.name||!isExactInteger(power)||power.p<0n)return null;
      degree+=power.p;
    }
    if(degree>maxDegree)return null;
    while(coefficients.length<=Number(degree))coefficients.push(zero());
    coefficients[Number(degree)]=Add(coefficients[Number(degree)],Mul(...coefficient));
  }
  while(coefficients.length>1&&isZero(coefficients.at(-1)))coefficients.pop();
  return coefficients.map(coefficient=>Mul(scale,coefficient));
}

function polynomialExponentialIntegral(expression,variable,lower,upper){
  const factors=expression.op==='Mul'?expression.args:[expression];
  const exponentials=factors.filter(factor=>factor.op==='exp'&&free_symbols(factor).has(variable.name));
  if(!exponentials.length)return null;
  const exponent=univariateCoefficients(Add(...exponentials.map(factor=>factor.args[0])),variable,128n);
  if(!exponent||exponent.length<3)return null;
  const weight=univariateCoefficients(Mul(...factors.filter(factor=>!exponentials.includes(factor))),variable,128n);
  if(!weight||lower&&(isInfiniteArgument(lower)||isInfiniteArgument(upper)))throw new MissingOrderError();
  const leading=exponent.at(-1),degree=exponent.length-1;
  const slope=exponent.slice(1).map((coefficient,index)=>Mul(Integer(index+1),coefficient));
  const residual=weight.slice(),polynomial=[];

  // Solve R' + Q'R = P from the highest power down for a primitive R*exp(Q).
  for(let power=weight.length-slope.length;power>=0;power--){
    const coefficient=divide(residual[power+slope.length-1],slope.at(-1));
    polynomial[power]=coefficient;
    for(let i=0;i<slope.length;i++)
      residual[power+i]=Add(residual[power+i],negate(Mul(coefficient,slope[i])));
    if(power)residual[power-1]=Add(residual[power-1],negate(Mul(Integer(power),coefficient)));
  }
  const elementary=residual.slice(0,degree-1).every(isZero);
  const symbolicScale=free_symbols(leading).size>0;
  if(elementary&&leading.op==='float')
    throw new SymbolicEvaluationError('there is no ring associated with RR','DomainError');

  let amplitude=zero(),root;
  if(!elementary){
    // Frozen heurisch can introduce erf for simple symbolic scales. Exact
    // numeric Gaussians requiring that substitution instead hit its missing
    // assumptions module, as do the non-elementary higher powers.
    const scale=explicitlyNegative(leading)?negate(leading):leading;
    const squareOfAxis=scale.op==='Pow'&&knownReal(scale.args[0])&&key(scale.args[1])===key(Integer(2));
    const simpleScale=scale.op==='symbol'&&knownReal(scale)||
      scale.op==='Pow'&&key(scale.args[1])===key(Integer(-1))&&knownReal(scale.args[0])||
      ['sin','cos'].includes(scale.op)&&knownReal(scale);
    if(degree!==2||weight.length!==1||exponent.slice(0,2).some(value=>!isZero(value))||
      !(simpleScale||squareOfAxis))throw new MissingOrderError();
    const absoluteRoot=squareOfAxis?call('Abs',scale.args[0]):call('sqrt',scale);
    root=explicitlyNegative(leading)?absoluteRoot:Mul(constant('I'),absoluteRoot);
    amplitude=divide(Mul(weight[0],Pow(constant('pi'),Rational(1,2))),Mul(Integer(2),root));
  }
  if(elementary&&leading.op!=='num'&&!symbolicScale&&leading.op!=='Pow')throw new MissingOrderError();

  function at(point){
    const exponential=Mul(...exponentials.map(factor=>subs(factor,variable.name,point)));
    const part=Mul(evaluatePolynomial(polynomial,point),exponential);
    return root?Add(part,Mul(amplitude,call('erf',Mul(root,point)))):part;
  }
  const result=lower?Add(at(upper),negate(at(lower))):at(variable);
  if(!elementary||!symbolicScale||polynomial.every(value=>
    [...fractionFactors(value).bottom.values()].every(({base})=>!free_symbols(base).size))||
    exponent.slice(1,-1).some(value=>!isZero(value)))return result;
  const withoutScale=Mul(call('exp',exponent[0]),evaluatePolynomial([zero(),
    ...weight.map((coefficient,index)=>divide(coefficient,Integer(index+1)))],variable));
  const onZero=lower?Add(subs(withoutScale,variable.name,upper),negate(subs(withoutScale,variable.name,lower))):withoutScale;
  return piecewise([{op:'Tuple',args:[onZero,relation('Equality',negate(slope.at(-1)),zero())]},
    {op:'Tuple',args:[result,truth(true)]}]);
}

function integrateInterval(expression,variable,lower,upper){
  if(expression.op==='Add'){
    const terms=expression.args.map(term=>integrateInterval(term,variable,lower,upper));
    return terms.every(Boolean)?Add(...terms):null;
  }
  const primitive=antiderivative(expression,variable);
  if(primitive)return lower?Add(subs(primitive,variable.name,upper),negate(subs(primitive,variable.name,lower))):primitive;
  return polynomialExponentialIntegral(expression,variable,lower,upper);
}

function integrateCall(expression,...limits){
  if(!limits.length){
    const names=[...free_symbols(expression)];
    if(names.length!==1)throw new TypeError('An integration variable is required');
    limits=[symbol(names[0])];
  }
  for(const [index,limit] of limits.entries()){
    const args=limit.op==='Tuple'?limit.args:[limit];
    const [variable,lower,upper]=args;
    if(variable?.op!=='symbol'||(args.length!==1&&args.length!==3))
      throw new TypeError('Expected an integration variable or a variable with two bounds');
    if(lower&&key(lower)===key(upper)){expression=zero();continue;}
    const integrated=integrateInterval(expression,variable,lower,upper) ??
      integrateInterval(expandSymbolic('expand',expression),variable,lower,upper);
    if(!integrated)return {op:'Integral',args:[expression,...limits.slice(index)]};
    expression=integrated;
  }
  return expression;
}

function limitExpression(expression,variable,point,direction='+'){
  if(variable?.op!=='symbol'||!point||free_symbols(point).has(variable.name))
    throw new TypeError('Expected a limit variable and an independent approach point');
  return {op:'Limit',name:direction,args:[expression,variable,point]};
}

function evaluateLimit(limit){
  const [expression,variable,point]=limit.args;
  const depends=node=>free_symbols(node).has(variable.name);
  if(key(expression)===key(variable))return point;
  if(!depends(expression))return expression;

  // Gruntz moves the approach to a positive variable at infinity.
  // Some one-sided expressions simplify before its assumptions import.
  const infinity=constant('oo');
  const atInfinity=key(point)===key(infinity)||key(point)===key(negate(infinity));
  const side=atInfinity?provenSign(point):limit.name==='-'?-1:1;
  const displacement=atInfinity?variable:Pow(variable,Integer(-1));
  const approach=atInfinity?Mul(Integer(side),displacement):Add(point,Mul(Integer(side),displacement));
  function vanishes(node){
    if(node.op==='Mul'){
      const dependent=node.args.filter(depends);
      return dependent.length>0&&dependent.every(vanishes);
    }
    return node.op==='Pow'&&key(node.args[0])===key(variable)&&provenSign(node.args[1])===-1;
  }
  function approachSign(node){
    if(node.op==='symbol'&&node.name===variable.name)return 1;
    if(node.op==='Mul'){
      const signs=node.args.map(approachSign);
      return signs.every(sign=>sign!==null)?signs.reduce((a,b)=>a*b,1):null;
    }
    if(node.op==='Pow'&&node.args[1].op==='num'&&approachSign(node.args[0])===1)return 1;
    if(node.op==='Add'){
      const fixed=node.args.filter(arg=>!depends(arg));
      const moving=node.args.filter(depends);
      const fixedSign=provenSign(Add(...fixed));
      if(fixedSign&&moving.every(vanishes))return fixedSign;
    }
    return provenSign(node);
  }
  function shift(node){
    if(node.op==='symbol'&&node.name===variable.name)return approach;
    if(!depends(node)||!node.args?.length)return node;
    const args=node.args.map(shift);
    if(node.op==='Abs'||node.op==='sign'){
      const sign=approachSign(args[0]);
      if(sign!==null)return node.op==='sign'?Integer(sign):Mul(Integer(sign),args[0]);
    }
    return rebuild(node,args);
  }
  const normalized=shift(expression);
  if(!depends(normalized))return normalized;
  throw new MissingOrderError();
}

const discreteOperators=new Set(['Sum','Product']);
function discreteExpression(op,expression,limits){
  if(!limits.length||limits.some(limit=>limit.op!=='Tuple'||limit.args.length!==3||limit.args[0].op!=='symbol'))
    throw new TypeError('Expected a variable with two bounds');
  return {op,args:[expression,...limits]};
}

const bernoulliNumbers=[one(),Rational(-1n,2n)];
const maxBernoulliIndex=256n;
function bernoulliNumber(index){
  if(index>1&&index%2)return zero();
  for(let n=bernoulliNumbers.length;n<=index;n++){
    if(n%2){
      bernoulliNumbers.push(zero());
      continue;
    }
    let choose=1n,sum=zero();
    for(let k=0;k<n;k++){
      const value=bernoulliNumbers[k];
      sum=numeric(sum,Rational(choose*value.p,value.q));
      choose=choose*BigInt(n+1-k)/BigInt(k+1);
    }
    bernoulliNumbers.push(Rational(-sum.p,sum.q*BigInt(n+1)));
  }
  return bernoulliNumbers[index];
}

function bernoulliPolynomial(index,point){
  let choose=1n;
  const terms=[];
  for(let k=0;k<=index;k++){
    const coefficient=bernoulliNumber(k);
    if(!isZero(coefficient))terms.push(Mul(Rational(choose*coefficient.p,coefficient.q),Pow(point,Integer(index-k))));
    choose=choose*BigInt(index-k)/BigInt(k+1);
  }
  return Add(...terms);
}

function powerRangeSum(degree,lower,upper){
  const endpoint=point=>bernoulliPolynomial(degree+1,point);
  const difference=Add(endpoint(Add(upper,one())),negate(endpoint(lower)));
  return expandSymbolic('expand',divide(difference,Integer(degree+1)));
}

function harmonicNumber(count,order){
  if(order===0n)return Integer(count);
  let sum=zero();
  for(let k=1n;k<=count;k++){
    const power=k**(order<0n?-order:order);
    sum=numeric(sum,order<0n?Integer(power):Rational(1n,power));
  }
  return sum;
}

function harmonic(args){
  const [count,order=one()]=args;
  if(count.op==='constant'&&count.name==='oo')return call('zeta',order);
  if(isExactInteger(count)&&count.p>=0n&&isExactInteger(order)){
    if(count.p<=1n)return count;
    if(order.p===0n)return count;
    if(count.p<=10000n&&order.p>=-128n&&order.p<=128n)return harmonicNumber(count.p,order.p);
  }
  const real=count.op==='Add'?projection('re',count):count;
  const imag=count.op==='Add'?projection('im',count):zero();
  if((real.op==='float'||imag.op==='float')&&isNumber(real)&&isNumber(imag)){
    if(args.length===2&&order.op==='float')
      throw new SymbolicEvaluationError('f() takes exactly 1 argument (2 given)','TypeError');
    if(args.length===1&&Number.isFinite(number(real))&&Number.isFinite(number(imag))){
      const value=symbolicHarmonic(number(real),number(imag));
      if(!value)throw new SymbolicEvaluationError('polygamma pole');
      const [re,im]=value;
      if(!re&&!im)return zero();
      return im?Add(Float(re),Mul(Float(im),constant('I'))):Float(re);
    }
  }
  return {op:'harmonic',args};
}

function expandHarmonic(args){
  const [count,order=one()]=args;
  if(!isOne(order)||count.op!=='Add')return harmonic(args);
  const [offset,...addends]=count.args;
  if(!isExactInteger(offset)||offset.p < -128n||offset.p > 128n)return harmonic(args);
  const base=Add(...addends),terms=[harmonic([base])];
  if(offset.p>0n){
    for(let i=1n;i<=offset.p;i++)terms.push(divide(one(),Add(base,Integer(i))));
  }else{
    for(let i=0n;i>offset.p;i--)terms.push(negate(divide(one(),Add(base,Integer(i)))));
  }
  return Add(...terms);
}

function polygamma(order,point){
  // The archived evaluator imports missing assumptions code in unpolarify
  // before reducing any nonnegative integer order, including digamma and trigamma.
  if(isExactInteger(order)&&order.p>=0n)throw new MissingOrderError();
  if(isExactInteger(order)&&order.p===-1n)return call('loggamma',point);
  return {op:'polygamma',args:[order,point]};
}

function exactZeta(s,offset=one()){
  if(s.op==='constant'&&s.name==='oo')return one();
  if(isZero(s)){
    const base=provenSign(offset)===-1?Rational(-1n,2n):Rational(1n,2n);
    return Add(base,negate(offset));
  }
  if(isOne(s))return constant('zoo');
  if(!isExactInteger(s)||!isExactInteger(offset)||offset.p===0n)return null;
  const exponent=s.p;
  if(exponent>0n&&exponent%2n!==0n)return null;
  const index=exponent<0n?1n-exponent:exponent;
  if(index>maxBernoulliIndex||offset.p>10000n||offset.p< -10000n)return null;
  const coefficient=bernoulliNumber(Number(index));
  let value;
  if(exponent<0n){
    value=Rational((exponent%2n?-1n:1n)*coefficient.p,coefficient.q*index);
  }else{
    const factorial=combinatorial('factorial',[s]);
    const absolute=coefficient.p<0n?-coefficient.p:coefficient.p;
    value=Mul(Rational(2n**(exponent-1n)*absolute,coefficient.q*factorial.p),Pow(constant('pi'),s));
  }
  // The archived evaluator applies its harmonic-number shift only
  // after reducing the integer order at offset one.
  const count=offset.p<0n?-offset.p:offset.p-1n;
  const shift=harmonicNumber(count,exponent);
  return Add(value,offset.p<0n?shift:negate(shift));
}

function symbolicRangeSum(expression,variable,lower,upper,length){
  const depends=term=>free_symbols(term).has(variable.name);
  if(!depends(expression))return Mul(expression,length);
  if(expression.op==='Add'){
    // The archive tries its telescoping solver before summing individual
    // addends. On these polynomial sums it reaches the missing handler.
    if(expression.args.every(term=>symbolicRangeSum(term,variable,lower,upper,length)))
      throw new MissingOrderError();
    return null;
  }
  if(expression.op==='Mul'){
    const coefficients=[],dependent=[];
    for(const factor of expression.args)(depends(factor)?dependent:coefficients).push(factor);
    if(!coefficients.length)return null;
    const sum=symbolicRangeSum(Mul(...dependent),variable,lower,upper,length);
    return sum?Mul(...coefficients,sum):null;
  }
  if(expression.op==='symbol')return powerRangeSum(1,lower,upper);
  if(expression.op==='Pow'){
    const [base,exponent]=expression.args;
    if(base.op==='symbol'&&base.name===variable.name&&isExactInteger(exponent)&&exponent.p>0n&&exponent.p<=32n)
      return powerRangeSum(Number(exponent.p),lower,upper);
    if(isNumber(base)&&positive(base)&&exponent.op==='symbol'&&exponent.name===variable.name)
      return divide(Add(Pow(base,Add(upper,one())),negate(Pow(base,lower))),Add(base,Integer(-1)));
  }
  return null;
}

function evaluateDiscrete(node){
  const {op,args:[term,...limits]}=node, sum=op==='Sum';
  let expression=term;
  for(const [index,limit] of limits.entries()){
    const [variable,lower,upper]=limit.args;
    const length=Add(upper,negate(lower),one());
    if(isZero(length)){expression=sum?zero():one();continue;}
    if(isOne(length)){expression=subs(expression,variable.name,lower);continue;}
    if(!free_symbols(expression).has(variable.name)){
      expression=sum?Mul(expression,length):Pow(expression,length);
      continue;
    }
    if(isExactInteger(length)&&length.p>=-100n&&length.p<=100n){
      const reversed=length.p<0n;
      const start=reversed?Add(upper,one()):lower,count=reversed?-length.p:length.p;
      const terms=[];
      for(let i=0n;i<count;i++)terms.push(subs(expression,variable.name,Add(start,Integer(i))));
      const result=sum?Add(...terms):Mul(...terms);
      expression=reversed?(sum?negate(result):Pow(result,Integer(-1))):result;
      continue;
    }
    const result=sum?symbolicRangeSum(expandSymbolic('expand',expression),variable,lower,upper,length):null;
    if(!result)return {op,args:[expression,...limits.slice(index)]};
    expression=result;
  }
  return expression;
}

function archivedPowsimp(expression){
  // The archived assumptions handler is absent when powsimp examines
  // a composite expression. Atomic values return before that lookup.
  if(expression.args?.length)throw new MissingOrderError();
  return expression;
}

const expansionNames=new Set(['expand','expand_trig','expand_complex','expand_log','expand_func']);
const fractionScaleLimit=1n<<4096n;
function fractionFactors(expr) {
  let scale=1n;
  const top=[],bottom=new Map();
  for(const arg of expr.op==='Mul'?expr.args:[expr]){
    if(arg.op==='num'){
      scale*=arg.q;
      top.push(Integer(arg.p));
    }else if(arg.op==='Pow'&&arg.args[1].op==='num'&&arg.args[1].p<0n){
      const [base,exp]=arg.args;
      bottom.set(key(base),{base,exp:negate(exp)});
    }else top.push(arg);
  }
  return {top:Mul(...top),scale,bottom};
}
const denominatorFactors=bottom=>[...bottom.values()].map(({base,exp})=>Pow(base,exp));
function rationalTogether(expression,deep=false){
  const limit=Symbol('rational combination limit');
  let budget=8192;
  const charge=n=>{if((budget-=n)<0)throw limit;};
  function walk(e,depth=0){
    if(depth>128)throw limit;
    charge(1);
    if(!e.args?.length)return e;
    if(e.op==='Add'){
      const terms=e.args.map(arg=>walk(arg,depth+1)),parts=terms.map(fractionFactors);
      let scale=1n;
      const bottom=new Map();
      for(const part of parts){
        scale=scale/gcd(scale,part.scale)*part.scale;
        if(scale>fractionScaleLimit)throw limit;
        for(const [key,factor] of part.bottom){
          const previous=bottom.get(key);
          if(!previous||numericLess(previous.exp,factor.exp))bottom.set(key,factor);
        }
      }
      if(scale===1n&&bottom.size===0)return Add(...terms);
      charge(parts.length*(1+bottom.size));
      const top=Add(...parts.map(part=>Mul(Integer(scale/part.scale),part.top,
        ...[...bottom.entries()].map(([key,{base,exp}])=>Pow(base,Add(exp,negate(part.bottom.get(key)?.exp??zero())))))));
      return divide(top,Mul(Integer(scale),...denominatorFactors(bottom)));
    }
    if(e.op==='Mul'||e.op==='Pow'||deep){
      const args=e.args.map(arg=>walk(arg,depth+1));
      if(e.op==='Mul')return Mul(...args);
      if(e.op==='Pow')return Pow(...args);
      return args.every((arg,i)=>arg===e.args[i])?e:rebuild(e,args);
    }
    return e;
  }
  try{return walk(expression);}
  catch(error){if(error!==limit)throw error;return expression;}
}
function polynomialExpressions(ring,limit,variables=[],withRoots=false){
  const generators=new Map(variables.map(value=>[key(value),value])),rootDenominators=new Map();
  let budget=8192;
  function arithmetic(node){
    return node.op==='Add'||node.op==='Mul'||node.op==='Pow'&&isExactInteger(node.args[1])&&node.args[1].p>=0n;
  }
  function fractionalPower(node){
    if(!withRoots||node.op!=='Pow')return false;
    const exponent=node.args[1];
    return exponent.op==='num'&&exponent.p>0n&&exponent.q>1n;
  }
  function collect(node,depth=0){
    if(--budget<0||depth>128)throw limit;
    if(node.op==='num')return;
    if(arithmetic(node)){
      for(const arg of node.op==='Pow'?node.args.slice(0,1):node.args)collect(arg,depth+1);
      return;
    }
    if(fractionalPower(node)){
      const [base,exponent]=node.args,baseKey=key(base);
      const prior=rootDenominators.get(baseKey)??1n;
      rootDenominators.set(baseKey,prior/gcd(prior,exponent.q)*exponent.q);
      generators.set(baseKey,base);
    }else{
      if(isNumber(node))throw limit;
      if(variables.some(variable=>key(variable)!==key(node)&&free_symbols(node).has(variable.name)))
        throw new SymbolicEvaluationError(str(node)+' contains an element of the generators set','PolynomialError');
      generators.set(key(node),node);
    }
    if(generators.size>2)throw limit;
  }
  function prepare(...expressions){
    if(generators.size>2)throw limit;
    for(const expr of expressions)collect(expr);
    const explicit=variables.map(key);
    const keys=[...explicit,...[...generators.keys()].filter(k=>!explicit.includes(k)).sort()];
    const bases=keys.map(k=>{
      const base=generators.get(k),q=rootDenominators.get(k);
      return q?Pow(base,Rational(1n,q)):base;
    });
    const scale=(poly,value)=>value===1n?poly:ring.multiply(poly,ring.literal(value));
    const checked=q=>{if(q>fractionScaleLimit)throw limit;return q;};
    function toPolynomial(node){
      const base=fractionalPower(node)?node.args[0]:node,k=key(base),root=rootDenominators.get(k);
      if(root){
        const power=base===node?root:node.args[1].p*(root/node.args[1].q);
        return {poly:ring.power(ring.variable(keys.indexOf(k)),power),q:1n};
      }
      if(node.op==='num')return {poly:ring.literal(node.p),q:checked(node.q)};
      if(node.op==='Add')return node.args.map(toPolynomial).reduce((a,b)=>{
        const q=checked(a.q/gcd(a.q,b.q)*b.q);
        return {poly:ring.add(scale(a.poly,q/a.q),scale(b.poly,q/b.q)),q};
      });
      if(node.op==='Mul')return node.args.map(toPolynomial).reduce((a,b)=>
        ({poly:ring.multiply(a.poly,b.poly),q:checked(a.q*b.q)}));
      if(node.op==='Pow'&&arithmetic(node)){
        const {poly,q}=toPolynomial(node.args[0]),n=node.args[1].p;
        return {poly:ring.power(poly,n),q:checked(q**n)};
      }
      return {poly:ring.variable(keys.indexOf(key(node))),q:1n};
    }
    function fromPolynomial(poly,divisor=1n){
      return Add(...[...poly].map(([key,value])=>Mul(Rational(value,divisor),
        ...ring.exponents(key).map((exp,i)=>exp?Pow(bases[i],Integer(exp)):one()))));
    }
    function fromCoefficients(poly,denominator,coefficientDivisor){
      if(variables.length!==1||keys.length!==2)return fromPolynomial(poly,denominator);
      // An explicit variable can leave another variable in the coefficient
      // ring. Preserve the grouping SymPy gives to the numeric evaluator.
      return Add(...[...ring.coefficientRows(poly)].map(([degree,row])=>{
        let coefficient=fromPolynomial(row,denominator);
        if(coefficientDivisor)coefficient=rationalReduce(divide(coefficient,coefficientDivisor));
        return Mul(Pow(variables[0],Integer(degree)),coefficient);
      }));
    }
    return {scale,fromPolynomial,fromCoefficients,toPolynomial,keys,bases};
  }
  return prepare;
}

function rationalReduce(expression,method='cancel'){
  const limit=Symbol('polynomial reduction limit'),ring=polynomialRing(limit);
  const combined=rationalTogether(expression);
  const {top,scale:content,bottom}=fractionFactors(combined);
  const denominator=Mul(Integer(content),...denominatorFactors(bottom));
  const withRemainder=method==='ratsimp';
  try{
    const {scale,fromPolynomial,toPolynomial}=polynomialExpressions(ring,limit,[],withRemainder)(top,denominator);
    const a=toPolynomial(top),b=toPolynomial(denominator);
    const [n,d]=ring.cancel(scale(a.poly,b.q),scale(b.poly,a.q));
    if(method==='factor'){
      const constants=[],factors=[];
      for(const [poly,exp] of [[n,one()],[d,Integer(-1)]]){
        for(const part of ring.factor(poly)){
          const value=Pow(fromPolynomial(part),exp);
          (isNumber(value)?constants:factors).push(value);
        }
      }
      const coefficient=Mul(...constants);
      // Unlike ordinary multiplication, factor() exposes scalar content
      // outside a single irreducible sum rather than distributing it back.
      if(!isOne(coefficient)&&factors.length===1&&factors[0].op==='Add')
        return {op:'Mul',args:[coefficient,factors[0]]};
      return Mul(coefficient,...factors);
    }
    const divisor=ring.constantTerm(d);
    if(divisor)return fromPolynomial(n,divisor);
    if(withRemainder){
      const division=ring.quotientRemainder(n,d);
      const quotient=fromPolynomial(division.quotient,division.scale);
      const remainder=divide(fromPolynomial(division.remainder),fromPolynomial(scale(d,division.scale)));
      return Add(quotient,remainder);
    }
    return divide(fromPolynomial(n),fromPolynomial(d));
  }catch(error){if(error!==limit)throw error;return withRemainder?combined:expression;}
}
function partialFractionExpression(args,options={}){
  const [expression,variable,positionalFull]=args;
  if(!expression||args.length>3||Object.keys(options).some(name=>name!=='full')||
    (positionalFull&&Object.hasOwn(options,'full')))throw new TypeError('apart requires an expression, optional variable and full flag');
  if(variable&&variable.op!=='symbol'&&variable.name!=='None')
    throw new SymbolicEvaluationError('invalid polynomial generators','GeneratorsError');
  const generators=variable?.op==='symbol'&&variable.name!=='None'?[variable]:[];
  const full=options.full??positionalFull??zero();
  const selectedFull=full.value??!isZero(full);
  if(!expression.args?.length)return expression;
  // The frozen runtime can parse a rational polynomial in one explicit
  // generator. Inferring a domain for the other symbols imports sets.
  const symbols=free_symbols(expression);
  if([...symbols].some(symbol=>symbol!==generators[0]?.name))
    throw new SymbolicEvaluationError('No module named sets','ImportError');
  const limit=Symbol('partial fractions limit'),ring=polynomialRing(limit);
  try{
    const combined=rationalTogether(expression);
    const {top,scale:content,bottom}=fractionFactors(combined);
    const denominator=Mul(Integer(content),...denominatorFactors(bottom));
    const {scale,fromPolynomial,toPolynomial}=polynomialExpressions(ring,limit,generators)(top,denominator);
    const a=toPolynomial(top),b=toPolynomial(denominator);
    const [n,d]=ring.cancel(scale(a.poly,b.q),scale(b.poly,a.q));
    if(!n.size)return zero();
    if(ring.constantTerm(d))return fromPolynomial(n,d.get(0));
    if(selectedFull)throw new MissingOrderError();
    const {quotient,terms}=ring.partialFractions(n,d);
    const ratio=({numerator,denominator})=>divide(fromPolynomial(numerator),fromPolynomial(denominator));
    const fractions=terms.map(term=>divide(ratio(term),Pow(fromPolynomial(term.factor),Integer(term.exponent))));
    return Add(ratio(quotient),...fractions);
  }catch(error){
    if(error!==limit)throw error;
    throw new SymbolicEvaluationError('unsupported partial fraction expression','PolynomialError');
  }
}

const polynomialDivisionNames=new Set(['div','quo','rem','exquo','pdiv','pquo','prem','pexquo']);
const polynomialCommonNames=new Set(['gcd','lcm','cofactors','gcd_list','lcm_list']);
const polynomialEliminationNames=new Set(['resultant','discriminant','subresultants']);
const polynomialCompositionNames=new Set(['compose','decompose']);
const squareFreeNames=new Set(['sqf','sqf_part','sqf_list']);
const extendedGcdNames=new Set(['gcdex','half_gcdex','invert']);
function polynomialGenerators(positional,options,...flags){
  if(positional.length&&options.gens)
    throw new SymbolicEvaluationError("both '*gens' and keyword argument 'gens' supplied",'OptionError');
  for(const name of Object.keys(options))if(!flags.includes(name)&&name!=='gens')
    throw new SymbolicEvaluationError("'"+name+"' flag is not allowed in this context",'FlagError');
  const supplied=options.gens?[options.gens]:positional;
  const variables=supplied.length===1&&['Tuple','List'].includes(supplied[0].op)?supplied[0].args:supplied;
  if(variables.some(variable=>variable.op!=='symbol'))
    throw new SymbolicEvaluationError('invalid polynomial generators','GeneratorsError');
  if(new Set(variables.map(key)).size!==variables.length)throw new SymbolicEvaluationError(
    'duplicated generators: ('+variables.map(value=>str(value)).join(', ')+')','GeneratorsError');
  return variables;
}
const polyObjectMethods=new Set(['as_expr','eval','diff','degree','degree_list','total_degree','nth','coeff_monomial',
  'coeffs','all_coeffs','monoms','terms','LC','TC','content','primitive','clear_denoms','monic','compose','decompose']);
function polynomialObject(args,options={}){
  let [expression,...positional]=args;
  if(!expression)throw new TypeError('Poly requires an expression');
  const variables=polynomialGenerators(positional,options,'field','domain');
  const fail=(message,type='PolynomialError')=>{throw new SymbolicEvaluationError(message,type);};
  if(options.domain&&options.field)fail("'field' option is not allowed together with 'domain'",'OptionError');
  if(options.domain&&options.domain.op!=='String')
    fail('expected a valid domain specification, got '+str(options.domain),'OptionError');
  if(expression.op==='List'){
    if(!variables.length)fail("can't initialize from 'list' without generators",'GeneratorsNeeded');
    if(variables.length!==1)fail("'list' representation not supported",'MultivariatePolynomialError');
    const degree=expression.args.length-1;
    expression=Add(...expression.args.map((coefficient,index)=>Mul(coefficient,Pow(variables[0],Integer(degree-index)))));
  }
  if(expression.op==='Poly'){
    if(!variables.length&&!Object.keys(options).length)return expression;
    [expression]=expression.args;
  }
  const limit=Symbol('polynomial object limit'),ring=polynomialRing(limit);
  try{
    const {bases,keys,toPolynomial,fromPolynomial}=polynomialExpressions(ring,limit,variables)(expression);
    if(!keys.length)fail('specify generators to give '+str(expression)+' a meaning','GeneratorsNeeded');
    const gens=variables.length?variables:bases;
    const coefficientBasis=keys.length>gens.length?bases[1]:null;
    const raw=toPolynomial(expression),value=ring.rationalPolynomial(raw.poly,raw.q);
    const requested=options.domain?.value;
    if(requested&&requested!=='ZZ'&&requested!=='QQ')fail('unsupported polynomial domain','OptionError');
    if(requested&&(coefficientBasis||requested==='ZZ'&&value.q!==1n)){
      const bad=coefficientBasis??Rational([...value.poly.values()].find(c=>c%value.q!==0n),value.q);
      fail((requested==='ZZ'?'expected an integer, got ':'expected `Rational` object, got ')+str(bad),'CoercionFailed');
    }
    const field=options.field?.value??!isZero(options.field??zero());
    const ground=requested??(value.q!==1n||field&&!coefficientBasis?'QQ':'ZZ');
    const domain=coefficientBasis?ground+(field?'(':'[')+str(coefficientBasis)+(field?')':']'):ground;
    function make(poly,denominator,domainName=domain){
      function coefficient(row){
        if(!row.size)return zero();
        const [top,bottom]=ring.cancelCoefficientFraction(row,denominator);
        return divide(fromPolynomial(top),fromPolynomial(bottom));
      }
      const expanded=coefficientBasis
        ?Add(...[...ring.coefficientRows(poly)].map(([degree,row])=>Mul(Pow(gens[0],Integer(degree)),coefficient(row))))
        :fromPolynomial(poly,denominator.get(0));
      return {op:'Poly',args:[expanded,...gens],data:{poly,denominator,domain:domainName,gens,
        coefficientBasis,coefficient,ring,make,limit,fromPolynomial}};
    }
    return make(value.poly,ring.literal(value.q));
  }catch(error){
    if(error!==limit)throw error;
    fail('unsupported polynomial expression');
  }
}

function polynomialObjectMethod(node,name,args,options){
  const {poly,denominator,domain,gens,coefficientBasis,coefficient,ring,make,limit,fromPolynomial}=node.data;
  const fail=(message,type='PolynomialError')=>{throw new SymbolicEvaluationError(message,type);};
  const flag=name==='clear_denoms'?'convert':'auto';
  const unexpected=Object.keys(options).find(key=>key!==flag);
  if(unexpected)fail(name+"() got an unexpected keyword argument '"+unexpected+"'",'TypeError');
  const tuple=args=>({op:'Tuple',args}),list=args=>({op:'List',args});
  function generatorIndex(generator){
    const index=gens.findIndex(value=>key(value)===key(generator));
    if(index<0)fail('a valid generator expected, got '+str(generator));
    return index;
  }
  const coeff=(...powers)=>{
    const key=ring.monomialKey(...powers);
    if(coefficientBasis)return coefficient(ring.coefficientRows(poly).get(powers[0])??new Map());
    return Rational(poly.get(key)??0n,denominator.get(0));
  };
  const degree=(index)=>poly.size?Integer(Math.max(...[...poly.keys()].map(k=>ring.exponents(k)[index]))):negate(constant('oo'));
  try{
    if(polynomialCompositionNames.has(name)){
      const inner=args[0]?.op==='Poly'?args[0].args[0]:args[0];
      const values=name==='compose'?[node.args[0],inner]:[node.args[0]];
      const field=domain==='QQ'||domain.endsWith(')')||args[0]?.data?.domain==='QQ';
      const result=polynomialComposition(name,[...values,...gens],field?{field:one()}:{});
      const wrap=expression=>polynomialObject([expression,...gens],field?{field:one()}:{});
      return name==='compose'?wrap(result):list(result.args.map(wrap));
    }
    if(name==='as_expr')return args.length
      ?replaceSymbols(node.args[0],gens.map((gen,i)=>[gen,args[i]??one()]),true)
      :node.args[0];
    if(name==='eval'){
      if(!args.length)fail('eval() takes at least 2 arguments (1 given)','TypeError');
      if(args.length>3)fail('eval() takes at most 4 arguments ('+(args.length+1)+' given)','TypeError');
      const index=args.length===1?0:generatorIndex(args[0]);
      const value=args[args.length===1?0:1],auto=options.auto??args[2]??one();
      const automatic=auto.value??!isZero(auto);
      if(!automatic&&domain==='ZZ'&&!isExactInteger(value))fail("can't evaluate at "+str(value)+' in '+domain,'DomainError');
      const result=expandSymbolic('expand',replaceSymbols(node.args[0],[[gens[index],value]],true));
      const rest=gens.filter((_,i)=>i!==index);
      const promote=domain==='QQ'||domain==='ZZ'&&value.op==='num'&&value.q!==1n;
      return rest.length?polynomialObject([result,...rest],promote?{domain:{op:'String',value:'QQ'}}:{}):result;
    }
    if(name==='diff'){
      let derivative=poly;
      for(const generator of args.length?args:[gens[0]]){
        const [variable,times]=generator.op==='Tuple'?generator.args:[generator,one()];
        const index=generatorIndex(variable);
        if(!isExactInteger(times)||times.p<0n)fail('invalid order of derivative','ValueError');
        for(let i=0n;i<times.p&&derivative.size;i++)derivative=ring.differentiate(derivative,index);
      }
      return make(derivative,denominator,domain);
    }
    if(name==='degree')return degree(args.length?generatorIndex(args[0]):0);
    if(name==='degree_list')return tuple(gens.map((_,i)=>degree(i)));
    if(name==='total_degree')return Integer(poly.size?Math.max(...[...poly.keys()].map(k=>
      ring.exponents(k).slice(0,gens.length).reduce((a,b)=>a+b,0))):0);
    if(name==='nth'||name==='coeff_monomial'){
      let powers=args;
      if(name==='coeff_monomial'){
        const [monomial]=args;
        if(monomial.op==='Tuple'||monomial.op==='List')powers=monomial.args;
        else{
          const asFactors=monomial.op==='Mul'?monomial.args:[monomial];
          powers=gens.map(()=>zero());
          for(const factor of asFactors){
            if(isOne(factor))continue;
            const [base,exp]=factor.op==='Pow'?factor.args:[factor,one()];
            const index=gens.findIndex(gen=>key(gen)===key(base));
            if(index<0||!isExactInteger(exp)||exp.p<0n)fail('Expected a monomial got '+str(monomial),'ValueError');
            powers[index]=exp;
          }
        }
      }
      if(powers.length!==gens.length)fail(powers.length<gens.length?
        'Integer can only work with integer expressions.':"object of type 'int' has no len()",'TypeError');
      for(const exponent of powers){
        if(!isExactInteger(exponent))fail('Integer can only work with integer expressions.','TypeError');
        if(exponent.p<0n)fail('`n` must be non-negative, got '+str(exponent),'IndexError');
      }
      return powers.some(power=>power.p>32n)?zero():coeff(...powers.map(power=>Number(power.p)));
    }
    const powers=coefficientBasis?[...ring.coefficientRows(poly).keys()].sort((a,b)=>b-a).map(k=>[k]):
      [...poly.keys()].sort((a,b)=>b-a).map(key=>ring.exponents(key).slice(0,gens.length));
    if(!powers.length)powers.push(gens.map(()=>0));
    if(name==='LC')return coeff(...powers[0]);
    if(name==='TC')return coeff(...gens.map(()=>0));
    if(name==='all_coeffs'){
      if(gens.length!==1)fail('multivariate polynomials not supported');
      return list(Array.from({length:powers[0][0]+1},(_,i)=>coeff(powers[0][0]-i)));
    }
    if(name==='coeffs')return list(powers.map(power=>coeff(...power)));
    if(name==='monoms'||name==='terms')return list(powers.map(power=>{
      const monomial=tuple(power.map(Integer));
      return name==='monoms'?monomial:tuple([monomial,coeff(...power)]);
    }));
    if(name==='monic'){
      const automatic=options.auto?.value??!isZero(options.auto??one());
      const nextDomain=automatic?(coefficientBasis?domain.replace('[','(').replace(']',')'):'QQ'):domain;
      if(!poly.size)return make(poly,denominator,nextDomain);
      const row=coefficientBasis?ring.coefficientRows(poly).get(powers[0][0]):ring.literal(ring.leadingCoefficient(poly));
      const [top,bottom]=ring.cancelCoefficientFraction(poly,row);
      const exact=bottom.size===1&&bottom.has(0)&&(domain.startsWith('QQ')||bottom.get(0)===1n);
      if(!automatic&&!domain.endsWith(')')&&!exact){
        const rows=ring.coefficientRows(poly);
        const remainder=[...rows.keys()].sort((a,b)=>b-a).find(degree=>{
          const [,divisor]=ring.cancelCoefficientFraction(rows.get(degree),row);
          return divisor.size!==1||!divisor.has(0)||domain.startsWith('ZZ')&&divisor.get(0)!==1n;
        });
        const failedRow=rows.get(remainder);
        const failedCoefficient=coefficientBasis?coefficient(failedRow):Rational(
          [...failedRow.keys()].sort((a,b)=>b-a).map(k=>failedRow.get(k)).find(c=>c%row.get(0)!==0n),denominator.get(0));
        fail(str(coeff(...powers[0]))+' does not divide '+str(failedCoefficient)+' in '+domain,'ExactQuotientFailed');
      }
      return make(top,bottom,nextDomain);
    }
    if(name==='clear_denoms'){
      return tuple([fromPolynomial(denominator),make(poly,ring.literal(1n),options.convert?.value&&domain==='QQ'?'ZZ':domain)]);
    }
    if(coefficientBasis&&domain.endsWith(')')){
      const content=poly.size?one():zero();
      return name==='content'?content:tuple([content,node]);
    }
    let content=coefficientBasis
      ?ring.multiply(ring.coefficientContent(poly),ring.literal(ring.integerContent(poly)))
      :ring.literal(ring.integerContent(poly));
    let contentDenominator=denominator;
    if(coefficientBasis&&domain.startsWith('QQ[')){
      const result=ring.rationalCoefficientRing().coefficientContent({poly,q:denominator.get(0)});
      content=result.poly;contentDenominator=ring.literal(result.q);
    }
    const scalar=divide(fromPolynomial(content),fromPolynomial(contentDenominator));
    if(name==='content')return scalar;
    const primitive=poly.size?ring.divide(poly,content):poly;
    const top=ring.multiply(primitive,contentDenominator);
    const [reduced,bottom]=poly.size?ring.cancelCoefficientFraction(top,denominator):[poly,denominator];
    return tuple([scalar,make(reduced,bottom,domain)]);
  }catch(error){
    if(error!==limit)throw error;
    fail('unsupported polynomial expression');
  }
}

function polynomialDivision(name,args,options={}){
  const [numerator,denominator,...positional]=args;
  if(!denominator)throw new TypeError(name+' requires a dividend and divisor');
  const variables=polynomialGenerators(positional,options,'auto');
  const limit=Symbol('polynomial division limit'),ring=polynomialRing(limit);
  try{
    const conversion=polynomialExpressions(ring,limit,variables);
    const {scale,fromPolynomial,fromCoefficients:rebuild,toPolynomial,keys}=conversion(numerator,denominator);
    if(!keys.length)throw new SymbolicEvaluationError(
      name+'('+str(numerator)+', '+str(denominator)+') failed without generators','ComputationFailed');
    const a=toPolynomial(numerator),b=toPolynomial(denominator);
    if(!b.poly.size)throw new SymbolicEvaluationError('polynomial division','ZeroDivisionError');
    const automatic=options.auto?.value??!isZero(options.auto??one());
    const hasCoefficientVariable=variables.length===1&&keys.length===2;
    let quotient,remainder;
    if(name.startsWith('p')){
      const divided=ring.pseudoDivision(a.poly,b.poly);
      // Clearing rational input denominators also scales the divisor's
      // leading coefficient, which participates in every pseudo step.
      const denominatorScale=a.q*b.q**BigInt(divided.exponent);
      quotient=rebuild(scale(divided.quotient,b.q),denominatorScale);
      remainder=rebuild(divided.remainder,denominatorScale);
    }else if(automatic&&hasCoefficientVariable){
      const divided=ring.pseudoDivision(a.poly,b.poly,false);
      const divisor=fromPolynomial(divided.scale);
      quotient=rebuild(scale(divided.quotient,b.q),a.q,divisor);
      remainder=rebuild(divided.remainder,a.q,divisor);
    }else{
      const divided=ring.recursiveDivision(a.poly,b.poly,automatic||a.q!==1n||b.q!==1n);
      quotient=rebuild(scale(divided.quotient,b.q),divided.scale*a.q);
      remainder=rebuild(divided.remainder,divided.scale*a.q);
    }
    if((name==='exquo'||name==='pexquo')&&!isZero(remainder)){
      const divisor=str(rebuild(b.poly,b.q)),dividend=str(rebuild(a.poly,a.q));
      throw new SymbolicEvaluationError(divisor+' does not divide '+dividend,'ExactQuotientFailed');
    }
    if(name.endsWith('quo'))return quotient;
    if(name.endsWith('rem'))return remainder;
    return {op:'Tuple',args:[quotient,remainder]};
  }catch(error){
    if(error!==limit)throw error;
    throw new SymbolicEvaluationError('unsupported polynomial expression','PolynomialError');
  }
}

function polynomialCommon(name,args,options={}){
  const multiple=name.startsWith('lcm'),cofactors=name==='cofactors';
  const list=name.endsWith('_list'),offset=list?1:2;
  const variables=polynomialGenerators(args.slice(offset),options,'field');
  if(args.length<offset||list&&!['List','Tuple'].includes(args[0].op))
    throw new TypeError(name+' requires '+(list?'a sequence':'two expressions'));
  const inputs=list?args[0].args:args.slice(0,2);
  if(!inputs.length)return multiple?one():zero();
  if(inputs.length===1)return inputs[0];
  const limit=Symbol('polynomial factor limit'),ring=polynomialRing(limit);
  try{
    const {keys,toPolynomial,fromPolynomial,fromCoefficients,scale}=polynomialExpressions(ring,limit,variables)(...inputs);
    if(!keys.length){
      const common=(a,b)=>Rational(gcd(a.p,b.p),a.q/gcd(a.q,b.q)*b.q);
      if(cofactors){
        const [a,b]=inputs,g=common(a,b);
        if(isZero(g))throw new SymbolicEvaluationError('integer division or modulo by zero','ZeroDivisionError');
        return {op:'Tuple',args:[g,divide(a,g),divide(b,g)]};
      }
      return inputs.reduce(multiple?(a,b)=>isZero(a)||isZero(b)?zero():divide(Mul(a,b),common(a,b)):common);
    }
    const values=inputs.map(value=>{
      const {poly,q}=toPolynomial(value);
      return ring.rationalPolynomial(poly,q);
    });
    const field=options.field?.value??!isZero(options.field??zero());
    const coefficientVariable=variables.length===1&&keys.length===2;
    const rationals=values.some(value=>value.q!==1n);
    const rebuild=(value,divisor)=>fromCoefficients(value.poly,value.q,divisor);
    if(coefficientVariable&&rationals&&!field){
      const domain=ring.rationalCoefficientRing();
      const g=values.reduce(multiple?domain.multiple:domain.common);
      if(!cofactors)return rebuild(g);
      const factors=g.poly.size?values.map(value=>rebuild(domain.exactQuotient(value,g))):[zero(),zero()];
      return {op:'Tuple',args:[rebuild(g),...factors]};
    }
    const monic=field||rationals;
    const fieldCoefficient=field&&coefficientVariable;
    function calculate(a,b){
      if(multiple&&(!a.poly.size||!b.poly.size))return {poly:new Map(),q:1n};
      const common=ring.integerPolynomialGcd(a.poly,b.poly);
      const poly=multiple?ring.multiply(ring.divide(a.poly,common),b.poly):common;
      return {poly,q:monic?(ring.leadingCoefficient(poly)??1n):1n};
    }
    const g=values.reduce(calculate);
    let leadingRow;
    if(fieldCoefficient&&g.poly.size){
      const rows=ring.coefficientRows(g.poly);
      leadingRow=rows.get(Math.max(...rows.keys()));
      g.q=1n;
    }
    const result=rebuild(g,leadingRow&&fromPolynomial(leadingRow));
    if(!cofactors)return result;
    const factors=g.poly.size?values.map(value=>{
      let poly=ring.divide(value.poly,g.poly);
      poly=leadingRow?ring.multiply(poly,leadingRow):scale(poly,g.q);
      return rebuild({poly,q:value.q});
    }):[zero(),zero()];
    return {op:'Tuple',args:[result,...factors]};
  }catch(error){
    if(error!==limit)throw error;
    throw new SymbolicEvaluationError('unsupported polynomial expression','PolynomialError');
  }
}

function polynomialElimination(name,args,options={}){
  const isDiscriminant=name==='discriminant',count=isDiscriminant?1:2;
  const operands=args.slice(0,count);
  if(operands.length<count)throw new TypeError(name+' requires '+(isDiscriminant?'an expression':'two expressions'));
  if(name!=='resultant'&&Object.hasOwn(options,'includePRS'))
    throw new SymbolicEvaluationError("'includePRS' is not a valid option",'OptionError');
  const variables=polynomialGenerators(args.slice(count),options,'field','includePRS');
  // Pseudo-remainders can temporarily have a greater coefficient degree
  // than the subresultants after their exact divisions.
  const limit=Symbol('polynomial elimination limit'),ring=polynomialRing(limit,128);
  try{
    const {keys,toPolynomial,fromPolynomial,fromCoefficients}=polynomialExpressions(ring,limit,variables)(...operands);
    if(!keys.length)throw new SymbolicEvaluationError(
      name+'('+operands.map(value=>str(value)).join(', ')+') failed without generators','ComputationFailed');
    const [a,b]=operands.map(operand=>{
      const {poly,q}=toPolynomial(operand);
      return ring.rationalPolynomial(poly,q);
    });
    const domain=ring.rationalCoefficientRing();
    if(isDiscriminant){
      const {poly,q}=domain.discriminant(a);
      return fromPolynomial(poly,q);
    }
    const calculated=domain.subresultants(a,b);
    const {poly,q}=calculated.resultant,value=fromPolynomial(poly,q);
    const includePRS=options.includePRS?.value??!isZero(options.includePRS??zero());
    if(name==='resultant'&&!includePRS)return value;
    const sequence=calculated.sequence.map(value=>fromCoefficients(value.poly,value.q));
    if(name==='subresultants'){
      if(!a.poly.size||!b.poly.size){
        const other=a.poly.size?a:b;
        if((variables.length||keys.length)>1)throw new SymbolicEvaluationError(
          "unsupported operand type(s) for //: '"+(other.poly.size?'Infinity':'NaN')+"' and 'int'",'TypeError');
        if([...other.poly.keys()].some(key=>ring.exponents(key)[0]>0))
          throw new SymbolicEvaluationError('cannot convert float infinity to integer','OverflowError');
        sequence.push(fromPolynomial(other.poly,other.q),zero());
      }
      return {op:'List',args:sequence};
    }
    return {op:'Tuple',args:[value,{op:'List',args:sequence}]};
  }catch(error){
    if(error!==limit)throw error;
    throw new SymbolicEvaluationError('unsupported polynomial expression','PolynomialError');
  }
}
function polynomialComposition(name,args,options={}){
  const count=name==='compose'?2:1,operands=args.slice(0,count);
  if(operands.length<count||!operands.every(Boolean))
    throw new TypeError(name+' requires '+(count===2?'two expressions':'an expression'));
  const supplied=polynomialGenerators(args.slice(count),options,'field','polys');
  const typed=operands.filter(operand=>operand.op==='Poly');
  const variables=supplied.length?supplied:[...new Map(
    typed.flatMap(operand=>operand.data.gens).map(variable=>[key(variable),variable])
  ).values()];
  const expressions=operands.map(operand=>operand.op==='Poly'?operand.args[0]:operand);
  const asPolys=options.polys?.value??(typed.length>0);
  const inField=options.field===undefined
    ?typed.some(operand=>operand.data.domain==='QQ'||operand.data.domain.endsWith(')'))
    :options.field.value??!isZero(options.field);
  const limit=Symbol('polynomial composition limit'),ring=polynomialRing(limit);
  try{
    const {keys,bases,toPolynomial,fromPolynomial}=polynomialExpressions(ring,limit,variables)(...expressions);
    if(!keys.length)throw new SymbolicEvaluationError(
      name+'('+operands.map(value=>str(value)).join(', ')+') failed without generators','ComputationFailed');
    const [outer,inner]=expressions.map(operand=>{
      const {poly,q}=toPolynomial(operand);
      return ring.rationalPolynomial(poly,q);
    });
    const rebuild=value=>{
      const expression=fromPolynomial(value.poly,value.q);
      return asPolys?polynomialObject([expression,...(variables.length?variables:bases)],inField?{field:one()}:{})
        :expression;
    };
    if(name==='compose')return rebuild(ring.compose(outer,inner));
    if(keys.length!==1)throw new SymbolicEvaluationError('univariate polynomial expected','ValueError');
    return {op:'List',args:ring.decompose(outer,inField||outer.q!==1n).map(rebuild)};
  }catch(error){
    if(error!==limit)throw error;
    throw new SymbolicEvaluationError('unsupported polynomial expression','PolynomialError');
  }
}

function extendedGcd(name,args,options={}){
  const [a,b,...positional]=args;
  if(!b)throw new TypeError(name+' requires two expressions');
  const variables=polynomialGenerators(positional,options,'auto','field');
  const tuple=args=>({op:'Tuple',args});
  const divisionError=message=>new SymbolicEvaluationError(message,'ZeroDivisionError');
  const notInvertible=()=>new SymbolicEvaluationError('zero divisor','NotInvertible');
  if(!variables.length&&isExactInteger(a)&&isExactInteger(b)){
    let left=a.p<0n?-a.p:a.p,right=b.p<0n?-b.p:b.p;
    let s=1n,t=0n,nextS=0n,nextT=1n;
    if(!left&&!right){s=0n;t=1n;}
    while(right){
      const q=left/right;
      [left,right]=[right,left%right];
      [s,nextS]=[nextS,s-q*nextS];
      [t,nextT]=[nextT,t-q*nextT];
    }
    if(a.p<0n)s=-s;
    if(b.p<0n)t=-t;
    if(name==='gcdex')return tuple([Integer(s),Integer(t),Integer(left)]);
    if(name==='half_gcdex')return tuple([Integer(s),Integer(left)]);
    if(left!==1n)throw notInvertible();
    if(!b.p)throw divisionError('integer division or modulo by zero');
    let remainder=s%b.p;
    if(remainder&&(remainder<0n)!==(b.p<0n))remainder+=b.p;
    return Integer(remainder);
  }
  const limit=Symbol('extended polynomial gcd limit'),ring=polynomialRing(limit,128);
  try{
    const {keys,toPolynomial,fromPolynomial}=polynomialExpressions(ring,limit,variables)(a,b);
    if(!keys.length)throw new SymbolicEvaluationError(
      name+'('+str(a)+', '+str(b)+') failed without generators','ComputationFailed');
    if((variables.length||keys.length)>1)throw new SymbolicEvaluationError('univariate polynomial expected','ValueError');
    const values=[a,b].map(value=>{
      const {poly,q}=toPolynomial(value);
      return ring.rationalPolynomial(poly,q);
    });
    const field=options.field?.value??!isZero(options.field??zero());
    const auto=options.auto?.value??!isZero(options.auto??one());
    const coefficientVariable=keys.length===2;
    const rationals=values.some(value=>value.q!==1n);
    if(!field&&!auto&&(coefficientVariable||!rationals)){
      const domain=(rationals?'QQ':'ZZ')+(coefficientVariable?'['+str(fromPolynomial(ring.variable(1)))+']':'');
      throw new SymbolicEvaluationError("can't compute half extended GCD over "+domain,'DomainError');
    }
    if(!values[1].poly.size&&(name==='gcdex'||!values[0].poly.size))throw divisionError('polynomial division');
    const result=ring.extendedGcd(...values,name,coefficientVariable);
    if(!result)throw notInvertible();
    if(!result.length)throw divisionError('polynomial division');
    const expressions=result.map(({numerator,denominator})=>{
      if(!coefficientVariable)return fromPolynomial(numerator,denominator.get(0));
      return Add(...[...ring.coefficientRows(numerator)].map(([degree,row])=>{
        const [top,bottom]=ring.cancelCoefficientFraction(row,denominator);
        return Mul(Pow(variables[0],Integer(degree)),divide(fromPolynomial(top),fromPolynomial(bottom)));
      }));
    });
    return name==='invert'?expressions[0]:tuple(expressions);
  }catch(error){
    if(error!==limit)throw error;
    throw new SymbolicEvaluationError('unsupported polynomial expression','PolynomialError');
  }
}

function squareFree(name,args,options={}){
  const [expression,...positional]=args;
  if(!expression)throw new TypeError(name+' requires an expression');
  if(Object.hasOwn(options,'fraction'))throw new SymbolicEvaluationError("'fraction' is not a valid option",'OptionError');
  const variables=polynomialGenerators(positional,options,'field');
  const field=options.field?.value??!isZero(options.field??zero());
  const limit=Symbol('square-free factor limit'),ring=polynomialRing(limit);
  const tuple=(...args)=>({op:'Tuple',args});
  const list=args=>({op:'List',args});
  try{
    if(name==='sqf_part'){
      const fraction=fractionFactors(expression);
      const input=!variables.length&&fraction.bottom.size?fraction.top:expression;
      if(input!==expression&&isNumber(input))
        return divide(one(),expandSymbolic('expand',Mul(...denominatorFactors(fraction.bottom))));
      const {keys,toPolynomial,fromPolynomial,fromCoefficients}=polynomialExpressions(ring,limit,variables)(input);
      if(!keys.length)throw new SymbolicEvaluationError(
        'sqf_part('+str(expression)+') failed without generators','ComputationFailed');
      const raw=toPolynomial(input),{poly,q}=ring.rationalPolynomial(raw.poly,raw.q);
      const part=ring.squareFreePart(poly);
      if(variables.length===1&&keys.length===2){
        const rows=ring.coefficientRows(part);
        const divisor=field&&rows.size?fromPolynomial(rows.get(Math.max(...rows.keys()))):null;
        return fromCoefficients(part,1n,divisor);
      }
      return fromPolynomial(part,field||q!==1n?ring.leadingCoefficient(part)??1n:1n);
    }
    let coefficient=one();
    const factors=[];
    function denseCoefficients(poly,nested,denominator=1n){
      const rows=ring.coefficientRows(poly),degree=Math.max(...rows.keys());
      const result=[];
      for(let exponent=degree;exponent>=0;exponent--){
        const row=rows.get(exponent);
        if(!nested){result.push(Rational(row?.get(0)??0n,denominator));continue;}
        const values=[];
        if(row)for(let k=Math.max(...row.keys());k>=0;k--)values.push(Rational(row.get(k)??0n,denominator));
        result.push(values);
      }
      return result;
    }
    function orderCoefficients(a,b){
      if(Array.isArray(a)!==Array.isArray(b))return Array.isArray(a)?1:-1;
      if(!Array.isArray(a))return numericLess(a,b)?-1:numericLess(b,a)?1:0;
      for(let i=0;i<Math.min(a.length,b.length);i++){
        const order=orderCoefficients(a[i],b[i]);
        if(order)return order;
      }
      return a.length-b.length;
    }
    for(const term of expression.op==='Mul'?expression.args:[expression]){
      if(isNumber(term)){coefficient=Mul(coefficient,term);continue;}
      const [base,exponent]=term.op==='Pow'&&isExactInteger(term.args[1])?term.args:[term,one()];
      if(name==='sqf_list'&&exponent.p<0n)throw new SymbolicEvaluationError(
        'a polynomial expected, got '+str(expression),'PolynomialError');
      // Infer the generators separately for each factored input term.
      const {keys,toPolynomial,fromPolynomial,fromCoefficients}=polynomialExpressions(ring,limit,variables)(base);
      const raw=toPolynomial(base),{poly,q}=ring.rationalPolynomial(raw.poly,raw.q);
      const split=ring.squareFreeFactors(poly);
      const coefficientVariable=variables.length===1&&keys.length===2;
      const content=coefficientVariable?fromPolynomial(split.coefficient):one();
      coefficient=Mul(coefficient,Pow(Mul(Rational(split.scalar,q),content),exponent));
      if(!variables.length&&keys.length===2){
        const degree=Math.min(...[...split.coefficient.keys()].map(key=>ring.exponents(key)[1]));
        if(degree>0)factors.push([fromPolynomial(ring.variable(1)),BigInt(degree)*exponent.p,[one(),zero()]]);
      }
      for(const [factor,multiplicity] of split.factors){
        const power=BigInt(multiplicity)*exponent.p;
        let value=fromCoefficients(factor,1n);
        let denominator=1n;
        if(field){
          const rows=ring.coefficientRows(factor);
          const leading=coefficientVariable?fromPolynomial(rows.get(Math.max(...rows.keys()))):Integer(ring.leadingCoefficient(factor));
          coefficient=Mul(coefficient,Pow(leading,Integer(power)));
          value=coefficientVariable?fromCoefficients(factor,1n,leading):fromPolynomial(factor,leading.p);
          if(!coefficientVariable)denominator=leading.p;
        }
        factors.push([value,power,name==='sqf_list'?denseCoefficients(factor,keys.length===2,denominator):null]);
      }
    }
    if(name==='sqf')return Mul(coefficient,...factors.map(([factor,power])=>Pow(factor,Integer(power))));
    // SymPy compares multiplicity, then the length and values of the
    // dense coefficient arrays. Printed term order gives different ties.
    factors.sort(([,i,a],[,j,b])=>i<j?-1:i>j?1:a.length-b.length||orderCoefficients(a,b));
    return tuple(coefficient,list(factors.map(([factor,power])=>tuple(factor,Integer(power)))));
  }catch(error){
    if(error!==limit)throw error;
    throw new SymbolicEvaluationError('unsupported polynomial expression','PolynomialError');
  }
}

function expandSymbolic(name,expression,options={}){
  const flag=(key,defaultValue=true)=>Object.hasOwn(options,key)?options[key].value??!isZero(options[key]):defaultValue;
  const funcOnly=name==='expand_func',regular=name!=='expand_log'&&!funcOnly,force=flag('force',false);
  const deep=flag('deep'),mul=flag('mul',regular),multinomial=flag('multinomial',regular);
  const powerExp=flag('power_exp',regular),special=flag('func',funcOnly);
  const trig=flag('trig',name==='expand_trig'),complexExpansion=flag('complex',name==='expand_complex');
  const limit=Symbol('expansion limit');
  let budget=8192;
  function charge(count=1){
    budget-=count;
    if(budget<0)throw limit;
  }
  function distribute(factors){
    let terms=[one()];
    for(const factor of factors){
      const addends=factor.op==='Add'?factor.args:[factor];
      charge(terms.length*addends.length);
      terms=terms.flatMap(term=>addends.map(addend=>Mul(term,addend)));
    }
    return Add(...terms);
  }
  function circularExpansion(op,angle){
    charge();
    if(angle.op==='Add'){
      const [a,...rest]=angle.args,b=Add(...rest);
      if(op==='tan'){
        const t=circularExpansion('tan',a),u=circularExpansion('tan',b);
        return divide(Add(t,u),Add(one(),negate(Mul(t,u))));
      }
      const s=circularExpansion('sin',a),t=circularExpansion('sin',b);
      const c=circularExpansion('cos',a),d=circularExpansion('cos',b);
      return op==='sin'?Add(Mul(s,d),Mul(t,c)):Add(Mul(c,d),negate(Mul(s,t)));
    }
    if(angle.op==='Mul'&&isExactInteger(angle.args[0])){
      const [n,...rest]=angle.args;
      if(n.p===2n&&op==='sin'){
        const a=Mul(...rest);
        return Mul(Integer(2),circularExpansion('sin',a),circularExpansion('cos',a));
      }
      if(n.p>=2n&&n.p<=64n&&(op==='sin'||op==='cos')){
        const a=Mul(...rest),c=circularExpansion('cos',a);
        // Chebyshev T(n) for cos(n*a) and U(n-1) for sin(n*a).
        const degree=Number(n.p)-(op==='sin'?1:0);
        let prev=one(),cur=op==='sin'?Mul(Integer(2),c):c;
        for(let i=2;i<=degree;i++)[prev,cur]=[cur,Add(distribute([Integer(2),c,cur]),negate(prev))];
        return op==='cos'?cur:distribute([circularExpansion('sin',a),cur]);
      }
    }
    return call(op,angle);
  }
  function logarithmExpansion(arg){
    charge();
    if(arg.op==='exp'&&!mayBeComplex(arg.args[0]))return arg.args[0];
    if(arg.op==='Pow'){
      const [base,exponent]=arg.args;
      const real=knownReal(exponent)||provenSign(exponent)!==null;
      if(base.op==='constant'&&base.name==='E'&&real)return exponent;
      // The bundled power rule calls unpolarify, which reaches the missing
      // assumptions module even for an ordinary integer exponent.
      if(force||provenSign(base)===1&&real)throw new MissingOrderError();
    }
    if(arg.op==='Mul'){
      const expanded=[],unresolved=[];
      for(const factor of arg.args){
        const sign=provenSign(factor);
        if(force||sign===1)expanded.push(logarithmExpansion(factor));
        else if(sign===-1){
          expanded.push(logarithmExpansion(negate(factor)));
          unresolved.push(Integer(-1));
        }else unresolved.push(factor);
      }
      if(expanded.length){
        const rest=Mul(...unresolved);
        return Add(...expanded,rest.op==='Mul'?logarithm(rest):logarithmExpansion(rest));
      }
    }
    if(provenSign(arg)===-1)return Add(logarithmExpansion(negate(arg)),Mul(constant('I'),constant('pi')));
    if(isExactInteger(arg)&&arg.p>3n){
      const bits=arg.p.toString(2).length;
      if(bits<=256){
        for(let degree=BigInt(bits-1);degree>=2n;degree--){
          charge();
          const base=exactRoot(arg.p,degree);
          if(base!==null)return Mul(Integer(degree),logarithm(Integer(base)));
        }
      }
    }
    return logarithm(arg);
  }
  function walk(node,depth=0){
    charge();
    if(depth>128)throw limit;
    if(!node.args?.length)return node;
    const args=deep?node.args.map(a=>walk(a,depth+1)):node.args;
    const [a,b]=args;
    if(node.op==='Mul')return mul?distribute(args):Mul(...args);
    if(node.op==='Pow'){
      if(multinomial&&a.op==='Add'&&isExactInteger(b)){
        const n=b.p<0n?-b.p:b.p;
        if(n>64n)throw limit;
        let result=one();
        for(let i=0n;i<n;i++)result=distribute([result,a]);
        return b.p<0n?Pow(result,Integer(-1)):result;
      }
      // Mul would recombine powers of the same base and undo power_exp.
      if(powerExp&&b.op==='Add')
        return {op:'Mul',args:b.args.map(term=>Pow(a,term)).sort(compare)};
      return Pow(a,b);
    }
    if(node.op==='exp'){
      if(complexExpansion&&mayBeComplex(a)){
        const parts=a.op==='Add'?a.args:[a],real=[],imag=[];
        for(const term of parts){
          const factor=imaginaryFactor(term);
          if(factor)imag.push(factor);
          else if(!mayBeComplex(term))real.push(term);
          else return call('exp',a);
        }
        const angle=Add(...imag);
        return distribute([call('exp',Add(...real)),Add(call('cos',angle),Mul(constant('I'),call('sin',angle)))]);
      }
      if(powerExp&&a.op==='Add')return Mul(...a.args.map(arg=>call('exp',arg)));
    }
    if(node.op==='log'&&flag('log',!funcOnly)){
      // Use the product's factors when generic expansion distributed it.
      const original=node.args[0];
      return logarithmExpansion(original.op==='Mul'&&a.op!=='Mul'?original:a);
    }
    if(trig&&['sin','cos','tan'].includes(node.op))return circularExpansion(node.op,a);
    if(special&&node.op==='harmonic')return expandHarmonic(args);
    return args.every((arg,i)=>arg===node.args[i])?node:rebuild(node,args);
  }
  function reduceCoefficient(term,modulus){
    const coefficient=term.op==='Mul'?term.args[0]:term;
    if(!isExactInteger(coefficient))return modulus===1n&&!isNumber(coefficient)?zero():term;
    const p=(coefficient.p%modulus+modulus)%modulus;
    return term.op==='Mul'?Mul(Integer(p),...term.args.slice(1)):Integer(p);
  }
  try{
    const expanded=walk(expression),modulus=options.modulus;
    if(!isExactInteger(modulus)||modulus.p<=0n)return expanded;
    return expanded.op==='Add'?Add(...expanded.args.map(term=>reduceCoefficient(term,modulus.p))):reduceCoefficient(expanded,modulus.p);
  }catch(error){
    if(error!==limit)throw error;
    return expression;
  }
}

const trigProducts=[
  ['sin','cos',-1,'tan'], ['tan','cos',1,'sin'],
  ['sinh','cosh',-1,'tanh'], ['tanh','cosh',1,'sinh'],
];
const trigFamilies=[
  ['cos','sin',1,'tan'], ['cosh','sinh',-1,'tanh'],
];
// First function, coefficient of the matching constant, and replacement power.
const trigSquaresWithConstant=[
  ['cos',-1,'sin',2], ['sin',-1,'cos',2], ['tan',1,'cos',-2],
  ['cot',1,'sin',-2], ['tanh',-1,'cosh',-2],
];

function simplifyTrigProduct(expression) {
  const factors=expression.args;
  const factorKeys=factors.map(key);
  for(const [op,partner,sign,result] of trigProducts){
    for(let i=0;i<factors.length;i++){
      const factor=factors[i], [base,power]=factor.op==='Pow'?factor.args:[factor,one()];
      if(base.op!==op||!isExactInteger(power))continue;
      const [angle]=base.args;
      const wanted=Pow(call(partner,angle),Integer(BigInt(sign)*power.p));
      const j=factorKeys.indexOf(key(wanted));
      if(j<0)continue;
      const output=Mul(...factors.filter((_,index)=>index!==i&&index!==j),Pow(call(result,angle),power));
      return output.op==='Mul'?simplifyTrigProduct(output):output;
    }
  }
  for(const [cosine,sine] of trigFamilies){
    for(const sineFactor of factors){
      if(sineFactor.op!==sine)continue;
      const [angle]=sineFactor.args;
      const cosineIndex=factorKeys.indexOf(key(call(cosine,angle)));
      if(cosineIndex>=0)return Mul(Rational(1n,2n),call(sine,Mul(Integer(2),angle)),
        ...factors.filter((factor,index)=>factor!==sineFactor&&index!==cosineIndex));
    }
  }
  return expression;
}

function combineTrigAngleTerms(factors,terms) {
  for(const [cosine,sine,squareSign,tangent] of trigFamilies){
    const cv=factors.find(factor=>factor.op===cosine);
    if(!cv)continue;
    const a=cv.args[0];
    const coefficient=Mul(...factors.filter(factor=>factor!==cv));
    const reciprocalPartner=Mul(Integer(squareSign),coefficient,call(tangent,a),call(sine,a));
    if(terms.has(key(reciprocalPartner)))return [reciprocalPartner,Mul(coefficient,Pow(cv,Integer(-1)))];

    for(const other of factors){
      if(other===cv||(other.op!==cosine&&other.op!==sine))continue;
      const b=other.args[0];
      // Use one orientation for the mixed product so subtraction keeps a stable sign.
      if(other.op===sine&&compare(b,a)>0)continue;
      const shared=Mul(...factors.filter(factor=>factor!==cv&&factor!==other));
      const isSine=other.op===sine;
      const counterpart=isSine?Mul(call(sine,a),call(cosine,b)):Mul(call(sine,a),call(sine,b));
      const sumSign=isSine?1:-squareSign;
      for(const sign of [sumSign,-sumSign]){
        const partner=Mul(Integer(sign),shared,counterpart);
        if(!terms.has(key(partner)))continue;
        const [first,second]=isSine?[b,a]:[a,b];
        const angle=Add(first,Mul(Integer(sign===sumSign?1:-1),second));
        return [partner,Mul(shared,call(isSine?sine:cosine,angle))];
      }
    }
  }
  return null;
}

function simplifyTrigSum(expression) {
  const terms=new Map(expression.args.map(term=>[key(term),term]));
  const replacePair=(termKey,partner,replacement)=>{
    const partnerKey=key(partner);
    terms.delete(termKey);
    terms.delete(partnerKey);
    const output=Add(replacement,...terms.values());
    return output.op==='Add'?simplifyTrigSum(output):output;
  };
  for(const [termKey,term] of terms){
    const factors=term.op==='Mul'?term.args:[term];
    const anglePair=combineTrigAngleTerms(factors,terms);
    if(anglePair)return replacePair(termKey,...anglePair);
    for(const factor of factors){
      if(factor.op!=='Pow'||!isExactInteger(factor.args[1]))continue;
      const [base,exponent]=factor.args;
      if(exponent.p!==2n&&(exponent.p!==4n||base.op!=='cos'))continue;
      const paired=trigFamilies.find(([op])=>op===base.op);
      const withConstant=trigSquaresWithConstant.find(([op])=>op===base.op);
      if(!paired&&!withConstant)continue;
      const [angle]=base.args;
      const coefficient=Mul(...factors.filter(part=>part!==factor));
      let partner,replacement;
      if(paired){
        const [,op,sign]=paired;
        for(const partnerSign of [sign,-sign]){
          if(exponent.p===4n&&partnerSign===sign)continue;
          const candidate=Mul(Integer(partnerSign),coefficient,Pow(call(op,angle),exponent));
          if(!terms.has(key(candidate)))continue;
          partner=candidate;
          replacement=partnerSign===sign?coefficient:Mul(coefficient,call(base.op,Mul(Integer(2),angle)));
          break;
        }
      }
      if(!partner&&withConstant&&exponent.p===2n){
        const [,sign,op,power]=withConstant;
        const candidate=Mul(Integer(sign),coefficient);
        if(terms.has(key(candidate))){
          partner=candidate;
          replacement=Mul(candidate,Pow(call(op,angle),Integer(power)));
        }
      }
      if(partner)return replacePair(termKey,partner,replacement);
    }
  }
  return expression;
}

function simplifyTrig(expression) {
  if(!expression.args?.length)return expression;
  const args=expression.args.map(simplifyTrig);
  const result=args.every((arg,i)=>arg===expression.args[i])?expression:rebuild(expression,args);
  if(result.op==='Mul')return simplifyTrigProduct(result);
  if(result.op==='Add')return simplifyTrigSum(result);
  return result;
}

function simplifySymbolic(expression){
  if(!expression.args?.length)return expression;
  if(!['Add','Mul','Pow','exp'].includes(expression.op)){
    const args=expression.args.map(simplifySymbolic);
    return args.every((arg,i)=>arg===expression.args[i])?expression:rebuild(expression,args);
  }
  const normal=rationalTogether(expression,true);
  // The archived simplify() normalizes fractions before powsimp().
  return archivedPowsimp(normal);
}

function combineLogarithms(expression, force = false) {
  const canCombine = term => term.op === 'log' &&
    (provenSign(term.args[0]) === 1 || force && provenSign(term.args[0]) === null);
  const canBecomeExponent = term => {
    if (knownReal(term)) return true;
    if (term.op === 'log' && provenSign(term.args[0]) === 1) return true;
    if (!force) return false;
    const imaginarySign = provenSign(projection('im', term));
    return imaginarySign === null || imaginarySign === 0;
  };
  const size = term => 1 + (term.args ?? []).reduce((count, arg) => count + size(arg), 0);
  const cost = term => size(term) + (isNumber(term) && provenSign(term) === -1 ? 1 : 0);

  function walk(node) {
    if (!node.args?.length) return node;
    const args = node.args.map(walk);
    const result = args.every((arg, i) => arg === node.args[i]) ? node : rebuild(node, args);
    if (result.op !== 'Add' && result.op !== 'Mul') return result;

    const groups = new Map(), other = [];
    for (const term of result.op === 'Add' ? result.args : [result]) {
      const outside = [], exponents = [], logs = [];
      for (const factor of term.op === 'Mul' ? term.args : [term]) {
        if (factor.op === 'num' && factor.p < 0n) {
          outside.push(Integer(-1));
          exponents.push(negate(factor));
        } else if (canCombine(factor)) logs.push(factor);
        else if (canBecomeExponent(factor)) exponents.push(factor);
        else outside.push(factor);
      }
      if (!logs.length) {
        other.push(term);
        continue;
      }

      // The legacy implementation nests products of logs in expression order.
      logs.sort((a, b) => size(a) - size(b) || comparePrintKeys(printSortKey(a), printSortKey(b)));
      const base = logs.reduce((power, log, i) => Pow(log.args[0], i ? logarithm(power) : power), Mul(...exponents));
      const coefficient = Mul(...outside);
      const id = key(coefficient);
      const group = groups.get(id);
      if (group) group.bases.push(base);
      else groups.set(id, {coefficient, bases: [base]});
    }

    for (const [id, {coefficient, bases}] of groups) {
      groups.delete(id);
      const opposite = key(negate(coefficient));
      const partner = groups.get(opposite);
      let scale = coefficient, argument = Mul(...bases);
      if (partner) {
        groups.delete(opposite);
        const denominator = Mul(...partner.bases);
        if (cost(coefficient) > cost(partner.coefficient)) {
          scale = partner.coefficient;
          argument = divide(denominator, argument);
        } else argument = divide(argument, denominator);
      }
      other.push(Mul(scale, logarithm(argument)));
    }
    return Add(...other);
  }
  return walk(expression);
}

function logCombineForce(value) {
  if (value == null) return false;
  return value.op === 'bool' ? value.value : !isZero(value);
}

function comparePositiveRadicals(name,a,b) {
  const power=e=>positiveRationalRadical(e)?e.args:e.op==='num'&&e.p>0n?[e,one()]:null;
  const left=power(a),right=power(b);
  if(!left||!right)return null;
  const [baseA,expA]=left,[baseB,expB]=right;
  if(name==='Max'&&a.op!==b.op){
    // The frozen greater-than comparison retains the first argument when
    // a rational and a radical coincide at its numerical precision.
    const approxA=number(baseA)**number(expA),approxB=number(baseB)**number(expB);
    if(Number.isFinite(approxA)&&approxA===approxB)return 0;
  }
  const common=expA.q*expB.q/gcd(expA.q,expB.q);
  const degreeA=expA.p*(common/expA.q),degreeB=expB.p*(common/expB.q);
  if(!foldableExponent(degreeA)||!foldableExponent(degreeB))return null;
  const raisedA=integerPower(baseA.p,baseA.q,degreeA);
  const raisedB=integerPower(baseB.p,baseB.q,degreeB);
  return bigSign(raisedA.p*raisedB.q-raisedB.p*raisedA.q);
}

function extremumOrder(name,a,b) {
  if(isNumber(a)&&isNumber(b))return numericLess(a,b)?-1:numericLess(b,a)?1:0;
  const exact=comparePositiveRadicals(name,a,b);
  if(exact!==null)return exact;
  const difference=Add(a,negate(b));
  const sign=provenSign(difference);
  if(sign!==null)return sign;
  if(nonnegative(difference))return 1;
  return nonnegative(negate(difference))?-1:null;
}

function nonzeroImaginaryPart(e) {
  if(!mayBeComplex(e))return null;
  const imaginary=projection('im',e);
  const sign=provenSign(imaginary);
  return sign===1||sign===-1?imaginary:null;
}

function stepFunction(arg) {
  if(arg.op==='constant'&&arg.name==='nan')return arg;
  const imaginary=nonzeroImaginaryPart(arg);
  if(imaginary)throw new SymbolicEvaluationError(
    `Function defined only for Real Values. Complex part: ${str(imaginary)}  found in ${str(arg)} .`);
  const sign=provenSign(arg);
  return sign===null?{op:'Heaviside',args:[arg]}:Rational(sign+1,2);
}

function deltaFunction(args) {
  const [arg,order=zero()]=args;
  if(!isExactInteger(order)||order.p<0n){
    const printed=order.op==='float'?formatFloat(order.value,true):str(order);
    throw new SymbolicEvaluationError(
      `Error: the second argument of DiracDelta must be             a non-negative integer, ${printed} given instead.`);
  }
  if(arg.op==='constant'&&arg.name==='nan')return arg;
  const sign=provenSign(arg);
  return sign===1||sign===-1?zero():{op:'DiracDelta',args};
}

function symbolicExtremum(name,args) {
  if(!args.length)throw new SymbolicEvaluationError('The Max/Min functions must have arguments.');
  const largest=name==='Max',wanted=largest?1:-1;
  const infinity=constant('oo'),negativeInfinity=negate(infinity);
  const absorbing=largest?infinity:negativeInfinity,identity=largest?negativeInfinity:infinity;
  const absorbingKey=key(absorbing),identityKey=key(identity);
  const values=new Map();
  for(const arg of args){
    if(arg.op==='constant'&&arg.name==='zoo'||imaginaryFactor(arg)||nonzeroImaginaryPart(arg))
      throw new SymbolicEvaluationError(`The argument '${str(arg)}' is not comparable.`);
    const argKey=key(arg);
    if(argKey===absorbingKey)return absorbing;
    if(argKey===identityKey)continue;
    for(const value of arg.op===name?arg.args:[arg])values.set(key(value),value);
  }
  let extrema=[];
  for(const value of values.values()){
    let dominated=false;
    extrema=extrema.filter(current=>{
      const order=extremumOrder(name,value,current);
      if(order===wanted)return false;
      if(order!==null)dominated=true;
      return true;
    });
    if(!dominated)extrema.push(value);
  }
  if(extrema.length===0)return identity;
  if(extrema.length===1)return extrema[0];
  return {op:name,args:extrema.sort(compare)};
}

function lambertW(args) {
  if(args.length!==1)throw new SymbolicEvaluationError(`LambertW takes exactly 1 argument (${args.length} given)`,'TypeError');
  const [a]=args;
  if(isZero(a)||a.op==='constant'&&a.name==='oo')return a;
  if(a.op==='constant'&&a.name==='E')return one();
  const argument=key(a);
  const minusOne=Integer(-1);
  if(argument===key(negate(Pow(constant('E'),minusOne)))||argument===key(negate(call('exp',minusOne))))return minusOne;
  const logTwo=logarithm(Integer(2));
  if(argument===key(Mul(Rational(-1,2),logTwo)))return negate(logTwo);

  // The legacy constructor automatically evaluates floats. Exact arguments
  // outside its reductions stay symbolic and reach the NumPy diagnostic.
  const re=a.op==='Add'?projection('re',a):a;
  const im=a.op==='Add'?projection('im',a):zero();
  if((re.op==='float'||im.op==='float')&&isNumber(re)&&isNumber(im)){
    const value=complex.principalLambertW(number(re),number(im));
    if(value!==null)return complex.isComplex(value)?
      Add(Float(value.real),Mul(Float(value.imag),constant('I'))):Float(value);
  }
  return {op:'LambertW',args};
}

export function call(name,...args) {
  const a=args[0];
  if(name==='LambertW')return lambertW(args);
  if(name==='Min'||name==='Max')return symbolicExtremum(name,args);
  if(name==='Heaviside')return stepFunction(a);
  if(name==='DiracDelta')return deltaFunction(args);
  if(name==='Poly')return polynomialObject(args);
  if(name==='Matrix')return constructMatrix(args);
  if(name==='eye')return identityMatrix(a);
  if(name==='diag')return diagonalMatrix(args);
  if(matrixMethods.has(name))return matrixOperation(name,a);
  if(name==='diff'&&a)return derivativeCall(...args);
  if(name==='integrate'&&a)return integrateCall(...args);
  if(discreteOperators.has(name))return discreteExpression(name,a,args.slice(1));
  if(name==='summation'||name==='product'){
    const op=name==='summation'?'Sum':'Product';
    const result=evaluateDiscrete(discreteExpression(op,a,args.slice(1)));
    if(op==='Sum')return result;
    // product() uses the shallow path. Product(...).doit() proceeds
    // directly to the result's doit once all limits have evaluated.
    if(result.op!=='Product')return archivedPowsimp(result);
    const [term,...limits]=result.args;
    return discreteExpression(op,archivedPowsimp(term),limits);
  }
  if(expansionNames.has(name)&&a)return expandSymbolic(name,a);
  if(name==='logcombine'&&a)return combineLogarithms(a,logCombineForce(args[1]));
  if(name==='trigsimp'&&a)return simplifyTrig(a);
  if(name==='simplify'&&a)return simplifySymbolic(a);
  if(Object.hasOwn(orthogonalRecurrences,name)||name==='assoc_legendre'){
    const reduced=orthogonalPolynomial(name,args);
    if(reduced!==null)return reduced;
  }
  if(chebyshevRootNames.has(name)){
    const reduced=chebyshevRoot(name,...args);
    if(reduced!==null)return reduced;
  }
  if((name==='cancel'||name==='factor'||name==='ratsimp')&&a)return rationalReduce(a,name);
  if(name==='apart')return partialFractionExpression(args);
  if(polynomialDivisionNames.has(name))return polynomialDivision(name,args);
  if(polynomialCommonNames.has(name))return polynomialCommon(name,args);
  if(polynomialEliminationNames.has(name))return polynomialElimination(name,args);
  if(polynomialCompositionNames.has(name))return polynomialComposition(name,args);
  if(extendedGcdNames.has(name))return extendedGcd(name,args);
  if(squareFreeNames.has(name))return squareFree(name,args);
  if(name==='together'&&a)return rationalTogether(a,args[1]?.value);
  if(name==='frac'||name==='sinc')throw new MissingOrderError();
  if(name==='Piecewise')return piecewise(args);
  if(logical.has(name))return logic(name,args);
  if(relationNames.has(name))return relation(relationNames.get(name),...args);
  if(args.some(e=>e.op==='constant'&&e.name==='nan'))return constant('nan');
  if(Object.hasOwn(errorFunctionArities,name))return errorFunctionValue(name,a,args[1])??{op:name,args};
  if(name==='abs')name='Abs';
  if(name==='log'||name==='ln')return logarithm(...args);
  if(name==='sqrt')return Pow(a,Rational(1,2));
  if(name==='cbrt')return Pow(a,Rational(1,3));
  if(name==='root')return Pow(a,divide(one(),args[1]));
  if(name==='real_root')return realRoot(a,args[1]);
  const imaginaryRewrite=imaginaryRewrites[name];
  if(typeof imaginaryRewrite==='string'){
    const rest=imaginaryFactor(a);
    if(rest){
      const reduced=call(imaginaryRewrite,rest);
      if(name==='cosh')return reduced;
      return Mul(name==='coth'||name==='acoth'?Integer(-1):one(),constant('I'),reduced);
    }
    if(isZero(a)){
      if(name==='acoth')return Mul(constant('I'),radians(1,2));
      if(name!=='coth')return name==='cosh'?one():zero();
    }
  }
  if(name==='acosh'&&isOne(a))return zero();
  if(name==='re'||name==='im')return projection(name,a);
  if(name==='conjugate'&&!mayBeComplex(a))return a;
  if(name==='gamma'){
    const reduced=exactGamma(a);
    if(reduced!==null)return reduced;
  }
  if(name==='harmonic')return harmonic(args);
  if(name==='digamma'||name==='trigamma')return polygamma(Integer(name==='digamma'?0:1),a);
  if(name==='polygamma')return polygamma(...args);
  if(name==='loggamma')return {op:name,args};
  if(name==='bernoulli'&&isNumber(a)){
    if(!isExactInteger(a)||a.p<0n)
      throw new SymbolicEvaluationError('Bernoulli numbers are defined only for nonnegative integer indices.','ValueError');
    if(a.p<=maxBernoulliIndex)return args[1]?
      bernoulliPolynomial(Number(a.p),args[1]):bernoulliNumber(Number(a.p));
  }
  if(name==='zeta'){
    const reduced=exactZeta(a,args[1]);
    if(reduced!==null)return reduced;
    if(args[1]&&isOne(args[1]))args=[a];
  }
  if(name==='dirichlet_eta'){
    if(isOne(a))return call('log',Integer(2n));
    if(a.op==='constant'&&a.name==='oo')return one();
    const reduced=exactZeta(a);
    if(reduced!==null)return Mul(Add(one(),negate(Pow(Integer(2n),Add(one(),negate(a))))),reduced);
  }
  if(name==='beta'){
    const b=args[1];
    return divide(Mul(call('gamma',a),call('gamma',b)),call('gamma',Add(a,b)));
  }
  if(name==='rf')name='RisingFactorial';
  if(name==='ff')name='FallingFactorial';
  if(name==='RisingFactorial'||name==='FallingFactorial'){
    const reduced=factorialProduct(name,a,args[1]);
    if(reduced!==null)return reduced;
  }
  if(name==='pow'||name==='Pow')return Pow(...args);
  if(name==='Add')return Add(...args);
  if(name==='Mul')return Mul(...args);
  if(name==='Integer')return Integer(a.op==='num'?a.p/a.q:Math.trunc(number(a)));
  if(name==='Float')return Float(number(a));
  if(name==='Rational')return divide(...args);
  if(a?.op==='constant'&&a.name==='zoo')return constant(name==='Abs'?'oo':'nan');
  if(name==='sign')return symbolicSign(a);
  if(name==='arg')return symbolicArgument(a);
  if(inverseCircularNames.has(name)){
    const reduced=inverseCircular(name,a);
    if(reduced!==null)return reduced;
  }
  if(name==='atan2'){
    const reduced=quadrantAngle(a,args[1]);
    if(reduced!==null)return reduced;
  }
  if(name==='sin'||name==='cos'||name==='tan'||name==='cot'){
    const reduced=circular(name,a);
    if(reduced!==null)return reduced;
  }
  if(name==='sec'||name==='csc'){
    const reduced=reciprocalCircular(name,a);
    if(reduced!==null)return reduced;
  }
  if(hyperbolicNames.has(name)){
    if(explicitlyNegative(a)){
      const reduced=call(name,negate(a));
      return name==='cosh'?reduced:negate(reduced);
    }
    const reduced=hyperbolicComposition(name,a);
    if(reduced!==null)return reduced;
  }
  if((name==='asinh'||name==='atanh'||name==='acoth')&&negativeTerm(a)&&!isNumber(a))
    return negate(call(name,negate(a)));
  if(name==='Abs') {
    if(logical.has(a.op))throw new TypeError("bad operand type for abs(): '"+a.op+"'");
    if(isNumber(a))return a.op==='float'?Float(Math.abs(a.value)):Rational(a.p<0n?-a.p:a.p,a.q);
    if(a.op==='Abs')return a;
    if(a.op==='constant'&&a.name==='I')return one();
    if(a.op==='Mul'){
      const outside=[],unknown=[];
      let unwrapped=false;
      for(const factor of a.args){
        const inner=factor.op==='Abs'?factor.args[0]:factor;
        if(inner!==factor)unwrapped=true;
        const sign=absoluteFactorSign(inner);
        if(sign===null)unknown.push(inner);
        else outside.push(sign<0?negate(inner):inner);
      }
      if(outside.length||unwrapped)return Mul(...outside,unknown.length?{op:'Abs',args:[Mul(...unknown)]}:one());
    }
    if(nonnegative(a))return a;
    const sign=absoluteFactorSign(a);
    if(sign!==null)return sign<0?negate(a):a;
    // SymPy 0.7.5 leaves an uncertain complex exponential under Abs.
    // Expanding it into exp(re(z)) also changes NumPy's output rank.
  }
  if(name==='sin'||name==='tan'||name==='cot') {
    if(name==='cot'&&isZero(a))return constant('zoo');
    if(name==='cot'&&a.op==='float')return Float(1/Math.tan(a.value));
    if(name==='cot'&&explicitlyNegative(a))return negate(call(name,negate(a)));
    if(isZero(a))return zero();
    if(a.op==='Mul'&&isNumber(a.args[0])&&number(a.args[0])<0)return negate(call(name,negate(a)));
  }
  if(name==='cos') {
    if(isZero(a))return one();
    if(a.op==='Mul'&&isNumber(a.args[0])&&number(a.args[0])<0)return call(name,negate(a));
  }
  if(name==='exp'&&isZero(a))return one();
  if(name==='exp'&&a.op==='num'&&isOne(a))return constant('E');
  if(name==='floor'||name==='ceiling')return roundSymbolic(name,a);
  if(['factorial','factorial2','binomial'].includes(name)){
    const reduced=combinatorial(name,args);
    if(reduced!==null)return reduced;
  }
  if(name==='Mod'&&args.every(isNumber)){
    const b=args[1];
    const quot=a.op==='num'&&b.op==='num'&&b.p!==0n
      ?floorRatio(Rational(a.p*b.q,a.q*b.p))
      :Math.floor(number(a)/number(b));
    return Add(a,negate(Mul(b,Integer(quot))));
  }
  if(args.every(e=>e.op==='float')&&numericFunctions[name]){
    if(['sin','cos','tan'].includes(name))return Float(symbolicTrig(name,a.value));
    return Float(numericFunctions[name](...args.map(number)));
  }
  return {op:name,args};
}
const numericFunctions={sin:Math.sin,cos:Math.cos,tan:Math.tan,exp:Math.exp,log:Math.log,Abs:Math.abs,floor:Math.floor,ceiling:Math.ceil,sqrt:Math.sqrt,asin:Math.asin,acos:Math.acos,atan:Math.atan,atan2:Math.atan2,sinh:Math.sinh,cosh:Math.cosh,tanh:Math.tanh,asinh:Math.asinh,acosh:Math.acosh,atanh:Math.atanh,sign:Math.sign,arg:x=>Math.atan2(0,x),Min:Math.min,Max:Math.max,Mod:(a,b)=>a-Math.floor(a/b)*b};
export function free_symbols(e,result=new Set()) {
  if(e?.op==='Integral'||discreteOperators.has(e?.op)){
    const [expression,...limits]=e.args, symbols=free_symbols(expression);
    for(const limit of limits){
      if(limit.op==='Tuple'&&limit.args.length===3){
        const [variable,lower,upper]=limit.args;
        symbols.delete(variable.name);
        free_symbols(lower,symbols);
        free_symbols(upper,symbols);
      }else free_symbols(limit,symbols);
    }
    for(const name of symbols)result.add(name);
    return result;
  }
  // The archived unevaluated Limit stores its direction as a Symbol.
  if(e?.op==='symbol'||e?.op==='Limit')result.add(e.name);
  if(e?.op==='Wild')result.add(e.name+'_');
  for(const a of e?.args??[])free_symbols(a,result);
  return result;
}

const realPreserving=new Set(['sin','cos','tan','atan','atan2','acot','sinh','cosh','tanh','asinh','exp','floor','ceiling',...realErrorFunctions]);
const boundedInverse=e=>e.op==='asin'||e.op==='acos';
function knownReal(e) {
  if(isNumber(e))return true;
  if(e.op==='symbol')return e.name==='x'||e.name==='y';
  if(e.op==='constant')return ['pi','E','oo','EulerGamma'].includes(e.name);
  if(isCondition(e)||['Abs','re','im'].includes(e.op))return true;
  if(e.op==='Pow')return e.args[1].op==='num'&&e.args[1].q===1n&&knownReal(e.args[0]);
  return (e.op==='Add'||e.op==='Mul'||realPreserving.has(e.op))&&e.args.every(knownReal);
}

export function hasInfiniteSumSign(e) {
  const terms=e.op==='Add'?e.args:[e];
  const unbounded=terms.filter(isInfiniteArgument);
  return unbounded.length===1&&terms.every(term=>term===unbounded[0]||
    knownReal(term)&&![...atoms(term).values()].some(isPositiveInfinity));
}

// SymPy 0.7.5 asks if real asin/acos arguments are in [-1, 1] during
// symbolic operations, before NumPy sees the samples. An undecidable lower
// bound throws on its truth test, after the assumptions cache stores an
// unknown result. The same expression can then succeed on a later click.
export class SymbolicTruthError extends TypeError {
  constructor(){super('symbolic boolean expression has no truth value.');}
}
export class ArrayTruthError extends Error {
  constructor(){super('The truth value of an array with more than one element is ambiguous. Use a.any() or a.all()');this.name='ValueError';}
}
export class PythonBooleanError extends Error {
  constructor(){super("'bool' object has no attribute 'free_symbols'");this.name='AttributeError';}
}
export class MissingOrderError extends Error {
  constructor(){super('No module named order');this.name='ImportError';}
}
export class MissingNumpyFunctionError extends Error {
  constructor(name){super(`global name '${name}' is not defined`);this.name='NameError';}
}
export class SymbolicEvaluationError extends Error {
  constructor(message,name='ValueError'){super(message);this.name=name;}
}
export class SymbolicDerivativeError extends SymbolicEvaluationError {}
export class PlotAssumptions {
  #unknown=new Set();

  inspect(e) {
    for(const a of e.args??[])this.inspect(a);
    if(!boundedInverse(e))return;
    const arg=e.args[0];
    if(!knownReal(arg)||!free_symbols(arg).size)return;
    const id=key(e);
    // A provably nonnegative argument reaches the upper-bound comparison.
    // A relational result there survives the realness query, but the
    // subsequent real/imaginary projection still cannot use it as a bool.
    if(nonnegative(arg))throw new SymbolicTruthError();
    if(this.#unknown.has(id))return;
    this.#unknown.add(id);
    throw new SymbolicTruthError();
  }
}
export function atoms(e,result=new Map()) {
  if(!e.args?.length)result.set(key(e),e);
  else for(const a of e.args)atoms(a,result);
  return result;
}
export function rebuild(e,args) {
  if(e.op==='Add')return Add(...args);if(e.op==='Mul')return Mul(...args);if(e.op==='Pow')return Pow(...args);
  if(isMatrix(e))return matrix(e.rows,e.cols,args);
  if(e.op==='Limit')return limitExpression(...args,e.name);
  if(operators.has(e.op))return relation(e.op,...args);
  return call(e.op,...args);
}
export function replaceAtoms(e,f) {
  const ordered=mutationArguments();
  const walk=node=>{
    if(node.args?.length)return rebuild(node,ordered(node).map(walk));
    const result=f(node);
    // Float compares equal to a rational rounded at the Float's precision.
    // Basic.replace retains the original atom when the proposed change is equal.
    if(isNumber(node)&&result.op==='float'&&Number.isFinite(result.value)&&number(node)===result.value)return node;
    return result;
  };
  return walk(e);
}
export function subs(e,name,value) {
  if((e.op==='symbol'||e.op==='constant')&&e.name===name)return value;
  return e.args?rebuild(e,e.args.map(a=>subs(a,name,value))):e;
}

function expressionCoefficient(expression,args,options) {
  const parameters=['x','n','right'];
  for(const name of Object.keys(options)){
    const position=parameters.indexOf(name);
    if(position<0||position<args.length)throw new TypeError('Invalid coeff arguments');
  }
  const [term=options.x,degree=options.n??one()]=args;
  if(!term||args.length>3)throw new TypeError('coeff requires a factor and optional degree and right flag');
  if(!isExactInteger(degree))throw new SymbolicEvaluationError(`${str(degree)} is not an integer`);
  return coefficientOf(expression,term,degree.p);
}

function coefficientOf(expression,term,degree) {
  if(isZero(term))return zero();
  const id=key(term);
  if(key(expression)===id)return degree===1n?one():zero();
  const terms=expression.op==='Add'?expression.args:[expression];
  if(exactOne(term))return Add(...terms.filter(addend=>{
    const leading=addend.op==='Mul'?addend.args[0]:addend;
    return !isNumber(leading)||exactOne(leading);
  }));
  if(degree===0n){
    const hasTerm=node=>key(node)===id||(node.args??[]).some(hasTerm);
    if(term.op==='Add'&&expression.op==='Add'){
      const coefficient=coefficientOf(expression,term,1n);
      return isZero(coefficient)?zero():Add(expression,negate(Mul(coefficient,term)));
    }
    return Add(...terms.filter(addend=>!hasTerm(addend)));
  }
  // Match whole factors, so x**2 is not considered a term containing x.
  // In the commutative product a negative numeric coefficient also
  // contributes an explicit factor of -1.
  const factors=node=>{
    const parts=node.op==='Mul'?node.args:[node];
    const [head,...tail]=parts;
    return isNumber(head)&&number(head)<0&&number(head)!==-1
      ?[Integer(-1),negate(head),...tail]:parts;
  };
  const match=new Set(factors(Pow(term,Integer(degree))).map(key));
  const coefficients=[];
  for(const addend of terms){
    const parts=factors(addend),available=new Set(parts.map(key));
    if([...match].every(factor=>available.has(factor)))
      coefficients.push(Mul(...parts.filter(part=>!match.has(key(part)))));
  }
  return Add(...coefficients);
}

function archivedSeries(expression,args,options) {
  const parameters=['x','x0','n','dir'];
  if(!expression||args.length>parameters.length||
    Object.keys(options).some(name=>!parameters.includes(name)||parameters.indexOf(name)<args.length))
    throw new TypeError('Invalid series arguments');
  const choice=args[0]??options.x;
  const variable=choice?.op==='symbol'&&choice.name==='None'?undefined:choice;
  const direction=args[3]??options.dir;
  if(direction&&(direction.op!=='String'||!['+','-'].includes(direction.value)))
    throw new SymbolicEvaluationError("Dir must be '+' or '-'");
  const variables=free_symbols(expression);
  if(!variable&&variables.size>1)
    throw new SymbolicEvaluationError('x must be given for multivariate functions.');
  if(!variables.size||variable?.op==='symbol'&&!variables.has(variable.name))return expression;
  // The archived runtime cannot initialize the order assumption during
  // expansion, so the error precedes both axis validation and sampling.
  throw new MissingOrderError();
}

function productParts(expression) {
  const terms=expression.op==='Mul'?expression.args:[expression];
  const coefficient=terms[0].op==='num'?terms[0]:one();
  const factors=new Map();
  for(const term of terms.slice(terms[0].op==='num'?1:0)){
    const power=term.op==='Pow'&&isExactInteger(term.args[1])&&term.args[1].p>0n;
    const [base,exp]=power?[term.args[0],term.args[1].p]:[term,1n];
    factors.set(key(base),{base,exp});
  }
  return {coefficient,factors};
}

function substituteOne(expression,old,value) {
  const target=key(old);
  const sumParts=terms=>{
    const constant=terms.find(isNumber)??zero();
    return {constant,terms:terms.filter(term=>!isNumber(term))};
  };
  const additive=old.op==='Add'?sumParts(old.args):null;
  const product=old.op==='Mul'?productParts(old):null;
  function walk(node){
    if(key(node)===target)return value;
    if(additive&&node.op==='Add'){
      const current=sumParts(node.args);
      for(const polarity of [one(),Integer(-1)]){
        const subset=new Set(additive.terms.map(term=>key(Mul(polarity,term))));
        const kept=current.terms.filter(term=>!subset.has(key(term)));
        if(current.terms.length-kept.length===subset.size){
          const offset=Add(current.constant,negate(Mul(polarity,additive.constant)));
          return Add(Mul(polarity,value),offset,...kept.map(walk));
        }
      }
    }
    if(product&&(node.op==='Mul'||node.op==='Pow')){
      const source=productParts(node);
      let multiplicity=null;
      for(const [id,{exp}] of product.factors){
        const count=(source.factors.get(id)?.exp??0n)/exp;
        if(multiplicity===null||count<multiplicity)multiplicity=count;
      }
      const c=product.coefficient;
      if(multiplicity>0n&&(c.p>0n||source.coefficient.p<0n)){
        let {p,q}=source.coefficient,count=multiplicity;
        if(c.p!==1n||c.q!==1n){
          count=0n;
          while(count<multiplicity&&(c.p>0n||p<0n)&&p%c.p===0n&&q%c.q===0n){
            p/=c.p;q/=c.q;count++;
          }
        }
        if(count>0n){
          const rest=[];
          for(const [id,{base,exp}] of source.factors){
            const remaining=exp-(product.factors.get(id)?.exp??0n)*count;
            if(remaining>0n)rest.push(walk(Pow(base,Integer(remaining))));
          }
          return Mul(Rational(p,q),Pow(value,Integer(count)),...rest);
        }
      }
    }
    if(old.op==='Pow'&&node.op==='Pow'&&key(old.args[0])===key(node.args[0])){
      const ratio=divide(node.args[1],old.args[1]);
      if(isExactInteger(ratio))return Pow(value,ratio);
    }
    if(!node.args?.length)return node;
    const args=node.args.map(walk);
    return args.every((arg,i)=>arg===node.args[i])?node:rebuild(node,args);
  }
  return walk(expression);
}

function replaceSymbols(expression,pairs,simultaneous) {
  if(!simultaneous){
    for(const [old,value] of pairs)expression=substituteOne(expression,old,value);
    return expression;
  }
  // Placeholders prevent a later pair from rewriting an earlier replacement.
  const deferred=new Map();
  for(const [old,value] of pairs){
    const marker=symbol('\0substitution'+deferred.size);
    deferred.set(marker.name,value);
    expression=substituteOne(expression,old,marker);
  }
  function finish(node){
    if(node.op==='symbol'&&deferred.has(node.name))return deferred.get(node.name);
    if(!node.args?.length)return node;
    const args=node.args.map(finish);
    return args.every((arg,i)=>arg===node.args[i])?node:rebuild(node,args);
  }
  return finish(expression);
}

function replaceExactNodes(expression,pairs) {
  const rules=new Map(pairs.map(([old,value])=>[key(old),value]));
  if(!rules.size)return expression;
  function walk(node){
    const replacement=rules.get(key(node));
    if(replacement)return replacement;
    if(!node.args?.length)return node;
    // Poly.args exposes only its expression in the archived runtime.
    // Rebuilding a changed Poly lets the constructor infer its generators.
    const children=node.op==='Poly'?node.args.slice(0,1):node.args;
    const args=children.map(walk);
    if(args.every((arg,i)=>arg===children[i]||key(arg)===key(children[i])))return node;
    return node.op==='Poly'?polynomialObject(args):rebuild(node,args);
  }
  return walk(expression);
}

// Restrict type references to symbolic constructors. All calls go through
// the same evaluator as ordinary function syntax.
const replacementArities={
  Add:null,Mul:null,Min:null,Max:null,Pow:2,Mod:2,log:1,exp:1,Abs:1,sign:1,
  sin:1,cos:1,tan:1,cot:1,sec:1,csc:1,asin:1,acos:1,atan:1,acot:1,atan2:2,
  sinh:1,cosh:1,tanh:1,coth:1,asinh:1,acosh:1,atanh:1,acoth:1,
  floor:1,ceiling:1,re:1,im:1,arg:1,conjugate:1,erf:1,erfc:1,erfi:1,
};
function callReplacement(type,args) {
  const arity=replacementArities[type];
  if(arity!==null&&args.length!==arity){
    const message=type==='Pow'&&args.length<2
      ? `__new__() takes at least 3 arguments (${args.length+1} given)`
      : `${type} takes exactly ${arity} argument${arity===1?'':'s'} (${args.length} given)`;
    throw new SymbolicEvaluationError(message,'TypeError');
  }
  return call(type,...args);
}
function sameReplacementExpression(a,b) {
  if(a===b||key(a)===key(b))return true;
  if((a.op==='float'||b.op==='float')&&isNumber(a)&&isNumber(b))return number(a)===number(b);
  return a.op===b.op&&a.name===b.name&&a.args?.length>0&&a.args.length===b.args?.length&&
    a.args.every((child,i)=>sameReplacementExpression(child,b.args[i]));
}
const containsWildcard=e=>e.op==='Wild'||(e.args??[]).some(containsWildcard);
function wildcard(args,options) {
  const [name,excluded,properties]=args;
  const exclude=options.exclude??excluded,conditions=options.properties??properties;
  if(name?.op!=='String'||args.length>3||Object.keys(options).some(name=>name!=='exclude'&&name!=='properties')||
    (excluded&&options.exclude)||(properties&&options.properties))
    throw new TypeError('Wild requires a name and optional exclude and properties lists');
  if(exclude&&!['List','Tuple'].includes(exclude.op))
    throw new TypeError('Wild exclude must be a list or tuple of expressions');
  if(conditions&&(!['List','Tuple'].includes(conditions.op)||conditions.args.length))
    throw new TypeError('Wild properties callbacks are unsupported');
  return {op:'Wild',name:name.value,exclude:exclude?.args??[]};
}
function matchWildcardPattern(expression,pattern) {
  const equal=sameReplacementExpression;
  const has=(node,part)=>equal(node,part)||(node.args??[]).some(a=>has(a,part));
  const cost=e=>{
    if(isNumber(e))return Number(number(e)<0)+Number(e.op==='num'&&e.q!==1n);
    if(!e.args?.length)return 0;
    if(e.op==='Add')return e.args.length-1+e.args.reduce((sum,term,i)=>
      sum+cost(term)-Number(i>0&&explicitlyNegative(term)),0);
    if(e.op==='Pow'){
      const [base,exponent]=e.args;
      return cost(base)+cost(exponent)+(exponent.op==='num'&&exponent.p===-exponent.q?0:1);
    }
    if(e.op==='Mul'){
      const factors=e.args.filter(term=>!(term.op==='num'&&term.p===-term.q));
      const negative=factors.length<e.args.length;
      return factors.length-1+Number(negative)+factors.reduce((sum,term)=>sum+cost(term),0);
    }
    return 1+e.args.reduce((sum,term)=>sum+cost(term),0);
  };
  let attempts=0;
  function bind(node,query,bindings){
    const id=key(query),previous=bindings.get(id);
    if(previous)return equal(node,previous[1])?bindings:null;
    if(query.exclude.some(part=>has(node,part)))return null;
    return new Map(bindings).set(id,[query,node]);
  }
  function matchGroup(node,query,bindings){
    const additive=query.op==='Add', identity=additive?zero():one(),combine=additive?Add:Mul;
    const unsolved=[],fixed=[];
    for(const term of query.args){
      if(containsWildcard(term))unsolved.push(term);
      else fixed.push(term);
    }
    if(fixed.length){
      const exact=combine(...fixed), names=free_symbols(node);
      if(names.size&&[...free_symbols(exact)].some(name=>!names.has(name)))return null;
      const residual=additive?Add(node,negate(exact)):divide(node,exact);
      // The archived commutative matcher discards a more complex residual.
      // Its simple numeric coefficient path skips this check.
      if(!(fixed.length===1&&isNumber(fixed[0])&&unsolved.length===1)&&
        ['Add','Mul'].includes(node.op)&&cost(residual)>cost(node))return null;
      node=residual;
    }
    unsolved.sort((a,b)=>Number(a.op==='Wild')-Number(b.op==='Wild')||compare(b,a));
    function distribute(rest,i,bound,split){
      const term=unsolved[i];
      if(i+1===unsolved.length)return match(rest,term,bound);
      const parts=split??(equal(rest,identity)?[]:rest.op!==query.op?[rest]:
        additive?printedAddTerms(rest.args):[...rest.args].sort(compare));
      const candidates=[...parts].reverse();
      const rank=part=>term.op==='Pow'&&part.op==='Pow'&&equal(term.args[1],part.args[1])?0:isNumber(part)?2:1;
      candidates.sort((a,b)=>rank(a)-rank(b));
      for(const candidate of [...candidates,identity]){
        const found=match(candidate,term,bound);
        if(!found)continue;
        const j=parts.indexOf(candidate);
        const remaining=j<0?rest:combine(...parts.filter((_,k)=>k!==j));
        const result=distribute(remaining,i+1,found);
        if(result)return result;
      }
      return null;
    }
    const direct=distribute(node,0,bindings);
    if(direct||unsolved.length===1)return direct;
    // The archived matcher retries with one factor or summand exposed
    // without immediately collecting the equivalent pieces again.
    if(additive&&node.op==='Mul'&&isNumber(node.args[0])&&Math.abs(number(node.args[0]))>1){
      const [coefficient,...args]=node.args, sign=Integer(number(coefficient)<0?-1:1);
      const base=Mul(...args);
      return distribute(node,0,bindings,[Mul(sign,base),Mul(Add(coefficient,negate(sign)),base)]);
    }
    if(!additive&&node.op==='Pow'&&isExactInteger(node.args[1])){
      const [base,exponent]=node.args, sign=Integer(exponent.p<0n?-1:1);
      return distribute(node,0,bindings,[Pow(base,sign),Pow(base,Add(exponent,negate(sign)))]);
    }
    return null;
  }
  function match(node,query,bindings){
    if(++attempts>2048)return null;
    if(query.op==='Wild')return bind(node,query,bindings);
    if(!containsWildcard(query))return equal(node,query)?bindings:null;
    if(query.op==='Add'||query.op==='Mul')return matchGroup(node,query,bindings);
    if(query.op==='Pow'){
      const [base,exponent]=query.args;
      if(isOne(node)&&containsWildcard(exponent))return match(zero(),exponent,bindings);
      const [left,right]=node.op==='Pow'?node.args:[node,one()];
      const withBase=match(left,base,bindings);
      const withPower=withBase&&match(right,exponent,withBase);
      if(withPower)return withPower;
      if(base.op==='Wild'&&isNumber(exponent)&&!isZero(exponent)&&!isZero(node)){
        const factor=isNumber(right)?divide(right,exponent):divide(one(),exponent);
        const radicand=isNumber(right)?left:node;
        const parts=radicand.op==='Mul'?radicand.args:[radicand];
        const evenRealPowers=parts.filter(term=>term.op==='Pow'&&isExactInteger(term.args[1])&&
          term.args[1].p%2n===0n&&knownReal(term.args[0]));
        const rest=Mul(...parts.filter(part=>!evenRealPowers.includes(part)));
        const root=Mul(...evenRealPowers.map(term=>Pow(term,factor)),Pow(rest,factor));
        return match(root,base,bindings);
      }
      return null;
    }
    if(node.op!==query.op||node.args?.length!==query.args?.length)return null;
    for(let i=0;i<query.args.length;i++){
      bindings=match(node.args[i],query.args[i],bindings);
      if(!bindings)return null;
    }
    return bindings;
  }
  return match(expression,pattern,new Map());
}
function replaceMatchingNodes(expression,query,value,{returnMap,simultaneous,exact}) {
  if(isMatrix(expression))return matrix(expression.rows,expression.cols,
    expression.args.map(cell=>replaceMatchingNodes(cell,query,value,{returnMap,simultaneous,exact})));
  const byType=query.op==='ReplacementType',construct=value.op==='ReplacementType';
  const pattern=containsWildcard(query);
  if(byType&&!construct&&value.op!=='symbol')
    throw new SymbolicEvaluationError('given a type, replace() expects another type or a callable','TypeError');
  const masks=[],changes=new Map();
  function walk(node) {
    if(node.args?.length){
      const args=node.args.map(walk);
      if(args.some((arg,i)=>!sameReplacementExpression(arg,node.args[i])))node=rebuild(node,args);
    }
    let pairs=[];
    if(pattern){
      const bindings=matchWildcardPattern(node,query);
      if(!bindings)return node;
      pairs=[...bindings.values()];
      if(exact&&pairs.some(([,bound])=>isZero(bound)||bound.op==='bool'&&!bound.value))return node;
    }else if(!(byType?node.op===query.name:sameReplacementExpression(node,query)))return node;
    if(byType&&!construct)throw new SymbolicEvaluationError('No module named order','ImportError');
    const next=construct?callReplacement(value.name,byType?node.args:[]):replaceExactNodes(value,pairs);
    if(sameReplacementExpression(node,next))return node;
    if(returnMap)changes.set(key(node),[node,next]);
    if(!simultaneous)return next;
    // The original rebuilds parents with temporary Dummies before matching
    // them, then restores those Dummies in reverse visitation order.
    const marker=symbol('\0replace'+masks.length);
    masks.push([marker,next]);
    return marker;
  }
  let result=walk(expression);
  for(let i=masks.length-1;i>=0;i--)result=replaceExactNodes(result,[masks[i]]);
  if(!returnMap)return result;
  const entries=new Map();
  for(let [old,next] of changes.values()){
    for(let i=masks.length-1;i>=0;i--){
      old=replaceExactNodes(old,[masks[i]]);
      next=replaceExactNodes(next,[masks[i]]);
    }
    entries.set(key(old),{op:'Tuple',args:[old,next]});
  }
  return {op:'Tuple',args:[result,{op:'ReplacementMap',args:[...entries.values()]}]};
}

function unorderedRules(pairs) {
  const count=e=>1+(e.args??[]).reduce((n,term)=>n+count(term),0);
  const unique=new Map();
  for(const pair of pairs)unique.set(key(pair[0]),pair);
  return Array.from(unique.values()).sort(([a],[b])=>count(b)-count(a)||compare(a,b));
}

const missingPiecewise=()=>new TypeError("bad operand type for abs(): 'NoneType'");
function arrayCondition(condition,grid) {
  // The bundled lambdarepr emits Python's scalar if/else, not np.where.
  // Broadcasting only uses the axes actually present in this condition.
  const symbols=free_symbols(condition);
  const size=(symbols.has('x')?grid.width:1)*(symbols.has('y')?grid.height:1);
  if(size>1)throw new ArrayTruthError();
  return size===1;
}
export function resolvePiecewise(e,xx,yy) {
  const shape={width:xx.length,height:yy.length};
  function check(condition){
    return arrayCondition(condition,shape)&&compile(condition,shape)(xx[0],yy[0]);
  }
  function walk(node){
    if(node.op==='Not')return truth(!check(walk(node.args[0])));
    if(node.op==='And'||node.op==='Or'){
      const args=[...node.args].sort(conditionOrder);
      for(let i=0;i<args.length;i++){
        const arg=walk(args[i]);
        if(i===args.length-1||check(arg)===(node.op==='Or'))return arg;
      }
    }
    if(node.op==='Piecewise'){
      for(const {args:[value,cond]} of node.args){
        const condition=walk(cond);
        if(check(condition))return walk(value);
      }
      throw missingPiecewise();
    }
    if(!node.args)return node;
    const args=node.args.map(walk);
    return args.every((value,i)=>value===node.args[i])?node:{...node,args};
  }
  return walk(e);
}
const printedFunctionRank={
  exp:10,log:11,sin:20,cos:21,tan:22,cot:23,sinh:30,cosh:31,tanh:32,coth:33,
  conjugate:40,re:41,im:42,arg:43
};
const printedConstantClass={E:'Exp1',pi:'Pi',I:'ImaginaryUnit',oo:'Infinity',nan:'NaN',zoo:'ComplexInfinity'};
function comparePrintKeys(a,b){
  if(Array.isArray(a)){
    for(let i=0;i<Math.min(a.length,b.length);i++){
      const order=comparePrintKeys(a[i],b[i]);
      if(order)return order;
    }
    return a.length-b.length;
  }
  if(isNumber(a))return numericLess(a,b)?-1:numericLess(b,a)?1:0;
  return a<b?-1:a>b?1:0;
}
function printSortKey(e){
  if(isNumber(e))return [[1,0,'Number'],[0,[]],[],e];
  let coefficient=one(),exponent=one();
  if(e.op==='Mul'&&isNumber(e.args[0])){
    const [first,...rest]=e.args;
    coefficient=first;
    e=rest.length===1?rest[0]:{op:'Mul',args:rest};
  }
  if(e.op==='Pow')[e,exponent]=e.args;
  let classKey, args;
  if(isNumber(e)){
    classKey=[1,0,'Number'];
    args=[str(e)];
  }else if(e.op==='symbol'||e.op==='constant'){
    classKey=[2,0,e.op==='symbol'?'Symbol':printedConstantClass[e.name]??e.name];
    args=[e.name];
  }else if(e.op==='Add'){
    classKey=[3,1,'Add'];
    args=printedAddTerms(e.args).map(printSortKey);
  }else if(e.op==='Mul'){
    classKey=[3,0,'Mul'];
    args=e.args.map(printSortKey).sort(comparePrintKeys);
  }else{
    classKey=[4,printedFunctionRank[e.op]??10000,e.op];
    args=(e.args??[]).map(printSortKey);
  }
  return [classKey,[args.length,args],printSortKey(exponent),coefficient];
}
function monomialFactor(factor){
  const [base,exp]=factor.op==='exp'?[constant('E'),factor.args[0]]:
    factor.op==='Pow'?factor.args:[factor,one()];
  if(exp.op==='num')return [exp.q===1n?base:{op:'Pow',args:[base,Rational(1n,exp.q)]},exp.p];
  if(exp.op==='Mul'&&exp.args[0].op==='num'){
    const [n,...rest]=exp.args;
    const tail=Mul(Rational(1n,n.q),...rest);
    return [factor.op==='exp'?{op:'exp',args:[tail]}:{op:'Pow',args:[base,tail]},n.p];
  }
  return [factor,1n];
}
function printedAddTerms(terms){
  // SymPy's LambdaPrinter walks Add.as_ordered_terms. Its default lexicographic
  // monomial order can differ from the canonical tree's storage order.
  const generators=new Map();
  const decorated=terms.map(term=>{
    const powers=new Map();
    let coefficient=1;
    for(const factor of term.op==='Mul'?term.args:[term]){
      if(!free_symbols(factor).size){
        try {
          coefficient=complex.multiply(coefficient,compile(factor)());
          continue;
        } catch {
          // A symbolic coefficient without a numeric value is a generator.
        }
      }
      const [base,power]=monomialFactor(factor),name=key(base);
      if(!generators.has(name))generators.set(name,printSortKey(base));
      powers.set(name,power);
    }
    const real=complex.realPart(coefficient),imag=complex.imaginaryPart(coefficient);
    return {term,powers,coefficient:[imag!==0,imag,real]};
  });
  const bases=[...generators].sort((a,b)=>comparePrintKeys(a[1],b[1])).map(([name])=>name);
  return decorated.sort((a,b)=>{
    for(const base of bases){
      const x=a.powers.get(base)??0n,y=b.powers.get(base)??0n;
      if(x!==y)return x>y?-1:1;
    }
    return comparePrintKeys(a.coefficient,b.coefficient);
  }).map(({term})=>term);
}
export function evaluate(e,xv,yv) { return compile(e)(xv,yv); }
export function compile(e,grid=null) {
  if(isNumber(e)){
    // The archived lambdify parses the printed Float as a Python literal.
    // Its decimal rounding applies only when preparing the sampled expression.
    const n=grid&&e.op==='float'&&Number.isFinite(e.value)?Number(formatFloat(e.value)):number(e);
    return ()=>n;
  }
  if(e.op==='bool')return ()=>e.value;
  if(e.op==='symbol'||e.op==='Wild') {
    if(e.op==='Wild')throw new Error(`name '${e.name}_' is not defined`);
    if(e.name==='x')return x=>x;if(e.name==='y')return (_,y)=>y;
    throw new Error(`name '${e.name}' is not defined`);
  }
  if(e.op==='constant') {
    if(e.name==='zoo'||e.name==='EulerGamma')return ()=>{throw new MissingNumpyFunctionError(e.name);};
    const n={pi:Math.PI,E:Math.E,oo:Infinity,nan:NaN,I:complex.pair(0,1)}[e.name];
    if(n===undefined)throw new Error(`name '${e.name}' is not defined`);
    return ()=>n;
  }
  if(e.op==='Piecewise'||logical.has(e.op)){
    return (x,y)=>compile(resolvePiecewise(e,{0:x,length:grid?.width??1},{0:y,length:grid?.height??1}),grid)(x,y);
  }
  if(e.op==='harmonic'){
    const [count,order]=e.args;
    // In the original, numeric assumptions or printing evaluate a remaining
    // constant harmonic call through mpmath before the NumPy lambda runs.
    if(order&&!free_symbols(e).size)
      return ()=>{throw new SymbolicEvaluationError('f() takes exactly 1 argument (2 given)','TypeError');};
    if(isExactInteger(count)&&count.p<0n)
      return ()=>{throw new SymbolicEvaluationError('polygamma pole');};
    return ()=>{throw new MissingNumpyFunctionError(e.op);};
  }
  if(Object.hasOwn(orthogonalRecurrences,e.op)||e.op==='assoc_legendre'||chebyshevRootNames.has(e.op)||Object.hasOwn(errorFunctionArities,e.op)||
    ['cot','sec','csc','acot','coth','acoth','factorial','factorial2','binomial','gamma','polygamma','loggamma','LambertW','zeta','dirichlet_eta','bernoulli','RisingFactorial','FallingFactorial','Derivative','DiracDelta','Heaviside','Poly'].includes(e.op)){
    // Lambdify emits a call that fails when the NumPy lambda is evaluated.
    return ()=>{throw new MissingNumpyFunctionError(e.op);};
  }
  const args=e.op==='Add'?printedAddTerms(e.args):e.args;
  const fs=args.map(arg=>compile(arg,grid));
  if(grid&&e.op==='Mod')throw new MissingNumpyFunctionError('Mod');
  if(grid&&(e.op==='Min'||e.op==='Max')&&e.args.some(arg=>{
    const symbols=free_symbols(arg);
    return grid.width>1&&symbols.has('x')||grid.height>1&&symbols.has('y');
  }))throw new SymbolicEvaluationError('only length-1 arrays can be converted to Python scalars','TypeError');
  if(e.op==='Add')return (x,y)=>{
    let n=fs[0](x,y);
    for(let i=1;i<fs.length;i++)n=complex.add(n,fs[i](x,y));
    return n;
  };
  if(e.op==='Mul'){
    const factors=[];
    let denominator=1;
    // SymPy's NumPy lambda prints rational coefficients and reciprocal
    // sqrt(pi) as divisions. Rounding them first can move contour vertices.
    for(let i=0;i<args.length;i++){
      const factor=args[i];
      if(grid&&factor.op==='num'&&factor.q!==1n){
        denominator*=Number(factor.q);
        const numerator=Number(factor.p);
        factors.push(()=>numerator);
      } else if(grid&&factor.op==='Pow'&&factor.args[0].op==='constant'&&factor.args[0].name==='pi'&&
        factor.args[1].op==='num'&&factor.args[1].p===-1n&&factor.args[1].q===2n){
        denominator*=Math.sqrt(Math.PI);
      } else factors.push(fs[i]);
    }
    return (x,y)=>{
      let n=1;
      for(const f of factors)n=complex.multiply(n,f(x,y));
      if(denominator===1)return n;
      return complex.isComplex(n)?complex.pair(n.real/denominator,n.imag/denominator):n/denominator;
    };
  }
  if(e.op==='Pow'){
    const [base,exponent]=e.args;
    if(grid&&base.op==='num'&&base.p<0n&&exponent.op==='num'&&exponent.q!==1n)
      throw new SymbolicEvaluationError('negative number cannot be raised to a fractional power');
    return (x,y)=>complex.power(fs[0](x,y),fs[1](x,y));
  }
  if(operators.has(e.op))return (x,y)=>compareValues(e.op,fs[0](x,y),fs[1](x,y));
  const f=numericFunctions[e.op];
  if(!f&&!['re','im','conjugate'].includes(e.op))throw new Error(`name '${e.op}' is not defined`);
  if(!e.args.some(mayBeComplex) && f)return fs.length===1 ? (x,y)=>f(fs[0](x,y)) : (x,y)=>f(...fs.map(g=>g(x,y)));
  return (x,y)=>complex.apply(e.op,f,fs.map(g=>g(x,y)));
}
function formatFloat(n,keepTrailingZeros=false) {
  if(!Number.isFinite(n))return Number.isNaN(n)?'nan':n<0?'-oo':'oo';
  // SymPy Float uses 15 significant decimal digits at the default 53-bit precision.
  let s=n.toPrecision(15);
  if(keepTrailingZeros)return s;
  if(s.includes('e'))return s.replace(/0+e/,'e').replace(/\.e/,'e');
  if(s.includes('.'))s=s.replace(/0+$/,'');
  return s.endsWith('.')?s+'0':s;
}
export function str(e,precedence=0) {
  if(isMatrix(e))return matrixString(e);
  if(e.op==='num')return e.q===1n?String(e.p):`${e.p}/${e.q}`;
  if(e.op==='float')return formatFloat(e.value);
  if(e.op==='symbol'||e.op==='constant')return e.name;
  if(e.op==='Wild')return e.name+'_';
  if(e.op==='String')return "'"+e.value+"'";
  if(e.op==='Poly')return `Poly(${e.args.map(arg=>str(arg)).join(', ')}, domain='${e.data.domain}')`;
  if(e.op==='Limit')return `Limit(${e.args.map(arg=>str(arg)).join(', ')}, dir='${e.name}')`;
  if(e.op==='Add') {
    const args=printedAddTerms(e.args);
    const s=args.map((a,i)=>{const v=str(a,1);return i?(v.startsWith('-')?' - '+v.slice(1):' + '+v):v;}).join('');
    return precedence>1?`(${s})`:s;
  }
  if(e.op==='Mul') {
    let sign='',numer=[],denom=[];
    const factors=[...e.args].sort((a,b)=>comparePrintKeys(printSortKey(a),printSortKey(b)));
    for(const a of factors) {
      if(a.op==='num') {let p=a.p;if(p<0n){sign=sign? '':'-';p=-p;}if(p!==1n)numer.push(String(p));if(a.q!==1n)denom.push(String(a.q));}
      else if(a.op==='Pow'&&a.args[1].op==='num'&&a.args[1].p<0n)denom.push(str(Pow(a.args[0],negate(a.args[1])),2));
      else numer.push(str(a,2));
    }
    let s=sign+(numer.join('*')||'1');
    if(denom.length)s+='/'+(denom.length>1?'('+denom.join('*')+')':denom[0]);
    return precedence>2?`(${s})`:s;
  }
  if(e.op==='Pow') {
    const [a,b]=e.args;
    if(b.op==='num'&&b.p===1n&&b.q===2n)return `sqrt(${str(a)})`;
    if(b.op==='num'&&b.p===-1n&&b.q===1n){
      const reciprocal='1/'+str(a,3);
      return precedence>2?`(${reciprocal})`:reciprocal;
    }
    let base=str(a,3);if(a.op==='Pow'||isNumber(a)&&(number(a)<0||(a.op==='num'&&a.q!==1n)))base=`(${base})`;
    const simpleExponent=b.op==='num'?b.q===1n&&b.p>=0n
      :b.op==='float'?b.value>=0
      :!['Add','Mul','Pow'].includes(b.op)&&!isCondition(b);
    const exp=str(b),s=base+'**'+(simpleExponent?exp:`(${exp})`);
    return precedence>3?`(${s})`:s;
  }
  if(e.op==='bool')return e.value?'True':'False';
  if(e.op==='Tuple')return '('+e.args.map(a=>str(a)).join(', ')+')';
  if(operators.has(e.op))return str(e.args[0])+' '+operators.get(e.op)+' '+str(e.args[1]);
  if(logical.has(e.op))return e.op+'('+[...e.args].sort(conditionOrder).map(a=>str(a)).join(', ')+')';
  return e.op+'('+e.args.map(a=>str(a)).join(', ')+')';
}
export function parse_expr(source,assumptions) {
  const tokens=[];let pos=0;
  while(pos<source.length) {
    const rest=source.slice(pos),ws=/^\s+/.exec(rest);if(ws){pos+=ws[0].length;continue;}
    const m=/^(?:(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|'[\w+-]*'|"[\w+-]*"|\*\*|\/\/|<=|>=|==|!=|[()[\]{}.+\-*/,<>=%^&|~:])/.exec(rest);
    if(!m)throw new SyntaxError('invalid syntax (<string>, line 1)');tokens.push(m[0]);pos+=m[0].length;
  }
  let i=0;
  const syntax=()=>{throw new SyntaxError(i>=tokens.length?'unexpected EOF while parsing (<string>, line 1)':'invalid syntax (<string>, line 1)');};
  function bracketItems(){
    const items=[];
    while(tokens[i]!==']'){
      items.push(expression());
      if(tokens[i]!==',')break;
      i++;
    }
    if(tokens[i++]!==']')syntax();
    return items;
  }
  function callArguments(allowKeywords=false,argument=expression){
    const args=[],options=Object.create(null);
    let keyword=false;
    while(tokens[i]!==')'){
      if(allowKeywords&&tokens[i+1]==='='&&/^[A-Za-z_]\w*$/.test(tokens[i])){
        const name=tokens[i];
        if(Object.hasOwn(options,name))syntax();
        i+=2;
        options[name]=argument();
        keyword=true;
      }else{
        if(keyword)syntax();
        args.push(argument());
      }
      if(tokens[i]!==',')break;
      i++;
    }
    if(tokens[i++]!==')')syntax();
    return {args,options};
  }
  function atom() {
    const t=tokens[i++];if(t===undefined)syntax();
    if(t==='[')return {op:'List',args:bracketItems()};
    if(t==='('){
      const e=expression();
      if(tokens[i]!==','){if(tokens[i++]!==')')syntax();return e;}
      const args=[e];
      while(tokens[i]===','){
        i++;
        if(tokens[i]===')')break;
        args.push(expression());
      }
      if(tokens[i++]!==')')syntax();
      return {op:'Tuple',args};
    }
    if(/^\d|^\.\d/.test(t))return /[.eE]/.test(t)?Float(t):Integer(t);
    if(t[0]==="'"||t[0]==='"')return {op:'String',value:t.slice(1,-1)};
    if(/^[A-Za-z_]\w*$/.test(t)) {
      if(tokens[i]==='('){
        i++;
        if(t==='limit'||t==='Limit'){
          const value=expression();
          if(tokens[i++]!==',')syntax();
          const variable=expression();
          if(tokens[i++]!==',')syntax();
          const point=expression();
          let direction='+';
          if(tokens[i]===','&&tokens[++i]!==')'){
            if(tokens[i+1]==='='){
              if(tokens[i]!=='dir')syntax();
              i+=2;
            }
            const dir=tokens[i++];
            if(!/^['"][+-]['"]$/.test(dir))syntax();
            direction=dir[1];
            if(tokens[i]===',')i++;
          }
          if(tokens[i++]!==')')syntax();
          const limit=limitExpression(value,variable,point,direction);
          return t==='Limit'?limit:evaluateLimit(limit);
        }
        const {args,options}=callArguments(t==='Wild'||t==='Poly'||t==='apart'||expansionNames.has(t)||polynomialDivisionNames.has(t)||polynomialCommonNames.has(t)||polynomialEliminationNames.has(t)||polynomialCompositionNames.has(t)||extendedGcdNames.has(t)||squareFreeNames.has(t)||t==='together'||t==='trigsimp'||t==='simplify'||t==='logcombine'||t==='series');
        if(t==='Wild')return wildcard(args,options);
        if(t==='series')return archivedSeries(args[0],args.slice(1),options);
        if(t==='Order'||t==='O')throw new MissingOrderError();
        if(t==='Poly')return polynomialObject(args,options);
        if(t==='apart')return partialFractionExpression(args,options);
        if(polynomialDivisionNames.has(t))return polynomialDivision(t,args,options);
        if(polynomialCommonNames.has(t))return polynomialCommon(t,args,options);
        if(polynomialEliminationNames.has(t))return polynomialElimination(t,args,options);
        if(polynomialCompositionNames.has(t))return polynomialComposition(t,args,options);
        if(extendedGcdNames.has(t))return extendedGcd(t,args,options);
        if(squareFreeNames.has(t))return squareFree(t,args,options);
        if(t==='expand_log'){
          const [value,deep,force]=args;
          if(!value||args.length>3||Object.keys(options).some(key=>key!=='deep'&&key!=='force')||
            (deep&&Object.hasOwn(options,'deep'))||(force&&Object.hasOwn(options,'force')))
            throw new TypeError('expand_log takes an expression and optional deep and force flags');
          return expandSymbolic(t,value,{...(deep&&{deep}),...(force&&{force}),...options});
        }
        if(t==='expand_func'){
          const [value,deep]=args;
          if(!value||args.length>2||Object.keys(options).some(key=>key!=='deep')||
            (deep&&Object.hasOwn(options,'deep')))
            throw new TypeError('expand_func takes an expression and optional deep flag');
          return expandSymbolic(t,value,deep?{deep}:options);
        }
        if(expansionNames.has(t)){
          if(args.length!==1)throw new TypeError(`${t} requires one expression`);
          return expandSymbolic(t,args[0],options);
        }
        if(t==='together'){
          if(args.length<1||args.length>2)throw new TypeError('together requires an expression and optional deep flag');
          return rationalTogether(args[0],(options.deep??args[1])?.value);
        }
        if(t==='trigsimp'){
          if(args.length!==1||Object.keys(options).some(name=>name!=='deep'&&name!=='recursive'))
            throw new TypeError('trigsimp requires one expression and optional deep or recursive flags');
          return call(t,args[0]);
        }
        if(t==='simplify')return simplifyArguments(args,options);
        if(t==='logcombine'){
          const value=args[0]??options.expr;
          if(!value||args.length>2||Object.keys(options).some(name=>name!=='expr'&&name!=='force')||
            (args.length&&Object.hasOwn(options,'expr'))||(args.length===2&&Object.hasOwn(options,'force')))
            throw new TypeError('logcombine requires an expression and optional force flag');
          return call(t,value,options.force??args[1]);
        }
        const arities={
          Not:1,sign:1,arg:1,Heaviside:1,sin:1,cos:1,tan:1,cot:1,sec:1,csc:1,Abs:1,abs:1,re:1,im:1,conjugate:1,
          floor:1,ceiling:1,factorial:1,factorial2:1,binomial:2,gamma:1,beta:2,dirichlet_eta:1,
          digamma:1,trigamma:1,polygamma:2,loggamma:1,
          rf:2,ff:2,RisingFactorial:2,FallingFactorial:2,exp:1,sqrt:1,cbrt:1,asin:1,acos:1,atan:1,atan2:2,acot:1,
          sinh:1,cosh:1,tanh:1,asinh:1,acosh:1,atanh:1,coth:1,acoth:1,root:2,Pow:2,pow:2,Mod:2,
          Rational:2,Integer:1,Float:1,ratsimp:1,chebyshevt:2,chebyshevu:2,legendre:2,hermite:2,laguerre:2,
          assoc_laguerre:3,assoc_legendre:3,gegenbauer:3,jacobi:4,chebyshevt_root:2,chebyshevu_root:2,
          ...errorFunctionArities,
          det:1,trace:1,transpose:1,inv:1,eye:1
        };
        const arity=relationNames.has(t)?2:Object.hasOwn(arities,t)?arities[t]:undefined;
        if(arity!==undefined&&args.length!==arity)throw new Error(`${t} takes exactly ${arity} argument${arity===1?'':'s'} (${args.length} given)`);
        if((t==='log'||t==='ln')&&(args.length<1||args.length>2))throw new Error(`${t} takes one or two arguments (${args.length} given)`);
        if(['real_root','zeta','bernoulli','harmonic','DiracDelta'].includes(t)&&(args.length<1||args.length>2))
          throw new Error(`${t} takes one or two arguments (${args.length} given)`);
        if(['Abs','abs','re','im','conjugate','asin','acos','sin','cos','tan','cot','sec','csc'].includes(t))
          for(const a of args)assumptions?.inspect(a);
        return call(t,...args);
      }
      if(t==='True'||t==='False')return truth(t==='True',true);
      return ['pi','E','oo','zoo','nan','I','EulerGamma'].includes(t)?constant(t):symbol(t);
    }
    syntax();
  }
  function simplifyArguments(args,options){
    const names=['expr','ratio','measure','fu'];
    const value=args[0]??options.expr;
    if(!value||args.length>names.length||Object.keys(options).some(name=>!names.includes(name)||names.indexOf(name)<args.length))
      throw new TypeError('simplify requires an expression and optional ratio, measure and fu arguments');
    return simplifySymbolic(value);
  }
  function replacementPair(node){
    if(node.op!=='Tuple'||node.args.length!==2)throw new TypeError('Expected an old and new expression pair');
    return node.args;
  }
  function dictionaryRules(){
    if(tokens[i++]!=='{')syntax();
    const pairs=[];
    while(tokens[i]!=='}'){
      const old=expression();
      if(tokens[i++]!==':')syntax();
      pairs.push([old,expression()]);
      if(tokens[i]!==',')break;
      i++;
    }
    if(tokens[i++]!=='}')syntax();
    return pairs;
  }
  function substitutionRules(){
    const token=tokens[i],pairs=[];
    if(token==='{')return unorderedRules(dictionaryRules());
    if(token==='['){
      i++;
      while(tokens[i]!==']'){
        pairs.push(replacementPair(expression()));
        if(tokens[i]!==',')break;
        i++;
      }
      if(tokens[i++]!==']')syntax();
      return pairs;
    }
    const first=expression();
    if(tokens[i]===','&&tokens[i+2]!=='='&&tokens[i+1]!==')'){
      i++;
      return [[first,expression()]];
    }
    if(first.op!=='Tuple')throw new TypeError('subs requires two expressions or replacement pairs');
    return first.args.map(replacementPair);
  }
  function replacementArgument(){
    const start=i,value=expression();
    const name=value.op==='String'?value.value:(i===start+1?tokens[start]:undefined);
    if(Object.hasOwn(replacementArities,name))return {op:'ReplacementType',name};
    return value.op==='String'?parse_expr(value.value,assumptions):value;
  }
  function matchReplacement(node,args,options){
    const names=['query','value','map','simultaneous','exact'];
    if(args.length>names.length||Object.keys(options).some(name=>!names.includes(name)||names.indexOf(name)<args.length))
      throw new TypeError('replace requires a query and value with optional map, simultaneous and exact flags');
    const [query,value,returnMap,simultaneous,exact]=names.map((name,i)=>args[i]??options[name]);
    if(!query||!value||[returnMap,simultaneous,exact].some(flag=>flag&&flag.op!=='bool'))
      throw new TypeError('replace requires a query and value with optional boolean flags');
    return replaceMatchingNodes(node,query,value,{
      returnMap:returnMap?.value,simultaneous:simultaneous?.value??true,exact:exact?.value,
    });
  }
  function postfix(){
    let node=atom();
    while(tokens[i]==='.'||tokens[i]==='['){
      if(tokens[i]==='['){
        i++;
        const indices=bracketItems();
        if(node.op==='Tuple'||node.op==='List'){
          const [index]=indices;
          if(indices.length!==1||!isExactInteger(index))
            throw new SymbolicEvaluationError('sequence index must be an integer','TypeError');
          const length=BigInt(node.args.length),offset=index.p<0n?index.p+length:index.p;
          if(offset<0n||offset>=length)throw new SymbolicEvaluationError(
            (node.op==='Tuple'?'tuple':'list')+' index out of range','IndexError');
          node=node.args[Number(offset)];
        }else if(node.op==='ReplacementMap'){
          if(indices.length!==1)throw new TypeError('replacement map requires one key');
          const entry=node.args.find(({args:[query]})=>key(query)===key(indices[0]));
          if(!entry)throw new SymbolicEvaluationError(str(indices[0]),'KeyError');
          node=entry.args[1];
        }else node=matrixIndex(node,indices);
        continue;
      }
      i++;
      // Only dispatch these symbolic operations. Never access a property of the expression.
      const method=tokens[i++];
      if(method==='replace'&&node.op!=='Poly'){
        if(tokens[i++]!=='(')syntax();
        const {args,options}=callArguments(true,replacementArgument);
        node=matchReplacement(node,args,options);
        continue;
      }
      if(method==='xreplace'){
        if(isMatrix(node))throw new SymbolicEvaluationError('MutableDenseMatrix has no attribute xreplace.','AttributeError');
        if(tokens[i++]!=='(')syntax();
        const pairs=dictionaryRules();
        if(tokens[i]===',')i++;
        if(tokens[i++]!==')')syntax();
        node=replaceExactNodes(node,pairs);
        continue;
      }
      if(node.op==='Poly'){
        if(method==='gens'||method==='gen'){
          node=method==='gens'?{op:'Tuple',args:node.data.gens}:node.data.gens[0];
          continue;
        }
        if(polyObjectMethods.has(method)&&tokens[i++]==='('){
          const {args,options}=callArguments(method==='eval'||method==='clear_denoms'||method==='monic');
          node=polynomialObjectMethod(node,method,args,options);
          continue;
        }
        throw new SymbolicEvaluationError("'Poly' object has no attribute '"+method+"'",'AttributeError');
      }
      if(isMatrix(node)&&method==='T'){
        node=matrixOperation('transpose',node);
        continue;
      }
      if(isMatrix(node)&&matrixMethods.has(method)){
        if(tokens[i++]!=='('||tokens[i++]!==')')syntax();
        node=matrixOperation(method,node);
        continue;
      }
      if(!['subs','diff','expand','cancel','factor','apart','simplify','doit','coeff','series','removeO'].includes(method)||tokens[i++]!=='(')syntax();
      if(method!=='subs'){
        const {args,options}=callArguments(method==='expand'||method==='simplify'||method==='apart'||method==='coeff'||method==='series');
        if(method==='diff')node=derivativeCall(node,...args);
        else if(method==='simplify')node=simplifyArguments([node,...args],options);
        else if(method==='apart')node=partialFractionExpression([node,...args],options);
        else if(method==='coeff')node=expressionCoefficient(node,args,options);
        else if(method==='series')node=archivedSeries(node,args,options);
        else if(method==='removeO'){
          if(args.length)throw new TypeError('removeO takes no arguments');
        }else{
          if(args.length)throw new TypeError(method+' method arguments are unsupported');
          if(method==='doit'){
            if(node.op==='Limit')node=evaluateLimit(node);
            else if(discreteOperators.has(node.op))node=evaluateDiscrete(node);
            else if(node.op==='Integral')node=integrateCall(...node.args);
            else throw new TypeError('doit requires a Sum, Product, Limit or Integral expression');
          }else node=method==='expand'?expandSymbolic(method,node,options):rationalReduce(node,method);
        }
        continue;
      }
      const pairs=substitutionRules();
      let simultaneous=false;
      if(tokens[i]===','){
        i++;
        if(tokens[i]!==')'){
          if(tokens[i++]!=='simultaneous'||tokens[i++]!=='=')syntax();
          const option=expression();
          if(option.op!=='bool')throw new TypeError('simultaneous requires True or False');
          simultaneous=option.value;
          if(tokens[i]===',')i++;
        }
      }
      if(tokens[i++]!==')')syntax();
      node=replaceSymbols(node,pairs,simultaneous);
    }
    return node;
  }
  function power(){let a=postfix();if(tokens[i]==='**'){i++;a=Pow(a,unary());}return a;}
  function unary(){if(tokens[i]==='-'){i++;return negate(unary());}if(tokens[i]==='+'){i++;return unary();}if(tokens[i]==='~'){i++;const a=unary();return a.op==='num'&&a.q===1n?Integer(~a.p):logic('Not',[a]);}return power();}
  function term(){
    let a=unary();
    while(['*','/','//','%'].includes(tokens[i])){
      const op=tokens[i++],b=unary();
      if(assumptions&&op==='*'&&free_symbols(a).size&&free_symbols(b).size){
        assumptions.inspect(a);assumptions.inspect(b);
      }
      a=op==='*'?Mul(a,b):op==='/'?divide(a,b):op==='//'?call('floor',divide(a,b)):call('Mod',a,b);
    }
    return a;
  }
  function sum(){let a=term();while(tokens[i]==='+'||tokens[i]==='-'){const op=tokens[i++],b=term();a=Add(a,op==='-'?negate(b):b);}return a;}
  function bitwise(next,operator,op){
    let a=next();
    while(tokens[i]===operator){
      i++;
      const b=next();
      if(a.op==='num'&&b.op==='num'&&a.q===1n&&b.q===1n)
        a=Integer(operator==='&'?a.p&b.p:operator==='|'?a.p|b.p:a.p^b.p);
      else if(operator==='^'&&!isCondition(a)&&!isCondition(b))
        throw new TypeError("unsupported operand type(s) for ^: 'Symbol' and 'Symbol'");
      else a=logic(op,[a,b]);
    }
    return a;
  }
  const bitAnd=()=>bitwise(sum,'&','And');
  const bitXor=()=>bitwise(bitAnd,'^','Xor');
  const bitOr=()=>bitwise(bitXor,'|','Or');
  const isComparison=token=>comparisons.has(token)||token==='=='||token==='!=';
  function expression(){
    let a=bitOr(),result=a,failed=false;
    while(isComparison(tokens[i])){
      const token=tokens[i++],b=bitOr();
      // Python == / != are structural equality on the SymPy objects.
      // Eq() / Ne() instead build a numerical relation for lambdify.
      if(!failed){
        const equal=isNumber(a)&&isNumber(b)?!numericLess(a,b)&&!numericLess(b,a):key(a)===key(b);
        result=comparisons.has(token)?relation(comparisons.get(token),a,b):
          truth(equal===(token==='=='),true);
        if(isComparison(tokens[i])){
          if(result.op!=='bool')throw new SymbolicTruthError();
          failed=!result.value;
        }
      }
      a=b;
    }
    return result;
  }
  if(!tokens.length)syntax();
  const result=expression();
  if(i!==tokens.length)syntax();return result;
}
