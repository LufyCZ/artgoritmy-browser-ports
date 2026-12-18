import {resizeTriangleQ16} from './RasterResample.js';

// The shipped ImageMagick writers all use the same YCbCr conversion, even
// for the YUV suffix. Preserve the float32 Q16 channel store before rounding.
// ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
const q=65535, unit=1/q, f=Math.fround;
const y=(r,g,b)=>f(q*(unit*(0.298839*r+0.586811*g+0.114350*b)));
const u=(r,g,b)=>f(q*(unit*((-0.1687367)*r-0.331264*g+0.5*b)+0.5));
const v=(r,g,b)=>f(q*(unit*(0.5*r-0.418688*g-0.081312*b)+0.5));
const short=x=>Math.min(q,Math.max(0,Math.floor(x+0.5)));
const byte=x=>Math.min(255,Math.max(0,Math.floor(x/257+0.5)));
const binary=bytes=>new Blob([bytes],{type:'application/octet-stream'});

export function encodeYcbcr(rgba,width,height,alpha=false) {
  const out=new Uint8Array(width*height*(alpha ? 8 : 6));
  const view=new DataView(out.buffer);
  for (let i=0, p=0;i<rgba.length;i+=4) {
    const r=rgba[i]*257,g=rgba[i+1]*257,b=rgba[i+2]*257;
    view.setUint16(p,short(y(r,g,b)),true);
    view.setUint16(p+2,short(u(r,g,b)),true);
    view.setUint16(p+4,short(v(r,g,b)),true);
    p+=6;
    if (alpha) {
      view.setUint16(p,rgba[i+3]*257,true);
      p+=2;
    }
  }
  return binary(out);
}

export function encodeUyvy(rgba,width,height) {
  const out=new Uint8Array(Math.floor(width*height/2)*4);
  for (let i=0,p=0;i+7<rgba.length;i+=8,p+=4) {
    const r0=rgba[i]*257,g0=rgba[i+1]*257,b0=rgba[i+2]*257;
    const r1=rgba[i+4]*257,g1=rgba[i+5]*257,b1=rgba[i+6]*257;
    out[p]=byte(f((u(r0,g0,b0)+u(r1,g1,b1))/2));
    out[p+1]=byte(y(r0,g0,b0));
    out[p+2]=byte(f((v(r0,g0,b0)+v(r1,g1,b1))/2));
    out[p+3]=byte(y(r1,g1,b1));
  }
  return binary(out);
}

function yPlane(rgba,sw,sh,width,height,view) {
  const luma=resizeTriangleQ16(rgba,sw,sh,width,height);
  for (let i=0,p=0;i<luma.length;i+=4,p+=2) {
    view.setUint16(p,short(y(luma[i],luma[i+1],luma[i+2])));
  }
}

export function encodeYuv(rgba,sw,sh) {
  const width=sw+(sw&1),height=sh+(sh&1);
  const plane=width*height*2, chromaBytes=plane/4;
  const out=new Uint8Array(plane+2*chromaBytes);
  const view=new DataView(out.buffer);
  // The encoder filters the original RGB with alpha weighting before
  // conversion, even for the full-size Y plane at unchanged dimensions.
  yPlane(rgba,sw,sh,width,height,view);
  const chroma=resizeTriangleQ16(rgba,sw,sh,width/2,height/2);
  for (let i=0,p=0;i<chroma.length;i+=4,p+=2) {
    const r=chroma[i],g=chroma[i+1],b=chroma[i+2];
    view.setUint16(plane+p,short(u(r,g,b)));
    view.setUint16(plane+chromaBytes+p,short(v(r,g,b)));
  }
  return binary(out);
}
