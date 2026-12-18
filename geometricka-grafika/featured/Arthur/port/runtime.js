// Borland RTL / Win32 values used by the original source.
export class BorlandRandom {
  constructor(seed=0){this.seed=seed>>>0;}
  // Arthur's linked Borland srand advances once before returning (0x503330).
  srand(seed){this.seed=seed>>>0;this.rand();}
  rand(){this.seed=(Math.imul(this.seed,22695477)+1)>>>0;return (this.seed>>>16)&32767;}
}
export const runtime={terminaly:[],texty:[],time:()=>Math.floor(Date.now()/1000)>>>0,format:(_pattern,n)=>Number(n).toFixed(4).replace(/\.?0+$/,'')};
export const ref=(get,set)=>({get value(){return get();},set value(v){set(v);}});
export const setChar=(s,i,v)=>s.slice(0,i)+String.fromCharCode(v)+s.slice(i+1);
export const eraseString=(s,i,n)=>s.slice(0,i)+s.slice(i+n);
export function atChar(s,i){if(i<0||i>=s.length)throw Error('basic_string::at');return s.charCodeAt(i);}
const classes={};
export const register=(name,cls)=>classes[name]=cls;
export function copy(v){
 if(v===null||typeof v!=='object')return v;
 if(v instanceof CppVector){let a=vec(v.kind);for(const x of v)a.push(copy(x));return a;}
 if(v instanceof Uint8Array)return v.slice();
 if(Array.isArray(v))return v.map(copy);
 const a=Object.create(Object.getPrototypeOf(v));for(const k of Object.keys(v))a[k]=copy(v[k]);return a;
}
function initial(kind){if(kind.startsWith('vector:'))return vec(kind.slice(7));if(kind.startsWith('arr:'))return vec(kind.slice(4));if(kind==='string')return '';return classes[kind]?new classes[kind]():0;}
function converted(kind,v){if(kind==='byte'||kind==='char')return v&255;if(kind==='int')return v|0;if(kind==='uint')return v>>>0;if(kind==='bool')return Boolean(v);return v;}
export class CppVector extends Array {
 static get [Symbol.species](){return Array;}
 constructor(kind){super();Object.defineProperty(this,'kind',{value:kind});return new Proxy(this,{set:(a,k,v)=>{a[k]=/^\d+$/.test(String(k))?converted(kind,v):v;return true;}});}
 size(){return this.length;} clear(){this.length=0;} reserve(){} begin(){return 0;} end(){return this.length;}
 front(){if(!this.length)throw Error('Access violation');return this[0];} back(){if(!this.length)throw Error('Access violation');return this[this.length-1];}
 push_back(v){this.push(copy(converted(this.kind,v)));} push_front(v){this.unshift(copy(converted(this.kind,v)));} pop_back(){this.pop();} pop_front(){this.shift();}
 resize(n,v){if(n<0||n>0x7fffffff)throw Error('Out of memory.');if(n<this.length)this.length=n;while(this.length<n)this.push(copy(v===undefined?initial(this.kind):converted(this.kind,v)));}
 assign(n,v){this.clear();this.resize(n,v);} erase(i,n){this.splice(i,n===undefined?1:n-i);}
 insert(i,v,end){if(end===undefined)this.splice(i,0,copy(v));else throw Error('Invalid vector iterator');}
}
export const vec=kind=>new CppVector(kind);
export const vecOf=(kind,a)=>{const v=vec(kind);for(const x of a)v.push_back(x);return v;};
export function arrayOf(kind,dims){let v=vec(dims.length>1?'arr:'+kind:kind);for(let i=0;i<dims[0];i++)v.push(dims.length>1?arrayOf(kind,dims.slice(1)):initial(kind));return v;}
export function ptr(a,offset){return new Proxy(a,{get:(t,k)=>/^\d+$/.test(String(k))?t[Number(k)+offset]:t[k],set:(t,k,v)=>{t[/^\d+$/.test(String(k))?Number(k)+offset:k]=v;return true;}});}
export class CppMap {
 constructor(){this.data=new Map();return new Proxy(this,{get:(t,k)=>{if(k in t){let v=t[k];return typeof v==='function'?v.bind(t):v;}if(!t.data.has(k))t.data.set(k,0);return t.data.get(k);},set:(t,k,v)=>{t.data.set(k,v);return true;}});}
 keys(){return [...this.data.keys()].sort();} begin(){return 0;} end(){return this.data.size;} size(){return this.data.size;}
 find(k){let i=this.keys().indexOf(k);return i<0?this.end():i;} valueAt(i){return this.data.get(this.keys()[i]);}
}
export function uniqueVector(a){let n=0;for(let i=0;i<a.length;i++)if(i===0||a[i]!==a[n-1])a[n++]=a[i];return n;}
