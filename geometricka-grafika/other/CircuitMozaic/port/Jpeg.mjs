import {encodeDelphiJpeg} from '../../../../_runtime/ijg/DelphiJpeg.mjs';
import {bitmap,rgba} from './Graphics.js';

const jpegBandPixels=1048576;

export function encodeMosaicJpeg({width,height,pixels}) {
  const data = new Uint8Array(pixels.buffer,pixels.byteOffset,pixels.byteLength);
  return encodeDelphiJpeg({width,height,data},100);
}

export function prepareMosaicJpeg(width,height) {
  const step=Math.min(height,Math.max(16,16*Math.floor(jpegBandPixels/(16*width))));
  const band=bitmap(width,step);
  const bytes=new Uint8Array(band.pixels.buffer);
  return draw=>{
    let bandTop=-step;
    const parts=[];
    encodeDelphiJpeg({width,height,readRows(top,rows){
      if(top>=bandTop+band.height){
        bandTop=top;
        band.height=Math.min(step,height-top);
        band.pixels.fill(rgba(0),0,width*band.height);
        draw(band,top);
      }
      const start=(top-bandTop)*width*4;
      return bytes.subarray(start,start+rows*width*4);
    }},100,{onChunk:bytes=>parts.push(new Blob([bytes]))});
    return new Blob(parts,{type:'image/jpeg'});
  };
}
