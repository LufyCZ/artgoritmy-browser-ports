export const f = Math.fround;
export function int(v) { return Number.isNaN(v) ? 0 : v >= 2147483647 ? 2147483647 : v <= -2147483648 ? -2147483648 : (Math.trunc(v)|0); }
export function div(a,b) { if (b === 0) throw new Error('java.lang.ArithmeticException: / by zero'); return Math.trunc(a/b)|0; }
// Java 8 Integer.parseInt uses the original runtime's decimal digits, not newer BMP ranges.
const digitStarts=[0x30,0x660,0x6f0,0x7c0,0x966,0x9e6,0xa66,0xae6,0xb66,0xbe6,0xc66,0xce6,0xd66,0xe50,0xed0,0xf20,0x1040,0x1090,0x17e0,0x1810,0x1946,0x19d0,0x1a80,0x1a90,0x1b50,0x1bb0,0x1c40,0x1c50,0xa620,0xa8d0,0xa900,0xa9d0,0xaa50,0xabf0,0xff10];
export function parseIntJava(s) {
  const error=()=>{throw new Error('java.lang.NumberFormatException: For input string: "'+s+'"');};
  let i=0,sign=1,value=0;if(s[0]==='-'||s[0]==='+'){sign=s[0]==='-'?-1:1;i++;}if(i===s.length)error();
  for(;i<s.length;i++){const c=s.charCodeAt(i),start=digitStarts.find(start=>c>=start&&c<=start+9);if(start===undefined)error();value=value*10+(c-start);if(value>(sign<0?2147483648:2147483647))error();}
  return (sign*value)|0;
}
let seedUniquifier = 8682522807148012n;
export class Random {
  constructor(seed) {
    if (seed === undefined) {
      seedUniquifier = BigInt.asIntN(64, seedUniquifier * 181783497276652981n);
      seed = seedUniquifier ^ BigInt(Math.trunc((globalThis.performance?.timeOrigin ?? Date.now())*1e6 + (globalThis.performance?.now() ?? 0)*1e6));
    }
    this.seed = (BigInt(seed)^0x5deece66dn)&((1n<<48n)-1n);
  }
  next(bits) { this.seed=(this.seed*0x5deece66dn+11n)&((1n<<48n)-1n); return Number(this.seed>>BigInt(48-bits)); }
  nextInt(bound) {
    if (bound === undefined) return this.next(32)|0;
    if (bound<=0) throw new Error('java.lang.IllegalArgumentException: bound must be positive');
    if ((bound&-bound)===bound) return Number(BigInt(bound)*BigInt(this.next(31))>>31n);
    let bits,val; do { bits=this.next(31); val=bits%bound; } while (((bits-val+(bound-1))|0)<0); return val;
  }
  nextFloat() { return f(this.next(24)/16777216); }
  nextDouble() { return (this.next(26)*134217728+this.next(27))/9007199254740992; }
}
export function HSBtoRGB(hue,saturation,brightness) {
  hue=f(hue); saturation=f(saturation); brightness=f(brightness);
  let r=0,g=0,b=0;
  if (saturation===0) r=g=b=int(f(f(brightness*255)+0.5));
  else {
    const h=f(f(hue-f(Math.floor(hue)))*6), frac=f(h-f(Math.floor(h)));
    const p=f(brightness*f(1-saturation)), q=f(brightness*f(1-f(saturation*frac))), t=f(brightness*f(1-f(saturation*f(1-frac))));
    const v=brightness;
    let rgb;
    switch(int(h)) {case 0:rgb=[v,t,p];break;case 1:rgb=[q,v,p];break;case 2:rgb=[p,v,t];break;case 3:rgb=[p,q,v];break;case 4:rgb=[t,p,v];break;case 5:rgb=[v,p,q];break;default:rgb=[0,0,0];}
    [r,g,b]=rgb.map(c=>int(f(f(c*255)+0.5)));
  }
  return (0xff000000|(r<<16)|(g<<8)|b)|0;
}
export const opaque = c => (c|0xff000000)|0;
export const hex = c => '#'+(c&0xffffff).toString(16).padStart(6,'0');
export const css = c => `rgba(${(c>>>16)&255},${(c>>>8)&255},${c&255},${(c>>>24)/255})`;
