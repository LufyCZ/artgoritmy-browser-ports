// Newran 3 routines recovered by static inspection of the supplied PE executable.
// See _work/test/Grandphics/newran-native.md for addresses and constants.
import { MSVCRTRandom } from './functions.js';
export class MT {
  constructor(seed) {
    this.mt=new Uint32Array(624);this.index=624;this.mt[0]=Math.trunc(seed*4294967296)>>>0;
    for(let i=1;i<624;i++) this.mt[i]=(Math.imul(1812433253,this.mt[i-1]^(this.mt[i-1]>>>30))+i)>>>0;
  }
  nextInt() {
    if(this.index>=624) {
      for(let i=0;i<624;i++) {const y=(this.mt[i]&0x80000000)|(this.mt[(i+1)%624]&0x7fffffff);this.mt[i]=this.mt[(i+397)%624]^(y>>>1)^((y&1)?0x9908b0df:0);}
      this.index=0;
    }
    let y=this.mt[this.index++];y^=y>>>11;y^=(y<<7)&0x9d2c5680;y^=(y<<15)&0xefc60000;y^=y>>>18;return y>>>0;
  }
  next() { return (this.nextInt()+.5)/4294967296; }
}
const initial = new MSVCRTRandom(Math.floor(Date.now()/1000));
export const urng = new MT(initial.next()/32768);
const fail=message=>{throw new Error('Newran: '+message);};
const illegal=()=>fail('illegal parameters');
// 0x496620: Newran's six-coefficient log-gamma, including its rounded constants.
export function lnGamma(z) {
  if(z<1){const x=(1-z)*3.14159265359;return Math.log(x/Math.sin(x))-lnGamma(2-z);}
  let x=z-1,y=x,t=x+5.5;
  t-= (x+.5)*Math.log(t);
  let sum=1;
  for(const c of [76.18009173,-86.50532033,24.01409822,-1.231739516,.00120858003,-.00000536382])sum+=c/++y;
  return Math.log(sum*2.50662827465)-t;
}
const expDensity=x=>x<0||x>40?0:Math.exp(-x);
const normalDensity=x=>Math.abs(x)>8?0:.39894228*Math.exp(-.5*x*x);
const cauchyDensity=x=>Math.abs(x)>1e15?0:.31830988618/(1+x*x);
const densityExp=x=>x< -40?0:Math.exp(x);
// 0x494560 / 0x494890: equal-area rectangles, not inverse-CDF or Box–Muller.
function table(density,symmetric=false,mode) {
  const x=[],y=[];
  let v=mode??0,i=0;
  const area=mode===undefined?(symmetric?.01:.02):.01;
  for(;i<(mode===undefined?60:120);i++){
    x[i]=v;y[i]=density(v);
    if(y[i]<=0)break;
    v+=area/y[i];
  }
  if(i===(mode===undefined?60:120))fail(mode===undefined?'area too large':'area too large (a)');
  if(mode===undefined){if(i<50)fail('area too small');return {x,y,n:symmetric?2*i:i,symmetric,density};}
  const lastRight=i-1;
  x[120]=v;y[120]=0;
  v=mode;
  for(;i<120;i++){
    x[i]=v;y[i]=density(v);
    if(y[i]<=0)break;
    v-=area/y[i];
  }
  if(i===120)fail('area too large (b)');
  if(i<100)fail('area too small');
  return {x,y,n:i,lastRight,symmetric,density};
}
function draw(t,rng) {
  for(;;){
    let u=rng.next(),sign=1;
    if(t.symmetric&&u>.5){u=1-u;sign=-1;}
    const i=Math.trunc(u*t.n),j=i===t.lastRight?120:i+1;
    const x=t.x[i]+(t.x[j]-t.x[i])*rng.next(),y=t.y[i]*rng.next();
    if(y<t.y[j]||t.density(x)>y)return x*sign;
  }
}
// 0x496260: Newran's alias construction resolves equal residuals from the end.
function discrete(probabilities,rng) {
  const n=probabilities.length,used=Array(n).fill(0),threshold=Array(n).fill(0),alias=Array(n).fill(-1);
  for(let k=0;k<n;k++){
    let low=-1,high=-1,min=1,max=-1;
    for(let i=0;i<n;i++)if(alias[i]<0){const r=probabilities[i]-used[i];if(max<=r){max=r;high=i;}if(min>=r){min=r;low=i;}}
    if(low<0||high<0)fail('method fails');
    alias[low]=high;
    const deficit=1/n-min;
    used[high]+=deficit;threshold[low]=deficit*n;
    if(threshold[low]>1.00001||threshold[low]<-.00001)fail("probs don't add to 1 (a)");
    if(k===n-1&&threshold[low]>.00001)fail("probs don't add to 1 (b)");
  }
  const i=Math.trunc(rng.next()*n);
  return rng.next()<threshold[i]?alias[i]:i;
}
function gamma(shape,rng) {
  if(!(shape>=0))return illegal();
  if(shape===1)return draw(table(expDensity),rng);
  const lg=lnGamma(shape);
  if(shape>1)return draw(table(x=>x<=0?0:densityExp((shape-1)*Math.log(x)-x-lg),false,shape-1),rng);
  const power=1/shape,lg1=lnGamma(shape+1);
  return Math.pow(draw(table(x=>densityExp(-Math.pow(x,power)-lg1)),rng),power);
}
function normal(rng){return draw(table(normalDensity,true),rng);}
function chiNormal(noncentrality,rng){const x=normal(rng)+Math.sqrt(noncentrality);return x*x;}
export function sample(type,a,b,rng=urng) {
  switch(type) {
    case 0:return a;
    case 1:return rng.next();
    case 2:return draw(table(expDensity),rng);
    case 3:return draw(table(cauchyDensity,true),rng);
    case 4:return normal(rng);
    case 5:{
      const df=Math.trunc(a);
      if(!(df>0&&b>=0))return illegal();
      if(df===1)return chiNormal(b,rng);
      if(b===0)return 2*gamma(df/2,rng);
      if(df===2){const x=chiNormal(b/2,rng);return x+chiNormal(b/2,rng);}
      const x=2*gamma((df-1)/2,rng);
      return x+chiNormal(b,rng);
    }
    case 6:return gamma(a,rng);
    case 7:if(!(a>0))fail('illegal parameter');return Math.pow(rng.next(),-1/a);
    case 8:{
      if(!(a>=0&&Number.isFinite(a)))return illegal();
      if(a<=8){const p=[Math.exp(-a)];for(let i=1;i<40;i++)p[i]=a*p[i-1]/i;return discrete(p,rng);}
      const log=Math.log(a);
      return Math.floor(draw(table(x=>{if(x<0)return 0;const k=Math.floor(x);return densityExp(k*log-a-lnGamma(k+1));},false,a),rng));
    }
    case 9:{
      const n=Math.trunc(a);
      if(!(n>=0&&b>0&&b<1))return illegal();
      const q=1-b,lp=Math.log(b),lq=Math.log(q),lg=lnGamma(n+1);
      if(n>=40&&n*b>8)return Math.floor(draw(table(x=>{const k=Math.floor(x);return k<0||k>n?0:densityExp(lg-lnGamma(k+1)-lnGamma(n-k+1)+(n-k)*lq+k*lp);},false,(n+1)*b),rng));
      const p=Array(Math.min(n+1,40)).fill(0),k=Math.trunc(n*b);
      p[k]=Math.exp(lg-lnGamma(k+1)-lnGamma(n-k+1)+(n-k)*lq+k*lp);
      for(let i=k+1;i<p.length;i++)p[i]=(n-i+1)*p[i-1]*b/q/i;
      for(let i=k-1;i>=0;i--)p[i]=(i+1)*p[i+1]*q/b/(n-i);
      return discrete(p,rng);
    }
    case 10:{
      if(!(a>0&&b>0))return illegal();
      const p=1/(b+1),lp=Math.log(1-p),constant=a*Math.log(p)-lnGamma(a),mode=(a-1)*b;
      return Math.floor(draw(table(x=>{if(x<0)return 0;const k=Math.floor(x);return densityExp(lnGamma(k+a)+constant-lnGamma(k+1)+k*lp);},false,mode<1?0:mode),rng));
    }
    default:return illegal();
  }
}
export function mean(type,a,b) { return [a,.5,1,NaN,0,a+b,a,a>1?a/(a-1):Infinity,a,a*b,a*b][type]; }
