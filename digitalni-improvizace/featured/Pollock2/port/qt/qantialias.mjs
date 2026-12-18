// Based on Qt 4.8.1 painting routines, Copyright (C) 2012 Nokia Corporation.
// License terms are included in grayraster-source/.
import {shiftedCubic} from './qbezier.mjs';

// Qt's packed BYTE_MUL shifts the product before adding the rounding bias.
function multiplyByte(value,alpha){
  const product=value*alpha;
  return (product+(product>>8)+128)>>8;
}

// Source-over on Qt's opaque RGB32 target.
export function blendCoverage(pixels,index,ink,coverage){
  const inverse=255-multiplyByte(ink[3],coverage);
  for(let channel=0;channel<3;channel++){
    const offset=index*4+channel;
    pixels[offset]=multiplyByte(ink[channel],coverage)+multiplyByte(pixels[offset],inverse);
  }
}

export function solidCoveragePainter(pixels,[red,green,blue,alpha]){
  const ink=[multiplyByte(red,alpha),multiplyByte(green,alpha),multiplyByte(blue,alpha),alpha];
  return (index,coverage)=>blendCoverage(pixels,index,ink,coverage);
}

// Qt constructs a clockwise full ellipse from an origin and rectangle size.
export function ellipseCurves(x,y,rx,ry=rx){
  const left=x-rx,top=y-ry,right=left+2*rx,bottom=top+2*ry;
  const cx=left+rx,cy=top+ry,kx=rx*.5522847498,ky=ry*.5522847498;
  const points=[
    [right,cy],[right,cy+ky],[cx+kx,bottom],[cx,bottom],
    [cx-kx,bottom],[left,cy+ky],[left,cy],[left,cy-ky],[cx-kx,top],
    [cx,top],[cx+kx,top],[right,cy-ky],[right,cy],
  ].map(([x,y])=>({x,y}));
  return [0,3,6,9].map(index=>points.slice(index,index+4));
}

export function ellipseStroke(curves,width){
  const reverse=curves.slice().reverse().map(curve=>curve.slice().reverse());
  return [curves,reverse].map(side=>side.flatMap(curve=>shiftedCubic(curve,width/2)));
}
