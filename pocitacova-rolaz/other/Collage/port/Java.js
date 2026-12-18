export const f = Math.fround;
export function jint(x) { return Number.isNaN(x) ? 0 : x >= 2147483647 ? 2147483647 : x <= -2147483648 ? -2147483648 : (Math.trunc(x)||0); }
export function parseIntJava(s) {
  if (!/^[+-]?\d+$/.test(s) || Number(s) < -2147483648 || Number(s) > 2147483647) throw Error(`For input string: "${s}"`);
  return Number(s)||0;
}
export function parseFloatJava(input) {
  const raw=input, s=input.replace(/^[\x00-\x20]+|[\x00-\x20]+$/g,'');
  if(/^[+-]?(?:NaN|Infinity)$/.test(s))return Number(s.replace(/^\+/,'').replace(/^-NaN$/,'NaN'));
  const hex=/^([+-]?)0[xX]([0-9a-fA-F]+\.?[0-9a-fA-F]*|\.[0-9a-fA-F]+)[pP]([+-]?\d+)[fFdD]?$/.exec(s);
  const dec=/^([+-]?)(\d+\.?\d*|\.\d+)(?:[eE]([+-]?\d+))?[fFdD]?$/.exec(s),m=hex||dec;
  if(!m)throw Error(`For input string: "${raw}"`);
  const sign=m[1]==='-'?-1:1,frac=(m[2].split('.')[1]||'').length,digits=m[2].replace('.','').replace(/^0+/,'');
  if(!digits)return sign*0;
  const exponent=Number(m[3]||0)-(hex?frac*4:frac),magnitude=hex?digits.length*4+exponent:digits.length+exponent;
  if(magnitude>200)return sign*Infinity;if(magnitude< -200)return sign*0;
  let n=BigInt((hex?'0x':'')+digits),d=1n;
  if(exponent>=0)n*=BigInt(hex?2:10)**BigInt(exponent);else d=BigInt(hex?2:10)**BigInt(-exponent);
  let e=n.toString(2).length-d.toString(2).length;
  if(e>=0?n<d*(1n<<BigInt(e)):n*(1n<<BigInt(-e))<d)e--;
  if(e>127)return sign*Infinity;if(e< -150)return sign*0;
  const power=Math.max(e-23,-149);
  if(power>=0)d<<=BigInt(power);else n<<=BigInt(-power);
  let q=n/d;const rem=n%d;
  if(rem*2n>d||(rem*2n===d&&(q&1n)))q++;
  return f(sign*Number(q)*2**power);
}
export function floatString(x) {
  if(!Number.isFinite(x))return String(x);
  if(Object.is(x,-0))return '-0.0';
  const scientific=Math.abs(x)>=1e7||(x!==0&&Math.abs(x)<.001);
  for(let n=scientific?2:1;n<=9;n++){
    const s=Number(x.toPrecision(n)).toString();
    if(parseFloatJava(s)===x){
      if(scientific){const [mantissa,exponent]=Number(s).toExponential().split('e');return (mantissa.includes('.')?mantissa:mantissa+'.0')+'E'+Number(exponent);}
      return s.includes('.')?s:s+'.0';
    }
  }
  return String(x);
}

export class Random {
  static uniquifier = 8682522807148012n;
  constructor(seed) {
    if (seed === undefined) { Random.uniquifier = BigInt.asIntN(64, Random.uniquifier * 181783497276652981n); seed = Random.uniquifier ^ BigInt(Date.now()) * 1000000n; }
    this.seed = (BigInt(seed) ^ 0x5deece66dn) & ((1n << 48n) - 1n);
  }
  next(bits) { this.seed = (this.seed * 0x5deece66dn + 11n) & ((1n << 48n) - 1n); return Number(this.seed >> BigInt(48 - bits)); }
  nextInt(bound) {
    if (bound === undefined) return this.next(32) | 0;
    if (bound <= 0) throw Error('bound must be positive');
    if ((bound & -bound) === bound) return Math.floor(bound * this.next(31) / 2147483648);
    let bits, val;
    do { bits = this.next(31); val = bits % bound; } while (((bits - val + bound - 1) | 0) < 0);
    return val;
  }
  nextFloat() { return this.next(24) / 16777216; }
  nextDouble() { return (this.next(26) * 134217728 + this.next(27)) / 9007199254740992; }
}
// JDK 5/6 HashMap bucket order (the application's source target is Java 5).
export function hashKeys(keys,clones=0) {
  let table = Array.from({length:16}, () => []), size = 0;
  const hash = s => { let h = 0; for (let i=0;i<s.length;i++) h = (Math.imul(31,h)+s.charCodeAt(i))|0; h ^= (h>>>20)^(h>>>12); return h^(h>>>7)^(h>>>4); };
  for (const key of keys) {
    table[hash(key)&(table.length-1)].unshift(key);
    if (size++ >= table.length*.75) {
      const t = Array.from({length:table.length*2},()=>[]);
      for (const bucket of table) for (const k of bucket) t[hash(k)&(t.length-1)].unshift(k);
      table = t;
    }
  }
  for(let i=0;i<clones;i++)for(const bucket of table)bucket.reverse();
  return table.flat();
}
// Java 8's normal buckets preserve insertion order for colliding keys.
export function hashKeys8(keys, clone = false) {
  let capacity=16;
  while(keys.length>capacity*.75)capacity*=2;
  const bucket=key=>{
    let h=0;
    for(let i=0;i<key.length;i++)h=(Math.imul(31,h)+key.charCodeAt(i))|0;
    return h^(h>>>16);
  };
  const mask=capacity-1;
  const ordered=[...keys].sort((a,b)=>(bucket(a)&mask)-(bucket(b)&mask));
  if(!clone)return ordered;
  // HashMap.clone() allocates a new table from the entry count.
  let clonedCapacity=1;
  const size=Math.trunc(keys.length/.75+1);
  while(clonedCapacity<size)clonedCapacity*=2;
  const clonedMask=clonedCapacity-1;
  return ordered.sort((a,b)=>(bucket(a)&clonedMask)-(bucket(b)&clonedMask));
}
export function RGBtoHSB(r,g,b) {
  const max=Math.max(r,g,b),min=Math.min(r,g,b),brightness=f(max/255),saturation=max ? f((max-min)/max) : 0;
  let hue=0;
  if (saturation!==0) {
    const rc=f((max-r)/(max-min)),gc=f((max-g)/(max-min)),bc=f((max-b)/(max-min));
    hue=r===max?f(bc-gc):g===max?f(f(2+rc)-bc):f(f(4+gc)-rc);
    hue=f(hue/6); if(hue<0)hue=f(hue+1);
  }
  return [hue,saturation,brightness];
}
export function HSBtoRGB(h,s,b) {
  h=f(h);s=f(s);b=f(b);
  if(s===0) { const v=jint(f(f(b*255)+.5)); return [v,v,v]; }
  const hh=f(f(h-Math.floor(h))*6), frac=f(hh-Math.floor(hh));
  const p=f(b*f(1-s)),q=f(b*f(1-f(s*frac))),t=f(b*f(1-f(s*f(1-frac))));
  const vals=[[b,t,p],[q,b,p],[p,b,t],[p,q,b],[t,p,b],[b,p,q]][jint(hh)];
  return vals.map(v=>jint(f(f(v*255)+.5)));
}
export function colorCheck(c) { if(c.some(v=>v<0||v>255)) throw Error('Color parameter outside of expected range:' + (c[0]<0||c[0]>255?' Red':'') + (c[1]<0||c[1]>255?' Green':'') + (c[2]<0||c[2]>255?' Blue':'')); return c; }
