import {decodeJpegWithEofRecovery} from '../../../../_runtime/libjpeg/recovery.mjs';
import {readWindowsBmp} from '../../../../_runtime/gdip-bmp.mjs';
import {readWindowsIcon} from '../../../../_runtime/gdip-ico.mjs';
import {decodeGdiMetafileBitmap,gdiMetafileKind} from '../../../../_runtime/gdip-metafile.mjs';
import {decodeWindowsPngRaster} from '../../../../_runtime/gdip-png/DecodeAlpha.mjs';
import {readWindowsGif} from '../../../../_runtime/gif/WindowsRaster.mjs';
import {decodeTIFF} from '../../../../_runtime/tiff/GdiDecode.mjs';
import {normalizeGdiTiffRaster} from '../../../../_runtime/tiff/GdiRaster.mjs';

import {windowsCmykToRgba,loadWindowsCmykGrid} from '../../../../_runtime/gdip-jpeg/Cmyk.mjs';

const invalid=()=>new Error('Out of memory.');
const isJpeg=bytes=>bytes[0]===0xff && bytes[1]===0xd8;
const bufferOf=bytes=>bytes.byteOffset===0 && bytes.length===bytes.buffer.byteLength
  ? bytes.buffer : bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length);
export function decodeBMP(bytes) {
  try {
    const decoded=readWindowsBmp(bytes);
    if(!decoded)return null;
    const {width,height,data}=decoded;
    return {width,height,data};
  } catch { throw invalid(); }
}
export async function decodePNG(bytes) {
  if(bytes.length<33 || ![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)) throw invalid();
  try {
    const decoded=await decodeWindowsPngRaster(bufferOf(bytes));
    if(!decoded)throw invalid();
    const {width,height,data}=decoded;
    return {width,height,data:new Uint8Array(data.buffer,data.byteOffset,data.byteLength)};
  } catch { throw invalid(); }
}
export async function decodeImage(bytes) {
  const metafile=gdiMetafileKind(bytes);
  if(metafile) return {async rasterize(size) {
    try {
      // Draw the metafile at the tile size, as Graphics.DrawImage does.
      const {width,height,bgra:data}=await decodeGdiMetafileBitmap(bufferOf(bytes),metafile,{
        referenceDisplay:[1600,1000],bitmapPlaybackX86:true,targetSize:[size,size],
      });
      for(let i=0;i<data.length;i+=4){
        const blue=data[i];
        data[i]=data[i+2];
        data[i+2]=blue;
      }
      return {width,height,data};
    } catch { throw invalid(); }
  }};
  if(bytes[0]===66 && bytes[1]===77) return decodeBMP(bytes);
  if(bytes[0]===137 && bytes[1]===80) return decodePNG(bytes);
  if((bytes[0]===73 && bytes[1]===73 && bytes[2]===42 && bytes[3]===0) ||
     (bytes[0]===77 && bytes[1]===77 && bytes[2]===0 && bytes[3]===42)) {
    try {
      const {width,height,data}=normalizeGdiTiffRaster(await decodeTIFF(bufferOf(bytes),{sourceProfile:true,windowsCmyk:true}));
      return {width,height,data};
    } catch { throw invalid(); }
  }
  if(bytes[0]===0 && bytes[1]===0 && bytes[2]===1 && bytes[3]===0) {
    try {
      const {width,height,data}=await readWindowsIcon(bytes,{unscaledPaint:true});
      return {width,height,data};
    } catch { throw invalid(); }
  }
  if(bytes[0]===71 && bytes[1]===73 && bytes[2]===70) {
    try {
      // The alphabet draws a Bitmap into a fixed raster, never an animated
      // image view. Windows may expose frame zero or a flattened composition.
      const decoded=readWindowsGif(bytes);
      if(decoded) {
        const {width,height,data}=decoded;
        return {width,height,data};
      }
      return null;
    } catch { throw invalid(); }
  }
  if(isJpeg(bytes)) {
    // Bitmap loads the stored orientation without an embedded color transform.
    let decoded;
    try { decoded=await decodeJpegWithEofRecovery(bytes); } catch { throw invalid(); }
    const {width,height,mode,data:samples}=decoded;
    if(mode==='CMYK') return {width,height,data:windowsCmykToRgba(samples,await loadWindowsCmykGrid())};
    const data=new Uint8Array(width*height*4);
    for(let i=0,o=0;o<data.length;i++,o+=4) {
      if(mode==='L') data[o]=data[o+1]=data[o+2]=samples[i];
      else { data[o]=samples[i*3];data[o+1]=samples[i*3+1];data[o+2]=samples[i*3+2]; }
      data[o+3]=255;
    }
    return {width,height,data};
  }
  throw invalid();
}
