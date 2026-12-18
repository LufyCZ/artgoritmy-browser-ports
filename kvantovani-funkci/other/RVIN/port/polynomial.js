// Sparse integer polynomials in at most two generators. The order is
// lexicographic in the exponents: the first generator is the main variable.
const degreeLimit=32;
const lead=p=>Math.max(...p.keys());
const abs=n=>n<0n?-n:n;
const unit=()=>new Map([[0,1n]]);
const coefLimit=1n<<4096n;

export function polynomialRing(limit,coefficientDegreeLimit=degreeLimit){
  const stride=Math.max(64,coefficientDegreeLimit+1);
  let budget=60000;
  const charge=(n=1)=>{if((budget-=n)<0)throw limit;};
  function put(p,key,value){
    if(abs(value)>coefLimit)throw limit;
    if(value)p.set(key,value);
    else p.delete(key);
  }
  function difference(a,b){
    charge(a.size+b.size);
    const r=new Map(a);
    for(const [k,v] of b)put(r,k,(r.get(k)??0n)-v);
    return r;
  }
  const negate=a=>new Map([...a].map(([k,v])=>[k,-v]));
  const add=(a,b)=>difference(a,negate(b));
  function multiply(a,b,shift=0){
    charge(a.size*b.size);
    const r=new Map();
    for(const [ka,va] of a)for(const [kb,vb] of b){
      if(ka%stride+kb%stride+shift%stride>coefficientDegreeLimit)throw limit;
      const k=ka+kb+shift;
      if(Math.floor(k/stride)>degreeLimit)throw limit;
      put(r,k,(r.get(k)??0n)+va*vb);
    }
    return r;
  }
  function power(p,n){
    if(n>BigInt(degreeLimit))throw limit;
    let result=unit();
    while(n){
      if(n%2n)result=multiply(result,p);
      n/=2n;
      if(n)p=multiply(p,p);
    }
    return result;
  }
  function divide(a,b){
    const result=new Map(),l=lead(b),bv=b.get(l);
    let rest=a;
    while(rest.size){
      const k=lead(rest),rv=rest.get(k);
      if(Math.floor(k/stride)<Math.floor(l/stride)||k%stride<l%stride||rv%bv!==0n)throw limit;
      const term=new Map([[k-l,rv/bv]]);
      put(result,k-l,rv/bv);
      rest=difference(rest,multiply(term,b));
    }
    return result;
  }
  const normal=p=>p.get(lead(p))<0n?negate(p):p;
  function integerGcd(a,b){
    a=abs(a);b=abs(b);
    while(b){charge();[a,b]=[b,a%b];}
    return a;
  }
  const integerContent=p=>[...p.values()].reduce(integerGcd,0n);
  const rescale=(p,n)=>new Map([...p].map(([k,v])=>[k,v/n]));
  function primitiveZ(p){
    const c=integerContent(p);
    return c>1n?rescale(p,c):p;
  }
  function gcdZy(a,b){
    a=primitiveZ(a);b=primitiveZ(b);
    while(b.size){
      const k=lead(b),scale=new Map([[0,b.get(k)]]);
      if(k===0)return unit();
      while(a.size&&lead(a)>=k){
        const i=lead(a);
        const top=new Map([[i-k,a.get(i)]]);
        a=primitiveZ(difference(multiply(a,scale),multiply(b,top)));
      }
      [a,b]=[b,a];
    }
    return normal(a);
  }
  const xDegree=p=>Math.floor(lead(p)/stride);
  function xCoefficient(p,degree){
    const coefficient=new Map();
    for(const [k,v] of p)if(Math.floor(k/stride)===degree)coefficient.set(k%stride,v);
    return coefficient;
  }
  function coefficientRows(p){
    const rows=new Map();
    for(const [k,v] of p){
      const i=Math.floor(k/stride);
      if(!rows.has(i))rows.set(i,new Map());
      rows.get(i).set(k%stride,v);
    }
    return rows;
  }
  function content(p){
    let c=new Map();
    for(const row of coefficientRows(p).values()){
      c=gcdZy(c,row);
      if(c.has(0)&&c.size===1)break;
    }
    return c;
  }
  const primitiveX=p=>p.size?divide(p,content(p)):p;
  function gcd(a,b){
    const ca=content(a),cb=content(b);
    const c=gcdZy(ca,cb);
    a=divide(a,ca);b=divide(b,cb);
    // Pseudo-remainders avoid non-polynomial coefficients when eliminating
    // the leading x term. Removing the y-content makes this a Euclidean
    // algorithm over Q(y), while keeping every stored coefficient integral.
    while(b.size){
      const k=xDegree(b),top=xCoefficient(b,k);
      if(k===0)return c;
      while(a.size&&xDegree(a)>=k){
        const i=xDegree(a);
        a=primitiveX(primitiveZ(difference(multiply(a,top),multiply(b,xCoefficient(a,i),(i-k)*stride))));
      }
      [a,b]=[b,a];
    }
    return multiply(c,normal(primitiveX(primitiveZ(a))));
  }
  function cancel(n,d){
    if(!d.size)throw limit;
    if(!n.size)return [n,unit()];
    const common=gcd(n,d);
    const numerator=divide(n,common),denominator=divide(d,common);
    const scale=integerGcd(integerContent(numerator),integerContent(denominator))*(d.get(lead(d))<0n?-1n:1n);
    return [rescale(numerator,scale),rescale(denominator,scale)];
  }
  function quotientRemainder(n,d,allowFractions=true){
    const leadingPower=lead(d),leadingCoefficient=d.get(leadingPower);
    let quotient=new Map(),rest=new Map(n),remainder=new Map(),scale=1n;
    while(rest.size){
      charge();
      const power=lead(rest),coefficient=rest.get(power);
      if(Math.floor(power/stride)<Math.floor(leadingPower/stride)||power%stride<leadingPower%stride){
        put(remainder,power,coefficient);
        rest.delete(power);
        continue;
      }

      // Divide over the rationals using one common denominator for the
      // quotient and the remainder, while keeping the sparse maps integral.
      if(!allowFractions&&coefficient%leadingCoefficient!==0n){
        remainder=add(remainder,rest);
        break;
      }
      const step=leadingCoefficient/integerGcd(coefficient,leadingCoefficient);
      if(step!==1n){
        scale*=step;
        const factor=literal(step);
        quotient=multiply(quotient,factor);
        rest=multiply(rest,factor);
        remainder=multiply(remainder,factor);
      }
      const termPower=power-leadingPower,term=coefficient*step/leadingCoefficient;
      put(quotient,termPower,term);
      rest=difference(rest,multiply(new Map([[termPower,term]]),d));
    }
    return {quotient,remainder,scale};
  }
  function recursiveDivision(n,d,allowFractions){
    const degree=xDegree(d),leading=xCoefficient(d,degree);
    let quotient=new Map(),remainder=n,scale=1n;
    // SymPy's dense division requires the whole leading coefficient
    // polynomial to divide exactly before taking another main-variable step.
    while(remainder.size&&xDegree(remainder)>=degree){
      const current=xDegree(remainder),shift=(current-degree)*stride;
      const term=quotientRemainder(xCoefficient(remainder,current),leading,allowFractions);
      if(term.remainder.size)break;
      const factor=literal(term.scale);
      quotient=add(multiply(quotient,factor),multiply(term.quotient,unit(),shift));
      remainder=difference(multiply(remainder,factor),multiply(d,term.quotient,shift));
      scale*=term.scale;
    }
    return {quotient,remainder,scale};
  }
  function pseudoDivision(n,d,fullScale=true){
    const degree=xDegree(d),leading=xCoefficient(d,degree);
    const exponent=n.size?Math.max(0,xDegree(n)-degree+1):0;
    let remaining=exponent;
    let quotient=new Map(),remainder=n,scale=unit();
    // Keep every coefficient integral by multiplying through by the
    // divisor's leading coefficient before eliminating the leading term.
    while(remainder.size&&xDegree(remainder)>=degree){
      const current=xDegree(remainder),shift=(current-degree)*stride;
      const term=xCoefficient(remainder,current);
      quotient=add(multiply(quotient,leading),multiply(term,unit(),shift));
      remainder=difference(multiply(remainder,leading),multiply(d,term,shift));
      scale=multiply(scale,leading);
      remaining--;
    }
    // Pseudo-division uses the full degree difference even when an
    // elimination skips degrees. Field division only needs the steps taken.
    if(fullScale&&remaining){
      const factor=power(leading,BigInt(remaining));
      quotient=multiply(quotient,factor);
      remainder=multiply(remainder,factor);
      scale=multiply(scale,factor);
    }
    return {quotient,remainder,scale,exponent};
  }
  const leadingCoefficient=p=>p.get(lead(p));
  function integerPolynomialGcd(a,b){
    const scalar=integerGcd(integerContent(a),integerContent(b));
    return multiply(gcd(a,b),literal(scalar));
  }
  function rationalPolynomial(poly,q=1n){
    if(!poly.size)return {poly,q:1n};
    if(q===1n)return {poly,q};
    if(!q||abs(q)>coefLimit)throw limit;
    const common=integerGcd(integerContent(poly),q)*(q<0n?-1n:1n);
    return {poly:rescale(poly,common),q:q/common};
  }
  function addRational(a,b,subtract=false){
    const q=a.q/integerGcd(a.q,b.q)*b.q;
    const first=multiply(a.poly,literal(q/a.q)),second=multiply(b.poly,literal(q/b.q));
    return rationalPolynomial((subtract?difference:add)(first,second),q);
  }
  function compose(outer,inner){
    if(!outer.poly.size)return outer;
    const rows=coefficientRows(outer.poly);
    let value={poly:new Map(),q:1n};
    for(let i=xDegree(outer.poly);i>=0;i--){
      value=rationalPolynomial(multiply(value.poly,inner.poly),value.q*inner.q);
      if(rows.has(i))value=addRational(value,{poly:rows.get(i),q:1n});
    }
    return rationalPolynomial(value.poly,value.q*outer.q);
  }
  function decompose(value,field){
    if(!value.poly.size)return [value];
    const degree=xDegree(value.poly),leading=leadingCoefficient(value.poly);
    for(let innerDegree=2;innerDegree<=degree/2;innerDegree++){
      if(degree%innerDegree)continue;
      const outerDegree=degree/innerDegree;
      let inner={poly:new Map([[innerDegree*stride,1n]]),q:1n};
      let valid=true;
      // Use a monic inner polynomial with zero constant. Only the leading
      // outer term contributes to the first innerDegree coefficients of f.
      for(let offset=1;offset<innerDegree;offset++){
        const exponent=BigInt(outerDegree);
        const powered=power(inner.poly,exponent),denominator=inner.q**exponent;
        const key=(degree-offset)*stride;
        const coefficient=(value.poly.get(key)??0n)*denominator-leading*(powered.get(key)??0n);
        const correction=rationalPolynomial(new Map(coefficient?[[(innerDegree-offset)*stride,coefficient]]:[]),
          denominator*leading*exponent);
        if(!field&&correction.q!==1n){valid=false;break;}
        inner=addRational(inner,correction);
      }
      if(!valid)continue;
      let remaining=value,outer={poly:new Map(),q:1n};
      for(let exponent=outerDegree;exponent>=0&&remaining.poly.size;exponent--){
        const wanted=exponent*innerDegree,actual=xDegree(remaining.poly);
        if(actual>wanted)break;
        if(actual<wanted)continue;
        const coefficient=leadingCoefficient(remaining.poly),n=BigInt(exponent);
        outer=addRational(outer,{poly:new Map([[exponent*stride,coefficient]]),q:remaining.q});
        const leadingPower=multiply(power(inner.poly,n),literal(coefficient));
        remaining=addRational(remaining,{poly:leadingPower,q:remaining.q*inner.q**n},true);
      }
      if(!remaining.poly.size)return [...decompose(outer,field),...decompose(inner,field)];
    }
    return [value];
  }
  function coefficientPolynomialGcd(a,b){
    const scalar=integerGcd(integerContent(a),integerContent(b));
    return multiply(gcdZy(a,b),literal(scalar));
  }
  function cancelCoefficientFraction(numerator,denominator){
    let common=denominator;
    for(const row of coefficientRows(numerator).values()){
      common=coefficientPolynomialGcd(row,common);
      if(common.size===1&&common.get(0)===1n)break;
    }
    if(leadingCoefficient(denominator)<0n)common=negate(common);
    if(common.size===1&&common.get(0)===1n)return [numerator,denominator];
    return [divide(numerator,common),divide(denominator,common)];
  }
  function coefficientField(){
    // Over Q(y), store an x-polynomial with a common denominator in y.
    // The same representation covers Q[x] with constant denominators.
    const one=unit(),zero={numerator:new Map(),denominator:one};
    function fraction(n,d){
      if(!n.size)return zero;
      if(d.size===1&&d.has(0)){
        const {poly,q}=rationalPolynomial(n,d.get(0));
        return {numerator:poly,denominator:literal(q)};
      }
      const [numerator,denominator]=cancelCoefficientFraction(n,d);
      return {numerator,denominator};
    }
    const product=(a,b)=>fraction(multiply(a.numerator,b.numerator),multiply(a.denominator,b.denominator));
    function differenceOf(a,b){
      if(!b.numerator.size)return a;
      if(!a.numerator.size)return {numerator:negate(b.numerator),denominator:b.denominator};
      const common=coefficientPolynomialGcd(a.denominator,b.denominator);
      const left=divide(a.denominator,common),right=divide(b.denominator,common);
      return fraction(difference(multiply(a.numerator,right),multiply(b.numerator,left)),multiply(a.denominator,right));
    }
    function divmod(a,b){
      const {quotient,remainder,scale}=pseudoDivision(a.numerator,b.numerator,false);
      const denominator=multiply(a.denominator,scale);
      return [fraction(multiply(quotient,b.denominator),denominator),fraction(remainder,denominator)];
    }
    return {one,zero,fraction,product,differenceOf,divmod};
  }
  function extendedGcd(a,b,mode,coefficientVariable){
    const {one,zero,fraction,product,differenceOf,divmod}=coefficientField();
    const f=fraction(a.poly,literal(a.q)),g=fraction(b.poly,literal(b.q));
    let left=f,previous={numerator:one,denominator:one};
    if(coefficientVariable&&f.numerator.size&&g.numerator.size){
      // Track the Bézout coefficient alongside fraction-free remainders.
      // This avoids repeatedly clearing growing coefficient denominators.
      const {sequence,coefficient}=rationalCoefficientRing().subresultants(
        {poly:a.poly,q:1n},{poly:b.poly,q:1n},true);
      const gcd=sequence.at(-1);
      left=fraction(gcd.poly,literal(gcd.q));
      previous=fraction(multiply(coefficient.poly,literal(a.q)),literal(coefficient.q));
    }else{
      let right=g,current=zero;
      while(right.numerator.size){
        const [quotient,remainder]=divmod(left,right);
        [left,right]=[right,remainder];
        [previous,current]=[current,differenceOf(previous,product(quotient,current))];
      }
    }
    const inverseLeading=fraction(left.denominator,xCoefficient(left.numerator,xDegree(left.numerator)));
    const common=product(left,inverseLeading),first=product(previous,inverseLeading);
    if(mode==='gcdex'){
      const [second]=divmod(differenceOf(common,product(first,f)),g);
      return [first,second,common];
    }
    if(mode==='half_gcdex')return [first,common];
    if(common.numerator.size!==1||common.numerator.get(0)!==1n||
      common.denominator.size!==1||common.denominator.get(0)!==1n)return null;
    if(!g.numerator.size)return [];
    return [divmod(first,g)[1]];
  }
  function partialFractions(n,d){
    const {one,fraction,product,divmod}=coefficientField();
    const [quotient,remainder]=divmod(fraction(n,one),fraction(d,one));
    const terms=[];
    if(!remainder.numerator.size)return {quotient,terms};
    const groups=new Map();
    for(const part of factor(d)){
      if(xDegree(part)<=0)continue;
      const signature=[...part].sort(([a],[b])=>a-b).map(([k,v])=>k+':'+v).join(',');
      const group=groups.get(signature);
      if(group)group.multiplicity++;
      else groups.set(signature,{factor:part,multiplicity:1});
    }
    for(const {factor,multiplicity} of groups.values()){
      // Isolate each pole by inverting the complementary denominator
      // modulo its full power, then extract the digits in powers of factor.
      const pole=power(factor,BigInt(multiplicity));
      const inverse=extendedGcd({poly:divide(d,pole),q:1n},{poly:pole,q:1n},'invert',false);
      if(!inverse?.length)throw limit;
      let contribution=divmod(product(remainder,inverse[0]),fraction(pole,one))[1];
      for(let exponent=multiplicity;exponent>0&&contribution.numerator.size;exponent--){
        const [higher,digit]=divmod(contribution,fraction(factor,one));
        if(digit.numerator.size)terms.push({factor,exponent,...digit});
        contribution=higher;
      }
    }
    return {quotient,terms};
  }
  function rationalCoefficientRing(){
    const zero={poly:new Map(),q:1n};
    const product=(a,b)=>rationalPolynomial(multiply(a.poly,b.poly),a.q*b.q);
    const raised=(a,n)=>rationalPolynomial(power(a.poly,BigInt(n)),a.q**BigInt(n));
    const negative=a=>({poly:negate(a.poly),q:a.q});
    const positive=a=>leadingCoefficient(a.poly)<0n?negative(a):a;
    function exactQuotient(a,b){
      const division=recursiveDivision(a.poly,b.poly,true);
      if(division.remainder.size)throw limit;
      return rationalPolynomial(multiply(division.quotient,literal(b.q)),a.q*division.scale);
    }
    function coefficientGcd(a,b){
      if(!a.poly.size)return positive(b);
      if(!b.poly.size)return positive(a);
      // The bundled coefficient ring keeps rational content in its
      // monomial shortcut. The general rational GCD is monic.
      if(a.poly.size===1||b.poly.size===1){
        const q=a.q/integerGcd(a.q,b.q)*b.q;
        const aa=multiply(a.poly,literal(q/a.q)),bb=multiply(b.poly,literal(q/b.q));
        return rationalPolynomial(integerPolynomialGcd(aa,bb),q);
      }
      const common=gcd(a.poly,b.poly);
      return rationalPolynomial(common,leadingCoefficient(common));
    }
    function coefficientContent(a){
      let common=zero;
      const rows=[...coefficientRows(a.poly)].sort(([i],[j])=>j-i);
      for(const [,row] of rows){
        common=coefficientGcd(common,rationalPolynomial(row,a.q));
        if(common.q===1n&&common.poly.size===1&&common.poly.get(0)===1n)break;
      }
      return common;
    }
    const leadingRow=a=>rationalPolynomial(xCoefficient(a.poly,xDegree(a.poly)),a.q);
    function pseudoRemainder(a,b,first,second,divisor){
      const result=pseudoDivision(a.poly,b.poly);
      const divisorScale=b.q**BigInt(result.exponent),denominator=a.q*divisorScale;
      const remainder=exactQuotient(rationalPolynomial(result.remainder,denominator),divisor);
      if(!first||!remainder.poly.size)return {remainder,coefficient:null};
      const scale=rationalPolynomial(result.scale,divisorScale);
      const quotient=rationalPolynomial(multiply(result.quotient,literal(b.q)),denominator);
      const scaled=product(scale,first),subtracted=product(quotient,second);
      const numerator=difference(multiply(scaled.poly,literal(subtracted.q)),multiply(subtracted.poly,literal(scaled.q)));
      const coefficient=exactQuotient(rationalPolynomial(numerator,scaled.q*subtracted.q),divisor);
      return {remainder,coefficient};
    }
    function subresultants(a,b,trackCoefficient=false){
      // Keep the subresultant scales because the coefficient ring's
      // primitive part can retain a rational unit from the last term.
      if(!a.poly.size||!b.poly.size)return {sequence:[],resultant:zero};
      let degreeA=xDegree(a.poly),degreeB=xDegree(b.poly);
      const one={poly:unit(),q:1n};
      let first=trackCoefficient?one:null,second=trackCoefficient?zero:null;
      // The bundled evaluator puts the higher degree first, including
      // for a resultant. It applies no sign correction for this swap.
      if(degreeA<degreeB){
        [a,b]=[b,a];[degreeA,degreeB]=[degreeB,degreeA];[first,second]=[second,first];
      }
      const sequence=[a,b];
      const gap=degreeA-degreeB;
      let {remainder:next,coefficient}=pseudoRemainder(a,b,first,second,gap%2===0?negative(one):one);
      let leading=leadingRow(b),scale=negative(raised(leading,gap));
      while(next.poly.size){
        const nextDegree=xDegree(next.poly),step=degreeB-nextDegree;
        [a,b]=[b,next];
        [first,second]=[second,coefficient];
        sequence.push(b);
        degreeB=nextDegree;
        ({remainder:next,coefficient}=pseudoRemainder(a,b,first,second,negative(product(leading,raised(scale,step)))));
        leading=leadingRow(b);
        scale=step>1?exactQuotient(raised(negative(leading),step),raised(scale,step-1)):negative(leading);
      }
      return {sequence,resultant:degreeB===0?negative(scale):zero,coefficient:second};
    }
    function discriminant(a){
      const degree=xDegree(a.poly);
      if(!a.poly.size||degree===0)return zero;
      const {resultant}=subresultants(a,rationalPolynomial(derivative(a.poly,stride),a.q));
      const divisor=leadingRow(a);
      return exactQuotient(resultant,degree*(degree-1)%4?negative(divisor):divisor);
    }
    function common(a,b){
      if(!a.poly.size)return positive(b);
      if(!b.poly.size)return positive(a);
      const ca=coefficientContent(a),cb=coefficientContent(b);
      const {sequence}=subresultants(exactQuotient(a,ca),exactQuotient(b,cb));
      const last=positive(sequence.at(-1));
      return product(exactQuotient(last,coefficientContent(last)),coefficientGcd(ca,cb));
    }
    function multiple(a,b){
      if(!a.poly.size||!b.poly.size)return zero;
      const ca=coefficientContent(a),cb=coefficientContent(b);
      a=exactQuotient(a,ca);b=exactQuotient(b,cb);
      const together=product(ca,cb);
      const contents=exactQuotient(together,coefficientGcd(ca,cb));
      const monicContents=rationalPolynomial(contents.poly,leadingCoefficient(contents.poly));
      return product(exactQuotient(product(a,b),common(a,b)),monicContents);
    }
    return {common,multiple,exactQuotient,subresultants,discriminant,coefficientContent};
  }
  const exponents=k=>[Math.floor(k/stride),k%stride];
  const isConstant=p=>p.size===1&&p.has(0);
  const literal=value=>value?new Map([[0,value]]):new Map();
  const transpose=p=>new Map([...p].map(([k,v])=>[(k%stride)*stride+Math.floor(k/stride),v]));
  function integerSquareRoot(n){
    if(n<0n)return null;
    if(n===0n)return 0n;
    let m=1n<<BigInt(Math.ceil(n.toString(2).length/2));
    for(;;){
      const step=(m+n/m)/2n;
      if(step>=m)break;
      m=step;
    }
    return m*m===n?m:null;
  }
  function squareRoot(p){
    if(!p.size)return new Map();
    const k=lead(p),n=p.get(k);
    if(k%2)return null;
    const m=integerSquareRoot(n);
    if(m===null)return null;
    const root=new Map([[k/2,m]]);
    for(;;){
      const r=difference(p,multiply(root,root));
      if(!r.size)return root;
      const d=lead(r),c=r.get(d);
      if(d<k/2||d>=k||c%(2n*m)!==0n||root.has(d-k/2))return null;
      put(root,d-k/2,c/(2n*m));
    }
  }
  function divisors(n){
    n=abs(n);
    if(!n)return [1n];
    const small=new Set([1n,n]);
    // Keep trial division bounded. Large coefficients still get tested
    // for the elementary candidates and any small divisors found here.
    for(let i=2n;i<=2048n&&i*i<=n;i++){
      charge();
      if(n%i===0n){small.add(i);small.add(n/i);}
    }
    return [...small];
  }
  function linearFactor(coefficients,variable,other=0){
    if(!coefficients.has(0))return new Map([[variable,1n]]);
    const degree=lead(coefficients);
    const numerators=divisors(coefficients.get(0));
    const denominators=divisors(coefficients.get(degree));
    for(const q of denominators)for(const m of numerators){
      charge();
      if(integerGcd(m,q)!==1n||Math.max(m.toString(2).length,q.toString(2).length)*degree>8192)continue;
      for(const p of [m,-m]){
        let value=coefficients.get(degree),scale=1n;
        charge(degree);
        for(let i=degree-1;i>=0;i--){
          scale*=q;
          value=value*p+(coefficients.get(i)??0n)*scale;
        }
        if(value===0n)return new Map([[variable,q],[other,-p]]);
      }
    }
    return null;
  }
  function derivative(p,variable){
    const result=new Map();
    for(const [k,v] of p){
      const n=variable===stride?Math.floor(k/stride):k%stride;
      if(n)put(result,k-variable,v*BigInt(n));
    }
    return result;
  }
  function squareFreePart(p){
    if(!p.size)return p;
    return normal(primitiveZ(divide(p,gcd(p,derivative(p,stride)))));
  }
  function squareFreeFactors(p){
    const factors=[];
    if(!p.size)return {scalar:0n,coefficient:unit(),factors};
    const scalar=integerContent(p)*(leadingCoefficient(p)<0n?-1n:1n);
    const normalized=rescale(p,scalar),coefficient=content(normalized);
    const main=divide(normalized,coefficient);
    let repeated=gcd(main,derivative(main,stride)),remaining=divide(main,repeated);
    // At each pass remove the factors occurring at least once more.
    for(let multiplicity=1;!isConstant(remaining);multiplicity++){
      const higher=gcd(remaining,repeated),factor=divide(remaining,higher);
      if(!isConstant(factor))factors.push([factor,multiplicity]);
      remaining=higher;
      repeated=divide(repeated,higher);
    }
    return {scalar,coefficient,factors};
  }
  function quadraticFactor(p){
    const [c,b,a]=[0,1,2].map(i=>xCoefficient(p,i));
    const root=squareRoot(difference(multiply(b,b),multiply(literal(4n),multiply(a,c))));
    if(!root)return null;
    return normal(primitiveZ(primitiveX(add(multiply(literal(2n),a,stride),difference(b,root)))));
  }
  function sparsePowerFactor(coefficients,variable){
    const step=Number([...coefficients.keys()].reduce((a,k)=>integerGcd(a,BigInt(k)),0n));
    if(step>1){
      const compressed=new Map([...coefficients].map(([k,v])=>[k/step,v]));
      const linear=linearFactor(compressed,1);
      if(linear)return new Map([...linear].map(([k,v])=>[k*step*variable,v]));
    }
    // A monic even quartic can also split into two conjugate quadratics
    // even when it has no rational root in either t or t = x**2.
    if(lead(coefficients)===4&&coefficients.get(4)===1n&&![...coefficients.keys()].some(k=>k%2)){
      const constant=integerSquareRoot(coefficients.get(0)??0n);
      if(constant!==null)for(const b of [constant,-constant]){
        const a=integerSquareRoot(2n*b-(coefficients.get(2)??0n));
        if(a!==null)return new Map([[2*variable,1n],...(a?[[variable,a]]:[]),...(b?[[0,b]]:[])]);
      }
    }
    return null;
  }
  function factor(p){
    if(!p.size||isConstant(p))return [p];
    const coefficient=integerContent(p)*(p.get(lead(p))<0n?-1n:1n);
    const result=[];
    if(coefficient!==1n)result.push(literal(coefficient));
    function split(p){
      if(isConstant(p)){if(p.get(0)!==1n)result.push(p);return;}
      const yContent=content(p);
      if(xDegree(p)>0&&!isConstant(yContent)){
        split(yContent);
        split(divide(p,yContent));
        return;
      }
      const x=xDegree(p);
      const isUnivariateX=[...p.keys()].every(k=>k%stride===0);
      const degree=x||lead(p);
      const variable=x?stride:1;
      if(degree<=1){result.push(p);return;}
      let candidate;
      if(x===2)candidate=quadraticFactor(p);
      if(x===0&&degree===2){
        const linear=quadraticFactor(transpose(p));
        if(linear)candidate=transpose(linear);
      }
      if(!candidate&&x&&!isUnivariateX){
        const swapped=transpose(p),xContent=content(swapped);
        if(!isConstant(xContent))candidate=transpose(xContent);
        else if(xDegree(swapped)===2){
          const factor=quadraticFactor(swapped);
          if(factor)candidate=normal(transpose(factor));
        }
      }
      if(!candidate){
        const d=derivative(p,variable);
        const repeated=x?gcd(p,d):gcdZy(p,d);
        if(!isConstant(repeated))candidate=repeated;
      }
      if(!candidate){
        const total=new Set([...p.keys()].map(k=>exponents(k).reduce((a,b)=>a+b)));
        const homogeneous=x&&!isUnivariateX&&total.size===1;
        if(!x||isUnivariateX||homogeneous){
          const coefficients=new Map([...p].map(([k,v])=>[x?exponents(k)[0]:k,v]));
          candidate=linearFactor(coefficients,variable,homogeneous?1:0);
          if(!candidate&&!homogeneous)candidate=sparsePowerFactor(coefficients,variable);
        }
      }
      if(candidate&&!isConstant(candidate)&&lead(candidate)!==lead(p)){
        split(candidate);
        split(divide(p,candidate));
      }else result.push(p);
    }
    split(rescale(p,coefficient));
    return result;
  }
  return {
    literal,
    variable:index=>new Map([[index===0?stride:1,1n]]),
    monomialKey:(x,y=0)=>x*stride+y,
    differentiate:(p,index)=>derivative(p,index===0?stride:1),
    exponents,
    constantTerm:poly=>poly.size===1?poly.get(0):undefined,
    add,multiply,power,divide,cancel,factor,quotientRemainder,recursiveDivision,pseudoDivision,coefficientRows,
    integerPolynomialGcd,leadingCoefficient,rationalPolynomial,rationalCoefficientRing,squareFreePart,squareFreeFactors,compose,decompose,
    cancelCoefficientFraction,extendedGcd,partialFractions,integerContent,coefficientContent:content,
  };
}
