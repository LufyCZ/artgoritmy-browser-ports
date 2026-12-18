// Adapted from jpeg_fdct_16x16 in IJG JPEG 8d, jfdctint.c.
// Copyright (C) 1991-1996, Thomas G. Lane.
// Modification developed 2003-2009 by Guido Vollbeding.
// This software is based in part on the work of the Independent JPEG Group.
// See README.ijg-8d for licensing.
import {encodeJpeg} from './Jpeg.mjs';

const fixed=n=>Math.round(n*8192);
const descale=(n,bits)=>(n+(1<<(bits-1)))>>bits;

// One separable pass. Both passes keep the eight lowest-frequency
// components of 16 input samples. As in IJG, round between the passes.
function pass(input,p,stride,output,start,step,rows) {
  const x0=input[p],x1=input[p+stride],x2=input[p+2*stride],x3=input[p+3*stride];
  const x4=input[p+4*stride],x5=input[p+5*stride],x6=input[p+6*stride],x7=input[p+7*stride];
  const x8=input[p+8*stride],x9=input[p+9*stride],x10=input[p+10*stride],x11=input[p+11*stride];
  const x12=input[p+12*stride],x13=input[p+13*stride],x14=input[p+14*stride],x15=input[p+15*stride];
  let a=x0+x15,b=x1+x14,c=x2+x13,d=x3+x12,e=x4+x11,f=x5+x10,g=x6+x9,h=x7+x8;
  const a0=a+h,a1=b+g,a2=c+f,a3=d+e;
  const a4=a-h,a5=b-g,a6=c-f,a7=d-e;
  const shift=rows?11:17;
  const dc=a0+a1+a2+a3;
  output[start]=rows?(dc-16*128)*4:descale(dc,4);
  output[start+4*step]=descale((a0-a3)*fixed(1.306562965)+(a1-a2)*4433,shift);
  const a8=(a7-a5)*fixed(.275899379)+(a4-a6)*fixed(1.387039845);
  output[start+2*step]=descale(a8+a5*fixed(1.451774982)+a6*fixed(2.172734804),shift);
  output[start+6*step]=descale(a8-a4*fixed(.211164243)-a7*fixed(1.061594338),shift);

  a=x0-x15;b=x1-x14;c=x2-x13;d=x3-x12;
  e=x4-x11;f=x5-x10;g=x6-x9;h=x7-x8;
  let o1=(a+b)*fixed(1.353318001)+(g-h)*fixed(.410524528);
  let o2=(a+c)*fixed(1.247225013)+(f+h)*fixed(.666655658);
  let o3=(a+d)*fixed(1.093201867)+(e-h)*fixed(.897167586);
  const o4=(b+c)*fixed(.138617169)+(g-f)*fixed(1.407403738);
  const o5=-(b+d)*fixed(.666655658)-(e+g)*fixed(1.247225013);
  const o6=-(c+d)*fixed(1.353318001)+(f-e)*fixed(.410524528);
  const o0=o1+o2+o3-a*fixed(2.286341144)+h*fixed(.779653625);
  o1+=o4+o5+b*fixed(.071888074)-g*fixed(1.663905119);
  o2+=o4+o6-c*fixed(1.125726048)+f*fixed(1.227391138);
  o3+=o5+o6+d*fixed(1.065388962)+e*fixed(2.167985692);
  output[start+step]=descale(o0,shift);
  output[start+3*step]=descale(o1,shift);
  output[start+5*step]=descale(o2,shift);
  output[start+7*step]=descale(o3,shift);
}

// IJG 7 and 8 default to reducing 4:2:0 chroma in the DCT, rather than averaging
// 2×2 samples first. The luma transform, Huffman coding and container are
// otherwise the same as the standard 8×8 route.
export function encodeJpegScaled(bitmap,quality,{dpi=0}={}) {
  const work=new Int32Array(128);
  function transformChroma(plane,block,table){
    for(let i=0;i<16;i++)pass(plane,i*16,1,work,i*8,1,true);
    for(let i=0;i<8;i++)pass(work,i,8,block,i,8,false);
    for(let i=0;i<64;i++){
      const n=block[i],d=table[i]*8;
      block[i]=Math.sign(n)*Math.floor((Math.abs(n)+d/2)/d);
    }
  }
  return encodeJpeg(bitmap,quality,{dpi,transformChroma});
}
