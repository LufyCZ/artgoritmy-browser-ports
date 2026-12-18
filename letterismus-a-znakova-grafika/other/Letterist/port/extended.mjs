// Finite x87 Extended operations, with the default 64-bit significand and ties-to-even.
const bits=n=>n.toString(2).length;
function quotient(n,d){const q=n/d,r=n%d;return r*2n<d?q:r*2n>d?q+1n:(q&1n)?q+1n:q;}
export class Extended {
  constructor(m,e=0){this.m=m;this.e=e;}
  static rational(n,d=1n,shift=0){
    if(d===0n)throw Error('Division by zero');if(n===0n)return new Extended(0n);
    const negative=(n<0n)!==(d<0n);n=n<0n?-n:n;d=d<0n?-d:d;
    let log=bits(n)-bits(d);if(log>=0?n<(d<<BigInt(log)):(n<<BigInt(-log))<d)log--;
    const scale=63-log;let m=scale>=0?quotient(n<<BigInt(scale),d):quotient(n,d<<BigInt(-scale)),e=log-63+shift;
    if(m===1n<<64n){m>>=1n;e++;}return new Extended(negative?-m:m,e);
  }
  static integer(n){return Extended.rational(BigInt(n));}
  static double(n){
    if(!Number.isFinite(n))throw Error('Invalid floating point operation');
    const v=new DataView(new ArrayBuffer(8));v.setFloat64(0,n,false);const b=v.getBigUint64(0,false),exp=Number(b>>52n&2047n),fraction=b&((1n<<52n)-1n),m=exp?fraction+(1n<<52n):fraction;
    return Extended.rational(b>>63n?-m:m,1n,exp?exp-1023-52:-1074);
  }
  add(b){const e=Math.min(this.e,b.e);return Extended.rational((this.m<<BigInt(this.e-e))+(b.m<<BigInt(b.e-e)),1n,e);}
  sub(b){return this.add(new Extended(-b.m,b.e));}
  mul(b){return Extended.rational(this.m*b.m,1n,this.e+b.e);}
  div(b){return Extended.rational(this.m,b.m,this.e-b.e);}
  compare(b){const e=Math.min(this.e,b.e),a=this.m<<BigInt(this.e-e),c=b.m<<BigInt(b.e-e);return a<c?-1:a>c?1:0;}
  round(){const neg=this.m<0n,m=neg?-this.m:this.m,n=this.e>=0?m<<BigInt(this.e):quotient(m,1n<<BigInt(-this.e));return Number(neg?-n:n);}
  toDouble(){return Number(this.m)*2**this.e;}
}
export function ratioRound(n,percent){return Extended.integer(n).mul(Extended.integer(percent).div(Extended.integer(100))).round();}
export function blendDouble(a,b,weight){const w=Extended.double(weight);return Extended.integer(a).mul(w).add(Extended.integer(b).mul(Extended.integer(1).sub(w))).round();}
