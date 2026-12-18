// QTfeedback r28 helper.h; Windows CRT and the bundled libnoise 1.0 kernels.
import {randomVectors} from './vectors.js';
export const f = Math.fround;
export class CRandom {
  constructor(seed = 1) { this.seed = seed >>> 0; }
  rand() { this.seed = (Math.imul(this.seed, 214013) + 2531011) >>> 0; return (this.seed >>> 16) & 32767; }
}
export function gradientNoise3D(x,y,z,ix,iy,iz,seed) {
  let n = (Math.imul(1619,ix)+Math.imul(31337,iy)+Math.imul(6971,iz)+Math.imul(1013,seed))|0;
  n = ((n >>> 8)^n)&255;
  const k=n*4;
  // The shipped DLL adds x, z, then y (0x100041fd–0x10004231).
  return (randomVectors[k]*(x-ix)+randomVectors[k+2]*(z-iz)+randomVectors[k+1]*(y-iy))*2.12;
}
export function makeInt32Range(n) {
  if(n>=1073741824) return 2*(n%1073741824)-1073741824;
  if(n<=-1073741824) return 2*(n%1073741824)+1073741824;
  return n;
}
const lerp=(a,b,t)=>(1-t)*a+t*b;
export function gradientCoherentNoise3D(x,y,z,seed) {
  // libnoise deliberately uses the preceding cell at zero and negative integers.
  const x0=x>0?Math.trunc(x):Math.trunc(x)-1, y0=y>0?Math.trunc(y):Math.trunc(y)-1, z0=z>0?Math.trunc(z):Math.trunc(z)-1;
  const xs=x-x0,ys=y-y0,zs=z-z0;
  const row=(iy,iz)=>lerp(gradientNoise3D(x,y,z,x0,iy,iz,seed),gradientNoise3D(x,y,z,x0+1,iy,iz,seed),xs);
  return lerp(lerp(row(y0,z0),row(y0+1,z0),ys),lerp(row(y0,z0+1),row(y0+1,z0+1),ys),zs);
}
export function perlin(x,y,z=0) {
  let value=0,persistence=1;
  for(let octave=0;octave<3;octave++) {
    value+=gradientCoherentNoise3D(makeInt32Range(x),makeInt32Range(y),makeInt32Range(z),octave)*persistence;
    x*=2;y*=2;z*=2;persistence*=0.5;
  }
  return value;
}
export const noise=(x,y)=>f(0.5*perlin(f(x),f(y),0));
export const sinTable=Float32Array.from({length:360},(_,k)=>Math.sin(f(f(k*f(6.283185307))/360)));
export function sin_lut(degree) { degree=Math.trunc(degree)%360;return degree<0?-sinTable[-degree]:sinTable[degree]; }
export const cos_lut=degree=>sin_lut(Math.trunc(degree)+90);
export const qGray=(r,g,b)=>(r*11+g*16+b*5)>>5;
export function gradientBuffer(image) {
  return Float32Array.from(image.data.slice(0,image.width*4),v=>f(f(0.003921)*v));
}
