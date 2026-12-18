export const I = v => Number.isFinite(v) && v >= -2147483648 && v < 2147483648 ? Math.trunc(v) | 0 : -2147483648;
export const U = v => Math.trunc(v) >>> 0;
export const B = v => Math.trunc(v) & 255;
export const F = Math.fround;
export const FXREDVAL = c => c & 255;
export const FXGREENVAL = c => (c >>> 8) & 255;
export const FXBLUEVAL = c => (c >>> 16) & 255;
export const FXRGB = (r,g,b) => ((B(r) | (B(g) << 8) | (B(b) << 16) | 0xff000000) >>> 0);
export const FXMIN = (a,b) => a < b ? a : b;
export const FXMAX = (a,b) => a > b ? a : b;
export const FXCLAMP = (lo,a,hi) => a < lo ? lo : a > hi ? hi : a;
export const BORDERS = (lo,cut,hi,a) => a < cut ? lo : hi;
export const BINTHRESH = (lo,cut,hi,a) => a < cut ? a < lo ? a : lo : a < hi ? hi : a;
export const ROUND_MATH = 0, ID_SAME = 1, PI = Math.PI;
export const BLACK_COLOR = FXRGB(0,0,0), WHITE_COLOR = FXRGB(255,255,255);
export function roundInt(v,t=0) {
  if (t === 0) return v - I(v) < .5 ? I(v) : (I(v) + 1) | 0;
  return I(t === 1 ? Math.floor(v) : t === 2 ? Math.ceil(v) : v);
}
export function roundNumber(number,d,m) {
  let result='', comma=false;
  for (const c of fixedNumber(number,d)) {
    if (c === '.') comma=true;
    if (comma && m < 1) break;
    if (c !== '.') m--;
    result+=c;
  }
  return result;
}
export function fixedNumber(number,d) {
  if(!Number.isFinite(number))return String(number);
  const buffer=new ArrayBuffer(8),view=new DataView(buffer);view.setFloat64(0,Math.abs(number));
  const bits=view.getBigUint64(0),exp=Number(bits>>52n&2047n),mantissa=(bits&0xfffffffffffffn)|(exp?0x10000000000000n:0n),power=(exp||1)-1023-52;
  let numerator=mantissa*10n**BigInt(d),denominator=1n;
  if(power>=0)numerator<<=BigInt(power);else denominator<<=BigInt(-power);
  let q=numerator/denominator;const remainder=numerator%denominator;
  if(remainder*2n>denominator||(remainder*2n===denominator&&(q&1n)))q++;
  let result=q.toString().padStart(d+1,'0');if(d)result=result.slice(0,-d)+'.'+result.slice(-d);
  return (number<0||Object.is(number,-0)?'-':'')+result;
}
export const extensions = ['gif','bmp','png','jpg','tga','tif','xpm','pcx','rgb','ico'];
export const getExtension = t => extensions[t] || '';
export const extension = name => (name.match(/\.([^./\\]+)$/)?.[1] || '').toLowerCase();
export const getExtensionType = name => Math.max(0,extensions.indexOf(extension(name).replace('jpeg','jpg').replace('tiff','tif')));
export const addExtension = (name,type) => extension(name) ? name : name+'.'+getExtension(type);
export function allocationError(n) { throw new Error("Could'n alocate enough memory for 'Ranom transformation'!\nNeeded memory: "+n*4+' kB'); }
export function allocatePixels(n) {
  let data;
  try { data = new Uint32Array(n); } catch { allocationError(n); }
  // C++ invalid memory reads have no defined pixel value; surface the fault instead of fabricating black.
  return new Proxy(data, {
    get(target,key) {
      if (typeof key === 'string' && /^-?\d+$/.test(key)) {
        if (+key < 0 || +key >= target.length) throw new Error('Access violation: pixel index '+key+' outside image buffer ('+target.length+' pixels).');
        return target[key];
      }
      const v=Reflect.get(target,key,target); return typeof v === 'function' ? v.bind(target) : v;
    },
    set(target,key,value) {
      if (typeof key === 'string' && /^-?\d+$/.test(key) && (+key < 0 || +key >= target.length)) throw new Error('Access violation: pixel index '+key+' outside image buffer ('+target.length+' pixels).');
      return Reflect.set(target,key,value,target);
    }
  });
}
export class MSVCRTRandom {
  constructor(seed=1) { this.state=seed>>>0; }
  next() { this.state=(Math.imul(this.state,214013)+2531011)>>>0;return (this.state>>>16)&32767; }
}
