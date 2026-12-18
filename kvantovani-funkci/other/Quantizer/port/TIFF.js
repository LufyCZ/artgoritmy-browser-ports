import {resizeMitchellQ16} from './RasterResample.js';

const SHORT = 3, LONG = 4, RATIONAL = 5, LONG8 = 16;

function tiffSamples(rgba, width, height, q16=false) {
  // ImageMagick writes the imported CharPixel data at Q16 through libtiff.
  // Alpha remains unassociated even for a wholly opaque framebuffer.
  let gray = true;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i] !== rgba[i + 1] || rgba[i] !== rgba[i + 2]) {
      gray = false;
      break;
    }
  }
  const channels = gray ? 2 : 4;
  const pixels = new Uint8Array(width * height * channels * 2);
  if (q16) {
    const view=new DataView(pixels.buffer);
    let at=0;
    for (let i=0; i<rgba.length; i+=4) {
      for (let c=0; c<4; c++) {
        if (gray && (c===1 || c===2)) continue;
        view.setUint16(at,Math.round(Math.max(0,Math.min(65535,rgba[i+c]))),true);
        at+=2;
      }
    }
  } else if (gray) {
    for (let i = 0; i < rgba.length; i += 4) {
      pixels[i] = pixels[i + 1] = rgba[i];
      pixels[i + 2] = pixels[i + 3] = rgba[i + 3];
    }
  } else {
    for (let i = 0; i < rgba.length; i++) pixels[2 * i] = pixels[2 * i + 1] = rgba[i];
  }
  return {pixels,width,height,channels,bits:16,photometric:gray ? 1 : 2};
}

export function encodeTiff(rgba,width,height,format='tiff') {
  const pages=[tiffSamples(rgba,width,height)];
  if (format==='ptif') {
    // All reduced images resample from the full-size source, not the
    // preceding level. Even the final level below 64 pixels is retained.
    for (let w=width,h=height; w>64 && h>64;) {
      w=Math.floor(w/2);
      h=Math.floor(h/2);
      pages.push(tiffSamples(resizeMitchellQ16(rgba,width,height,w,h),w,h,true));
    }
  }
  return tiffFile(pages,format==='tiff64');
}

function offsetTo(view,at,value,big) {
  if (big) view.setBigUint64(at,BigInt(value),true);
  else view.setUint32(at,value,true);
}

// Each uncompressed strip is followed by the sorted IFD and its
// out-of-line values in the archived libtiff order.
function directoryFor(page,stripOffset,ifdOffset,big,totalPages) {
  const {pixels,width,height,channels,bits,photometric,palette}=page;
  const locator=big ? LONG8 : LONG;
  const tags = [
    [256, width <= 65535 ? SHORT : LONG, 1, width],
    [257, height <= 65535 ? SHORT : LONG, 1, height],
    [258, SHORT, channels, 0],
    [259, SHORT, 1, 1], // Compression: none
    [262, SHORT, 1, photometric],
    [266, SHORT, 1, 1], // FillOrder: most-significant bit first
    [273, locator, 1, stripOffset],
    [274, SHORT, 1, 1], // Orientation: top left
    [277, SHORT, 1, channels],
    [278, height <= 65535 ? SHORT : LONG, 1, height],
    [279, locator, 1, pixels.length],
    [284, SHORT, 1, 1], // PlanarConfiguration: contiguous
    [297, SHORT, 2, totalPages << 16], // The original leaves the page index at 0.
    [318, RATIONAL, 2, 0], // WhitePoint
    [319, RATIONAL, 6, 0], // PrimaryChromaticities
  ];
  if (totalPages>1) tags.unshift([254,LONG,1,2]); // Original writer marks every IFD as a page.
  const capacity=palette ? 1<<bits : 0;
  if (palette) tags.push([320,SHORT,3*capacity,0]);
  tags.push([338, SHORT, 1, 2]); // ExtraSamples: unassociated alpha
  const entryBytes=big ? 20 : 12, sizeBytes=big ? 8 : 2, linkBytes=big ? 8 : 4;
  const linkOffset=sizeBytes+tags.length*entryBytes, ifdSize=linkOffset+linkBytes;
  const inlineBits=channels*2<=linkBytes;
  const directory=new Uint8Array(ifdSize+(inlineBits ? 0 : channels*2)+capacity*6+64);
  const fields=new DataView(directory.buffer);
  if (big) fields.setBigUint64(0,BigInt(tags.length),true);
  else fields.setUint16(0,tags.length,true);

  let cursor=ifdSize;
  const bitsPerSample=ifdOffset+cursor;
  if (!inlineBits) {
    for (let channel=0; channel<channels; channel++,cursor+=2) fields.setUint16(cursor,bits,true);
  }
  const colorMapOffset=ifdOffset+cursor;
  if (palette) {
    for (let c=0;c<3;c++) for (let i=0;i<capacity;i++,cursor+=2) {
      const sample=i<palette.length ? Math.max(0,Math.min(65535,Math.round(palette[i][c]))) : 0;
      fields.setUint16(cursor,sample,true);
    }
  }
  const primaries=ifdOffset+cursor, whitePoint=primaries+48;
  // LibTIFF 4.0.8 stores the native float chromaticities over UINT32_MAX.
  for (const chromaticity of [0.64,0.33,0.3,0.6,0.15,0.06,0.3127,0.329]) {
    fields.setUint32(cursor,Math.floor(Math.fround(chromaticity)*0xffffffff),true);
    fields.setUint32(cursor+4,0xffffffff,true);
    cursor+=8;
  }
  const specialValues={258:bitsPerSample,318:whitePoint,319:primaries,320:colorMapOffset};
  tags.forEach(([tag,type,count,value],i)=>{
    const at=sizeBytes+i*entryBytes, start=at+4+linkBytes;
    fields.setUint16(at,tag,true);
    fields.setUint16(at+2,type,true);
    offsetTo(fields,at+4,count,big);
    if (tag===258 && inlineBits) {
      for (let c=0; c<channels; c++) fields.setUint16(start+2*c,bits,true);
    } else offsetTo(fields,start,specialValues[tag]??value,big);
  });
  return {directory,fields,linkOffset};
}

function tiffFile(pages,big=false) {
  const header=new Uint8Array(big ? 16 : 8);
  header.set(big ? [0x49,0x49,43,0,8,0] : [0x49,0x49,42,0]);
  const parts=[header];
  let at=header.length, link={fields:new DataView(header.buffer), linkOffset:big ? 8 : 4};
  for (const page of pages) {
    const padding=new Uint8Array(page.pixels.length&1);
    const ifdOffset=at+page.pixels.length+padding.length;
    offsetTo(link.fields,link.linkOffset,ifdOffset,big);
    link=directoryFor(page,at,ifdOffset,big,pages.length);
    parts.push(page.pixels,padding,link.directory);
    at=ifdOffset+link.directory.length;
  }
  return new Blob(parts,{type:'image/tiff'});
}

export function tiffStrip(pixels,width,height,channels,bits,photometric,palette) {
  return tiffFile([{pixels,width,height,channels,bits,photometric,palette}]);
}
