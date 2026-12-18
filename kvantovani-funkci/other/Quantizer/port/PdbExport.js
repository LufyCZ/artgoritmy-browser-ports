// ImageMagick 7.0.6-7 Palm ImageViewer database layout.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
import {grayQuantum16} from './Netpbm.js';

const utf8=new TextEncoder();

function packPdbRle(data,width,height,bits) {
  const paddedWidth=16*Math.ceil(width/16), group=8/bits;
  const output=new Uint8Array(2*paddedWidth*height/group+2);
  const queue=new Uint8Array(512);
  let written=0, literals=0, repeated=0;
  function flush(raw,run) {
    if (raw) {
      output[written++]=raw-1;
      output.set(queue.subarray(0,raw),written);
      written+=raw;
    }
    if (run) {
      output[written++]=128|(run-1);
      output[written++]=queue[raw];
    }
  }
  function append(byte) {
    const tail=literals+repeated;
    queue[tail]=byte;
    if (tail && queue[tail]===queue[tail-1]) {
      if (!repeated) { literals--; repeated++; }
      if (++repeated===128) { flush(literals,repeated); literals=repeated=0; }
    } else {
      if (repeated>=2) {
        // The native writer folds a completed short repeat into its
        // waiting literal run, rather than immediately emitting it.
        literals+=repeated;
      } else {
        flush(literals,repeated);
        queue[0]=byte;
        literals=0;
      }
      literals++;
      repeated=0;
      if (literals>=128) {
        flush(128,0);
        // Keep the unwritten suffix of the literal run. The old writer
        // copied from after that suffix, sometimes importing stale bytes.
        queue.copyWithin(0,128,literals);
        literals-=128;
      }
    }
  }
  for (let y=0; y<height; y++) {
    for (let x=0; x<paddedWidth; x+=group) {
      let byte=0;
      for (let k=0; k<group && x+k<width; k++) {
        // The Q16 delegate reads the high byte of each exported
        // big-endian luminance sample before reducing it further.
        const gray=grayQuantum16(data,4*(y*width+x+k))>>8;
        byte|=((255-gray)>>(8-bits))<<((group-1-k)*bits);
      }
      append(byte);
    }
  }
  flush(literals,repeated);
  return output.subarray(0,written);
}

export function encodePdb(data,width,height,filename,now=new Date()) {
  let monochrome=true;
  for (let i=0; i<data.length; i+=4) {
    const r=data[i];
    if ((r!==0 && r!==255) || r!==data[i+1] || r!==data[i+2]) {
      monochrome=false;
      break;
    }
  }
  // Quantizer submits direct-class RGBA, so the grayscale route uses
  // the delegate's two-bit fallback rather than an indexed palette.
  const bits=monochrome ? 1 : 2;
  const header=new Uint8Array(144), view=new DataView(header.buffer);
  const name=utf8.encode(filename).subarray(0,31);
  const time=Math.floor(now.getTime()/1000);
  header.set(name);
  view.setUint32(36,time);
  view.setUint32(40,time);
  header.set(utf8.encode('vIMGView'),60);
  view.setUint16(76,1);
  view.setUint32(78,86);
  header.set([64,111,128,0],82);
  header.set(name,86);
  header[118]=1;
  header[119]=monochrome ? 255 : 0;
  view.setUint16(136,65535);
  view.setUint16(138,65535);
  view.setUint16(140,16*Math.ceil(width/16));
  view.setUint16(142,height);
  return new Blob([header,packPdbRle(data,width,height,bits)],{type:'application/vnd.palm'});
}
