export function qRound(n) {
  if(n>=0)return Math.trunc(n+.5);
  // Qt 4.8 rounds exact negative half-integers toward positive infinity.
  const lower=Math.trunc(n-1);
  return lower+Math.trunc(n-lower+.5);
}
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const clone = value => structuredClone(value);
export class Random {
  constructor(seed = Math.floor(Date.now()/1000)) { this.seed = seed >>> 0; }
  qrand() { this.seed = (Math.imul(this.seed,214013)+2531011) >>> 0; return (this.seed >>> 16) & 32767; }
  r(min,max) { return min === max ? min : (this.qrand() % ((max-min)|0) + min)|0; }
}
export class Signals {
  constructor() { this.listeners = new Map(); }
  on(name, fn) { if (!this.listeners.has(name)) this.listeners.set(name,[]); this.listeners.get(name).push(fn); }
  emit(name, ...args) { for (const fn of this.listeners.get(name)||[]) fn(...args); }
}
export function shouldInvertForeground(c) {
  const light=qRound((Math.min(...c.slice(0,3))+Math.max(...c.slice(0,3)))/2);
  return ((light-(light>>>8)+128)>>>8)<128 || (c[0]===0&&c[1]===0&&c[2]===65535&&c[3]===65535);
}

export function sumError(a,b,sum){
  const tail=sum-a;
  return (a-(sum-tail))+(b-tail);
}
export function productError(a,b,product){
  const split=134217729;
  const aa=split*a,bb=split*b,ah=aa-(aa-a),bh=bb-(bb-b);
  const al=a-ah,bl=b-bh;
  return ((ah*bh-product)+ah*bl+al*bh)+al*bl;
}
