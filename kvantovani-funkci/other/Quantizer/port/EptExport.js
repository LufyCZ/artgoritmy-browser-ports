import {encodePostScript} from './PostScriptExport.js';
import {resizeMitchellQ16} from './RasterResample.js';
import {quantizePalette} from './ImageMagickPalette.js';
import {tiffStrip} from './TIFF.js';

const short = q => Math.max(0,Math.min(65535,Math.round(q)));
const byte = q => Math.max(0,Math.min(255,Math.round(q/257)));

export function eptPreview(data,width,height) {
  const wb=width>512 || height>512 ? 512 : width;
  const hb=width>512 || height>512 ? 512 : height;
  const q16=resizeMitchellQ16(data,width,height,wb,hb);
  const {indices,palette}=quantizePalette(q16,wb,hb);
  // The TIFF writer tests the assigned pixels, not the original RGB.
  const gray=indices.every(index=>{
    const [r,g,b]=palette[index];
    return r===g && r===b;
  });
  if (gray) {
    const strip=new Uint8Array(wb*hb*4);
    const samples=new DataView(strip.buffer);
    for (let i=0;i<indices.length;i++) {
      const color=palette[indices[i]];
      samples.setUint16(4*i,short(color[0]),true);
      samples.setUint16(4*i+2,short(color[3]),true);
    }
    return tiffStrip(strip,wb,hb,2,16,1);
  }
  let bits=1;
  while ((1<<bits)<palette.length) bits*=2;
  const stride=Math.ceil(wb*2*bits/8), strip=new Uint8Array(stride*hb);
  for (let y=0;y<hb;y++) for (let x=0;x<wb;x++) {
    const index=indices[y*wb+x], opacity=palette[index][3];
    if (bits===8) {
      strip[y*stride+2*x]=index;
      strip[y*stride+2*x+1]=byte(opacity);
    } else {
      const range=(1<<bits)-1;
      // The old 4-bit IndexAlpha writer masks a value scaled by 16, so
      // fully opaque samples wrap to a zero nibble.
      const alpha=bits===4 ? (Math.floor(16*(1/65535)*opacity+0.5)&15)
        : bits===1 ? Number(opacity===0) : Math.round(range*opacity/65535);
      const value=(index<<bits)|alpha;
      const offset=x*bits*2;
      strip[y*stride+(offset>>3)] |= value<<(8-bits*2-(offset&7));
    }
  }
  return tiffStrip(strip,wb,hb,2,bits,3,palette);
}

export function encodeEpt(data,width,height,filename,format,now=new Date()) {
  const variant=format==='ept' ? 'eps' : 'eps'+format.at(-1);
  const ps=encodePostScript(data,width,height,variant==='eps' ? filename : '',variant,now);
  const preview=eptPreview(data,width,height);
  const header=new Uint8Array(30);
  const fields=new DataView(header.buffer);
  fields.setUint32(0,0xc6d3d0c5,true);
  fields.setUint32(4,30,true);
  fields.setUint32(8,ps.size,true);
  fields.setUint32(20,30+ps.size,true);
  fields.setUint32(24,preview.size,true);
  fields.setUint16(28,0xffff,true);
  return new Blob([header,ps,preview],{type:'application/postscript'});
}
