import { windowsOpaqueGray16 } from '../gdip-png/Gray16.mjs';
import { windowsTiffRgb8 } from './LinearRgb16.mjs';

// Adapt the decoded samples to the GDI+ drawing raster and save profile.
export function normalizeGdiTiffRaster(bitmap) {
  let {source}=bitmap;
  const {photo,depth,samples,wideSamples}=source;
  if (depth===16 && wideSamples && photo===2) {
    // GDI+ displays an 8-bit view and saves the original 16-bit RGB words.
    // It discards the fourth sample for a 16-bit-per-channel TIFF.
    const rgb=samples===3?wideSamples:
      Uint16Array.from({length:bitmap.width*bitmap.height*3},(_,i)=>wideSamples[Math.floor(i/3)*samples+i%3]);
    for (let i=0;i<rgb.length/3;i++) {
      bitmap.data[4*i]=windowsTiffRgb8(rgb[3*i]);
      bitmap.data[4*i+1]=windowsTiffRgb8(rgb[3*i+1]);
      bitmap.data[4*i+2]=windowsTiffRgb8(rgb[3*i+2]);
      bitmap.data[4*i+3]=255;
    }
    source={...source,samples:3,wideSamples:rgb};
  } else if (depth===16 && wideSamples && (photo===0 || photo===1)) {
    for (let i=0;i<wideSamples.length;i++) {
      const value=windowsOpaqueGray16(photo===0?65535-wideSamples[i]:wideSamples[i]);
      bitmap.data.set([value,value,value,255],i*4);
    }
    source={...source,photo:2,depth:8,samples:4};
  } else if ((depth===2 || depth===4) && (photo===0 || photo===1)) {
    const indices=Uint8Array.from({length:bitmap.width*bitmap.height},(_,i)=>bitmap.data[4*i]);
    source={...source,photo:1,depth:8,indices};
  }
  return {...bitmap,source};
}
