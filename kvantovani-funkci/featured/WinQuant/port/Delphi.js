import {EOverflow,randGaussianX87} from './X87.js';
export {EOverflow};
export class EUnderflow extends Error {constructor(){super('Floating point underflow');}}
export function Single(value) {
  const result=Math.fround(value);
  if(!Number.isFinite(result)&&!Number.isNaN(result))throw new EOverflow();
  return result;
}
export const DecimalSeparator=typeof navigator==='undefined'?'.':new Intl.NumberFormat(navigator.language).formatToParts(1.1).find(p=>p.type==='decimal').value;
export function FloatToStr(value) {
  if(value===0)return '0';
  const rounded=Number(value.toPrecision(15));
  const exponent=Math.floor(Math.log10(Math.abs(rounded)));
  const text=exponent < -4 || exponent >= 15 ? rounded.toExponential().replace(/e\+?/,'E') : String(rounded);
  return text.replace('.',DecimalSeparator);
}
export class EMathError extends Error {constructor(text='Invalid floating point operation'){super(text);}}
export function Round(x) {
  if(!Number.isFinite(x)||x>=9223372036854775808||x< -9223372036854775808)throw new EMathError();
  const n = Math.floor(x), r = x - n;
  return r < .5 ? n : r > .5 ? n + 1 : n % 2 === 0 ? n : n + 1;
}
export function Trunc(x) {
  if (!Number.isFinite(x) || x >= 9223372036854775808 || x < -9223372036854775808) throw new EMathError();
  return Math.trunc(x);
}
export function RGB(r,g,b) { return (r & 255) | ((g & 255) << 8) | ((b & 255) << 16); }
export function cssColor(c) { return '#'+[c&255,(c>>>8)&255,(c>>>16)&255].map(v=>v.toString(16).padStart(2,'0')).join(''); }
export function fromCSS(s) { return RGB(parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)); }
export class DelphiRandom {
  constructor(seed = 0) { this.RandSeed = seed | 0; }
  Random(n) {
    this.RandSeed = (Math.imul(this.RandSeed,134775813)+1)|0;
    const x=this.RandSeed>>>0;
    return n === undefined ? x/4294967296 : Number((BigInt(x)*BigInt(n>>>0))>>32n);
  }
  Randomize() { const now=new Date(); this.RandSeed=((now.getHours()*3600+now.getMinutes()*60+now.getSeconds())*1000+now.getMilliseconds())|0; }
  RandG(mean,stddev) {
    return randGaussianX87(this,mean,stddev);
  }
}
export const RNG = new DelphiRandom();
export class EReadError extends Error { constructor(){super('Stream read error');} }
const decoder=new TextDecoder('windows-1250');
const encMap=new Map(Array.from({length:256},(_,i)=>[decoder.decode(Uint8Array.of(i)),i]));
export function setShortString(buffer,value) {
  const length=Math.min(buffer.length-1,value.length);buffer[0]=length;
  for(let i=0;i<length;i++)buffer[i+1]=encMap.get(value[i])??63;
}
export function getShortString(buffer) { return decoder.decode(buffer.subarray(1,1+buffer[0])); }
export class Stream {
  constructor(bytes) { this.bytes=bytes || new Uint8Array(0);this.view=new DataView(this.bytes.buffer,this.bytes.byteOffset,this.bytes.byteLength);this.pos=0;this.output=[]; }
  read(n) { if(this.pos+n>this.bytes.length) throw new EReadError(); const b=this.bytes.slice(this.pos,this.pos+n);this.pos+=n;return b; }
  number(type) { const size=type==='u8'?1:4; if(this.pos+size>this.bytes.length) throw new EReadError();const v=type==='u8'?this.view.getUint8(this.pos):type==='i32'?this.view.getInt32(this.pos,true):this.view.getFloat32(this.pos,true);this.pos+=size;return v; }
  write(b) { this.output.push(...b); }
  put(type,v) { const b=new Uint8Array(type==='u8'?1:4),d=new DataView(b.buffer); if(type==='u8')d.setUint8(0,v);else if(type==='i32')d.setInt32(0,v,true);else d.setFloat32(0,v,true);this.write(b); }
  shortString(max,s) { if(s===undefined) {const b=this.read(max+1);return decoder.decode(b.slice(1,1+b[0]));}const b=new Uint8Array(max+1);b[0]=Math.min(max,s.length);for(let i=0;i<b[0];i++)b[i+1]=encMap.get(s[i])??63;this.write(b); }
  finish() { return Uint8Array.from(this.output); }
}
export function BMP(bitmap) {
  const {width,height,data,reserved}=bitmap, bytes=new Uint8Array(54+width*height*4),v=new DataView(bytes.buffer);
  bytes.set([66,77]);v.setUint32(2,bytes.length,true);v.setUint32(10,54,true);v.setUint32(14,40,true);v.setInt32(18,width,true);v.setInt32(22,height,true);v.setUint16(26,1,true);v.setUint16(28,32,true);v.setUint32(34,width*height*4,true);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=(y*width+x)*4,q=54+((height-1-y)*width+x)*4;bytes[q]=data[p+2];bytes[q+1]=data[p+1];bytes[q+2]=data[p];if(reserved)bytes[q+3]=reserved[p/4];}
  return bytes;
}
export function pixel(bitmap,x,y,color) { if(x<0||y<0||x>=bitmap.width||y>=bitmap.height)return;const i=(y*bitmap.width+x)*4;bitmap.data[i]=color&255;bitmap.data[i+1]=(color>>>8)&255;bitmap.data[i+2]=(color>>>16)&255;bitmap.data[i+3]=255; }
