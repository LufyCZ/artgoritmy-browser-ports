export {decodeVclJpeg} from '../../../../_runtime/ijg/DelphiJpegRaster.mjs';
import {channels,encodeBMP} from './runtime.js';

export function encodeJpegBitmap(bitmap){
  if(!bitmap.indices){
    const bytes=encodeBMP(bitmap);
    if(bitmap.padding?.length){
      const {width,height,padding}=bitmap,stride=(width*3+3)&~3,pad=stride-width*3;
      for(let y=0;y<height;y++)bytes.set(padding.subarray(y*pad,(y+1)*pad),54+(height-1-y)*stride+width*3);
    }
    return bytes;
  }
  // Grayscale TJPEGImage uses a positive-height 8-bit DIB with a complete
  // 256-entry palette. IJG only writes indices into its first 236 colors.
  const {width,height,indices,palette}=bitmap,stride=(width+3)&~3;
  const start=54+4*palette.length,bytes=new Uint8Array(start+stride*height),v=new DataView(bytes.buffer);
  bytes.set([66,77]);v.setUint32(2,bytes.length,true);v.setUint32(10,start,true);v.setUint32(14,40,true);
  v.setInt32(18,width,true);v.setInt32(22,height,true);v.setUint16(26,1,true);v.setUint16(28,8,true);
  v.setUint32(34,stride*height,true);v.setUint32(46,palette.length,true);
  palette.forEach((value,i)=>{const [r,g,b]=channels(value);bytes.set([b,g,r],54+i*4);});
  for(let y=0;y<height;y++)bytes.set(indices.subarray(y*width,(y+1)*width),start+(height-1-y)*stride);
  return bytes;
}
