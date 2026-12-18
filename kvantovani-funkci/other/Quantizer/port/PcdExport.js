// ImageMagick 7.0.6-7's Photo CD writer.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
import {resizeMitchellQ16,resizeTriangleQ16} from './RasterResample.js';

const sector=2048, fullWidth=768, fullHeight=512;
const quantum=65535, border=223*257;
const clamp=value=>Math.max(0,Math.min(quantum,value));
const byte=value=>Math.round(clamp(value)/257);
const mapIndex=value=>Math.round(clamp(value));

function clockwise(data,width,height) {
  const turn=new Uint8Array(data.length);
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    const from=(y*width+x)*4, to=(x*height+height-1-y)*4;
    for (let c=0; c<4; c++) turn[to+c]=data[from+c];
  }
  return turn;
}

function frame(data,width,height) {
  if (width===fullWidth && height===fullHeight) return data;
  const left=(fullWidth-width)/2, top=(fullHeight-height)/2;
  const framed=new Float32Array(fullWidth*fullHeight*4).fill(border);
  for (let i=3; i<framed.length; i+=4) framed[i]=quantum;
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    const from=(y*width+x)*4, to=((y+top)*fullWidth+x+left)*4;
    const alpha=data[from+3]/quantum;
    for (let c=0; c<3; c++) framed[to+c]=alpha*data[from+c]+(1-alpha)*border;
  }
  return framed;
}

function photoYcc(rgba) {
  const low=[
    [0.005382,0.010566,0.002052],[-0.003296,-0.006471,0.009768],
    [0.009410,-0.007880,-0.001530],
  ];
  const high=[
    [0.298839,0.586811,0.114350],[-0.298839,-0.586811,0.88600],
    [0.70100,-0.586811,-0.114350],
  ];
  const offsets=[0,156*257,137*257];
  const contribution=(value,c,out)=>value<=Math.floor(0.018*quantum)
    ? low[out][c]*value : high[out][c]*(1.099*value-0.099);
  for (let i=0; i<rgba.length; i+=4) {
    const r=mapIndex(rgba[i]), g=mapIndex(rgba[i+1]), b=mapIndex(rgba[i+2]);
    for (let c=0; c<3; c++)
      rgba[i+c]=clamp(contribution(r,0,c)+contribution(g,1,c)+contribution(b,2,c)+offsets[c]);
  }
}

function tile(framed,width,height) {
  const luma=resizeMitchellQ16(framed,fullWidth,fullHeight,width,height,1);
  photoYcc(luma);
  const halfWidth=width/2, halfHeight=height/2;
  const chroma=resizeTriangleQ16(luma,width,height,halfWidth,halfHeight,1);
  const output=new Uint8Array(width*height*3/2+sector);
  for (let y=0,p=0; y<height; y+=2) {
    for (let x=0; x<2*width; x++) output[p++]=byte(luma[(y*width+x)*4]);
    for (let c=1; c<=2; c++) for (let x=0; x<halfWidth; x++)
      output[p++]=byte(chroma[(y/2*halfWidth+x)*4+c]);
  }
  return output;
}

export function encodePhotoCd(data,width,height,filename) {
  const portrait=width<height;
  if (portrait) {
    data=clockwise(data,width,height);
    [width,height]=[height,width];
  }
  const scale=Math.min(1,fullWidth/width,fullHeight/height);
  const even=value=>Math.floor(value+0.5)&~1;
  const fittedWidth=even(width*scale), fittedHeight=even(height*scale);
  if (!fittedWidth || !fittedHeight)
    throw new Error(`The image is too narrow or short to export as Photo CD: ${filename}`);
  const fit=resizeTriangleQ16(data,width,height,fittedWidth,fittedHeight);
  const framed=frame(fit,fittedWidth,fittedHeight);
  const header=new Uint8Array(4*sector);
  header.fill(255,0,32).fill(14,32,36).fill(1,44,48).fill(5,48,52).fill(10,60,64).fill(1,100,104);
  header.set([80,67,68,95,73,80,73,6],sector);
  header[sector+1538]=Number(portrait);
  return new Blob([header,tile(framed,192,128),tile(framed,384,256),tile(framed,768,512)],
    {type:'image/x-photo-cd'});
}
