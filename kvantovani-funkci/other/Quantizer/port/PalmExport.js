// ImageMagick 7.0.6-7 Palm bitmap layout.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
import {quantizePalette} from './ImageMagickPalette.js';

const Q=65535;
const clampByte=q=>Math.min(255,Math.max(0,Math.round(q/257)));
const rgbaKey=(r,g,b,a)=>r<<24|g<<16|b<<8|a;
const rgbKey=(r,g,b)=>r<<16|g<<8|b;

const systemPalette=[];
for (const blues of [[255,204,153],[102,51,0]]) {
  for (let r=255; r>=0; r-=51) {
    for (const b of blues) {
      for (let g=255; g>=0; g-=51) if (r||g||b) systemPalette.push([r,g,b]);
    }
  }
}
for (const gray of [17,34,68,85,119,136,170,187,221,238,192]) systemPalette.push([gray,gray,gray]);
systemPalette.push([128,0,0],[128,0,128],[0,128,0],[0,128,128],[0,0,0]);
const systemIndex=new Map(systemPalette.map(([r,g,b],i)=>[rgbKey(r,g,b),i]));
const reference=Float32Array.from(systemPalette.flatMap(([r,g,b])=>[r*257,g*257,b*257,Q]));

function chooseDepth(data) {
  const colors=new Set();
  for (let i=0; i<data.length; i+=4) {
    // The histogram groups transparent samples within seven-bit RGB
    // leaves. Hidden colors in different leaves still count separately.
    const mask=data[i+3] ? 255 : 254;
    colors.add(rgbaKey(data[i]&mask,data[i+1]&mask,data[i+2]&mask,data[i+3]));
    if (colors.size>256) return 16;
  }
  return colors.size>16 ? 8 : colors.size>4 ? 4 : colors.size>2 ? 2 : 1;
}

// Equal gray intensities still have separate indices when alpha differs.
// Match the reference CRT's median partition and small-array selection
// without relying on the browser's stable sort to break those ties.
function sortIntensity(order,first=0,last=order.length-1) {
  const swap=(i,j)=>{[order[i],order[j]]=[order[j],order[i]];};
  if (last-first<8) {
    for (let hi=last; hi>first; hi--) {
      let lowest=first;
      for (let i=first+1; i<=hi; i++) if (order[i].gray<order[lowest].gray) lowest=i;
      swap(hi,lowest);
    }
    return;
  }
  let mid=Math.floor((first+last+1)/2);
  for (const [i,j] of [[first,mid],[first,last],[mid,last]]) {
    if (order[i].gray<order[j].gray) swap(i,j);
  }
  let lo=first+1, hi=last-1;
  while (true) {
    while (lo<=hi && (lo===mid || order[lo].gray>=order[mid].gray)) lo++;
    while (hi!==mid && order[hi].gray<order[mid].gray) hi--;
    if (hi<lo) break;
    swap(lo,hi);
    if (hi===mid) mid=lo;
    lo++;
    hi--;
  }
  while (hi>first && (hi===mid || order[hi].gray===order[mid].gray)) hi--;
  sortIntensity(order,first,hi);
  sortIntensity(order,lo,last);
}

function lowDepthIndices(data,width,height,bits) {
  const rgba=new Float32Array(data.length);
  for (let i=0; i<data.length; i+=4) {
    const gray=257*(0.212656*data[i]+0.715158*data[i+1]+0.072186*data[i+2]);
    rgba[i]=rgba[i+1]=rgba[i+2]=gray;
    rgba[i+3]=data[i+3]*257;
  }
  const {indices,palette}=quantizePalette(rgba,width,height,{ditherWhenReduced:false});
  const order=palette.map((color,i)=>({gray:Math.trunc(color[0]),i}));
  sortIntensity(order);
  const codes=new Uint8Array(order.length);
  order.forEach(({i},at)=>{codes[i]=Math.floor(at*((1<<bits)-1)/Math.max(order.length-1,1));});
  return indices.map(i=>codes[i]);
}

function systemPaletteIndices(data,width,height) {
  // The reference is an RGB image, so its color cube ignores alpha
  // when remapping the original RGBA samples to Palm's system colors.
  const rgba=Float32Array.from(data,(sample,i)=>(i&3)===3 ? Q : sample*257);
  const {indices,palette}=quantizePalette(rgba,width,height,{reference});
  const lookup=palette.map(([r,g,b])=>systemIndex.get(rgbKey(clampByte(r),clampByte(g),clampByte(b))));
  return indices.map(i=>lookup[i]);
}

export function encodePalm(data,width,height) {
  const bits=chooseDepth(data);
  const stride=2*Math.ceil(width*bits/16);
  const header=new Uint8Array(bits===16 ? 24 : 16);
  const view=new DataView(header.buffer);
  view.setUint16(0,width);
  view.setUint16(2,height);
  view.setUint16(4,stride);
  header[8]=bits;
  header[9]=Number(bits>1);
  header[13]=255;
  const raster=new Uint8Array(stride*height);
  let flags=bits<8 ? 0x4000 : 0x0400;
  if (bits===16) {
    header.set([5,6,5],16);
    for (let i=0,p=0; i<data.length; i+=4,p+=2) {
      const r=Math.floor(31*data[i]/255), g=Math.floor(63*data[i+1]/255), b=Math.floor(31*data[i+2]/255);
      raster[p]=(r<<3)|(g>>3);
      raster[p+1]=(g<<5)|b;
      if (data[i+3]===0) {
        flags|=0x2000;
        header.set([r,g,b],21);
      }
    }
  } else {
    const indices=bits<8 ? lowDepthIndices(data,width,height,bits) : systemPaletteIndices(data,width,height);
    for (let y=0; y<height; y++) {
      for (let x=0; x<width; x++) {
        const bit=x*bits;
        raster[y*stride+(bit>>3)]|=indices[y*width+x]<<(8-bits-(bit&7));
      }
    }
  }
  view.setUint16(6,flags);
  return new Blob([header,raster],{type:'image/x-palm'});
}
