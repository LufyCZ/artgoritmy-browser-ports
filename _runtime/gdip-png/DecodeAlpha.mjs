// GDI+ can discard alpha while retaining straight RGB, for both bitmap
// cloning and JPEG encoding. A Canvas round-trip loses those channel values.
import {windowsOpaqueGray16} from './Gray16.mjs';
import {pngScanlines} from '../png/Scanlines.mjs';

async function decodePng(buffer,{allow16Bit=false,fullRaster=false}={}) {
  const v=new DataView(buffer);
  if(v.byteLength<33 || v.getUint32(0)!==0x89504e47 || v.getUint32(4)!==0x0d0a1a0a ||
    v.getUint32(8)!==13 || v.getUint32(12)!==0x49484452 ||
    v.getUint16(26)!==0 || v.getUint8(28)>1) return null;
  const width=v.getUint32(16), height=v.getUint32(20), depth=v.getUint8(24), type=v.getUint8(25);
  const gray=fullRaster&&type===0;
  const wide=allow16Bit&&depth===16&&(type===6||type===4||fullRaster&&(type===2||gray));
  if(type===3||gray ? ![1,2,4,8].includes(depth)&&!wide : depth!==8&&!wide) return null;
  const channels=type===6?4:type===2?3:type===4?2:type===3||gray?1:0;
  if(!channels||!width||!height||width*height*4>0x7fffffff)return null;
  const parts=[];
  let key=null, palette=null, opacity=null;
  for(let i=8;i+12<=buffer.byteLength;) {
    const n=v.getUint32(i);
    if(i+12+n>buffer.byteLength)return null;
    const chunk=v.getUint32(i+4);
    if(chunk===0x49444154)parts.push(new Uint8Array(buffer,i+8,n));
    if(chunk===0x504c5445&&type===3) palette=new Uint8Array(buffer,i+8,n);
    if(chunk===0x74524e53&&type===2&&n===6) key=[v.getUint16(i+8),v.getUint16(i+10),v.getUint16(i+12)];
    if(chunk===0x74524e53&&gray&&n===2) key=[v.getUint16(i+8)];
    if(chunk===0x74524e53&&type===3) opacity=new Uint8Array(buffer,i+8,n);
    if(chunk===0x49454e44)break;
    i+=12+n;
  }
  if(!parts.length||(type===2&&!key&&!fullRaster)||
    (type===3&&(!palette?.length||(!fullRaster&&!opacity?.length)||palette.length%3)))return null;

  const sampleStride=wide?2:1,filterStride=channels*sampleStride;
  const rows=await pngScanlines(parts,width,height,channels,depth,v.getUint8(28));
  if(!rows)return null;
  const rgba=new Uint8ClampedArray(width*height*4);
  const indices=fullRaster&&type===3?new Uint8Array(width*height):null;
  for (const {x,y,dx,w,bytes:raw} of rows) {
    for(let col=0;col<w;col++) {
      const s=col*filterStride,t=(y*width+x+col*dx)*4;
      if(type===3||gray) {
        const bit=col*depth;
        const index=wide?raw[s]*256+raw[s+1]:raw[bit>>>3] >>> (8-depth-(bit&7)) & ((1<<depth)-1);
        if(gray){
          const sample=index;
          const transparent=sample===key?.[0];
          // Windows expands low-depth grayscale keys to transparent
          // black. RGB keys and the 16-bit grayscale route keep the RGB.
          const value=wide?(key?sample>>>8:windowsOpaqueGray16(sample)):transparent?0:sample*255/((1<<depth)-1);
          rgba[t]=rgba[t+1]=rgba[t+2]=value; rgba[t+3]=transparent?0:255;
          continue;
        }
        const off=3*index;
        if(off+2>=palette.length)return null;
        rgba[t]=palette[off];rgba[t+1]=palette[off+1];rgba[t+2]=palette[off+2];rgba[t+3]=opacity?.[index]??255;
        if(indices)indices[t/4]=index;
        continue;
      }
      // Samples are big-endian. GDI+ takes the high byte when saving
      // a straight 16-bit channel to this application's 8-bit JPEG.
      const r=raw[s],g=type===4?r:raw[s+sampleStride],b=type===4?r:raw[s+2*sampleStride];
      const keyMatch=key&&key.every((value,c)=>wide?raw[s+2*c]*256+raw[s+2*c+1]===value:raw[s+c]===value);
      const alpha=type===6?raw[s+3*sampleStride]:type===4?raw[s+sampleStride]:keyMatch?0:255;
      rgba[t]=r;rgba[t+1]=g;rgba[t+2]=b;rgba[t+3]=alpha;
    }
  }
  return fullRaster?{width,height,data:rgba,indices,palette,opacity,depth,type,key}:rgba;
}

export async function decodePngAlpha(buffer,options) {
  return decodePng(buffer,options);
}

export async function decodeWindowsPngRaster(buffer) {
  return decodePng(buffer,{fullRaster:true,allow16Bit:true});
}
