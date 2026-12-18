// ImageMagick 7.0.6-7's Braille bitmap variants.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
import {assignBilevelPalette} from './Bilevel.js';

const brf=String.raw` A1B'K2L@CIF/MSP"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\0Z7(_?W]#Y)=`;
const shifts=[[0,3],[1,4],[2,5],[6,7]];

function directMonochrome(data) {
  for (let i=0; i<data.length; i+=4) {
    const r=data[i];
    if ((r!==0 && r!==255) || r!==data[i+1] || r!==data[i+2]) return false;
  }
  return true;
}

function sampler(data,width) {
  // The legacy dot loop increments the cache pointer by one quantum,
  // not by a whole pixel. Preserve which cache component it sees.
  if (directMonochrome(data)) {
    // The grayscale view has the gray and original alpha quanta.
    return (band,dot)=>data[4*(band*width+(dot>>1))+((dot&1)?3:1)]===0;
  }
  const {indices,mask,blackIndex}=assignBilevelPalette(data,width);
  return (band,dot)=>{
    // Quantization leaves RGB, resolved opaque alpha, and palette
    // index. GetPixelIndex adds the offset of that last component.
    const at=dot+4, pixel=band*width+Math.floor(at/5), component=at%5;
    if (component===4) return indices[pixel]===blackIndex;
    return component<3 && blackIndex===0 && mask[pixel]===0;
  };
}

export function encodeBraille(data,width,height,format) {
  const unicode=format==='ubrl'||format==='ubrl6';
  const binary=format==='isobrl'||format==='isobrl6';
  const cellHeight=format==='ubrl'||format==='isobrl' ? 4 : 3;
  const columns=Math.ceil(width/2);
  const sample=sampler(data,width);
  const parts=binary ? [] : [`Width: ${columns*2}\nHeight: ${height}\n\n`];
  for (let y=0; y<height; y+=cellHeight) {
    const rows=Math.min(cellHeight,height-y);
    const bytes=binary ? new Uint8Array(columns) : null;
    let text='';
    for (let x=0,c=0; x<width; x+=2,c++) {
      let dots=0;
      for (let dy=0; dy<rows; dy++) {
        if (sample(y,dy*width+x)) dots|=1<<shifts[dy][0];
        if (x+1<width && sample(y,dy*width+x+1)) dots|=1<<shifts[dy][1];
      }
      if (binary) bytes[c]=dots;
      else text+=unicode ? String.fromCharCode(0x2800+dots) : brf[dots];
    }
    parts.push(binary ? bytes : text+'\n');
  }
  return new Blob(parts,{type:binary ? 'application/octet-stream' : 'text/plain;charset=utf-8'});
}
