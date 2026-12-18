import {txtColorNames} from './TxtColorNames.js';

// ImageMagick 7.0.6-7 prints numeric Q16 tuples even though Quantizer's
// framebuffer channels are bytes. The Windows TXT writer uses CRLF.
// ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
const wordHex=Array.from({length:256},(_,i)=>(i*257).toString(16).toUpperCase().padStart(4,'0'));
const byteHex=wordHex.map(s=>s.slice(0,2));
const fraction=Array.from({length:256},(_,i)=>(i*257*(1/65535)).toPrecision(6).replace(/0+$/,'').replace(/\.$/,''));

export function encodeTxtRaster(data,width,height,sparse=false) {
  const parts=sparse ? [] : [`# ImageMagick pixel enumeration: ${width},${height},65535,srgba\r\n`];
  const cache=new Map();
  const chunk=[];
  for (let y=0,i=0;y<height;y++) for (let x=0;x<width;x++,i+=4) {
    const r=data[i],g=data[i+1],b=data[i+2],a=data[i+3];
    if (sparse && a!==255) continue;
    const key=(r<<24) | (g<<16) | (b<<8) | a;
    let tail=cache.get(key);
    if (tail===undefined) {
      const rgba=`srgba(${r},${g},${b},${fraction[a]})`;
      if (sparse) tail=`,${rgba} `;
      else {
        const hex=wordHex[r]+wordHex[g]+wordHex[b]+wordHex[a];
        const label=txtColorNames[byteHex[r]+byteHex[g]+byteHex[b]+byteHex[a]] || rgba;
        tail=`: (${r*257},${g*257},${b*257},${a*257})  #${hex}  ${label}\r\n`;
      }
      if (cache.size<65536) cache.set(key,tail);
    }
    chunk.push(`${x},${y}${tail}`);
    if (chunk.length===2048) {
      parts.push(chunk.join(''));
      chunk.length=0;
    }
  }
  if (chunk.length) parts.push(chunk.join(''));
  return new Blob(parts,{type:'text/plain;charset=utf-8'});
}
