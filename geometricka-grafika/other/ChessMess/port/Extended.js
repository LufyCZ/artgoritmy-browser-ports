// x87 Extended: round every arithmetic result to a 64-bit significand (nearest, ties to even).
function nearest(n,d) {const q=n/d,r=n%d;return q+(r*2n>d||(r*2n===d&&(q&1n))?1n:0n);}
function binary(n,d=1n,exponent=0) {
  if(!d)throw Error('Invalid floating point operation');
  if(!n)return {n:0n,e:0};
  const sign=(n<0n)!==(d<0n)?-1n:1n;n=n<0n?-n:n;d=d<0n?-d:d;
  let log=n.toString(2).length-d.toString(2).length;
  if(log>=0?n<(d<<BigInt(log)):(n<<BigInt(-log))<d)log--;
  let shift=63-log,q=shift>=0?nearest(n<<BigInt(shift),d):nearest(n,d<<BigInt(-shift));
  if(q===1n<<64n){q>>=1n;shift--;}
  return {n:q*sign,e:exponent-shift};
}
export function ext(value) {
  if(typeof value==='object'&&value!==null&&'n' in value)return value;
  if(typeof value==='bigint')return binary(value);
  const match=String(value).match(/^([+-]?)(\d+)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/);
  if(!match)throw Error('Invalid floating point operation');
  const n=BigInt(match[2]+(match[3]||''))*(match[1]==='-'?-1n:1n),power=+(match[4]||0)-(match[3]||'').length;
  return power>=0?binary(n*10n**BigInt(power)):binary(n,10n**BigInt(-power));
}
export function realOp(op,a,b) {
  a=ext(a);b=ext(b);
  if(op==='*')return binary(a.n*b.n,1n,a.e+b.e);
  if(op==='/')return binary(a.n,b.n,a.e-b.e);
  const e=Math.min(a.e,b.e),an=a.n<<BigInt(a.e-e),bn=b.n<<BigInt(b.e-e);
  return binary(op==='+'?an+bn:an-bn,1n,e);
}
export function extCompare(a,b) {
  a=ext(a);b=ext(b);const e=Math.min(a.e,b.e),an=a.n<<BigInt(a.e-e),bn=b.n<<BigInt(b.e-e);
  return an<bn?-1:an>bn?1:0;
}
export function extInteger(value,round=false) {
  const a=ext(value);if(a.e>=0)return Number(a.n<<BigInt(a.e));
  const sign=a.n<0n?-1n:1n,n=a.n*sign,d=1n<<BigInt(-a.e);
  return Number((round?nearest(n,d):n/d)*sign);
}
