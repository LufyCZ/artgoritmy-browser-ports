// Bitmap writers follow ImageMagick 7.0.6-7.
// Copyright 1999-2017 ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
import {assignBilevel} from './Bilevel.js';

function pack(data, width, height, inkIsBlack, lsbFirst, art) {
  let alreadyBilevel = true;
  for (let i=0; i<data.length; i+=4) {
    const r = data[i];
    if ((r !== 0 && r !== 255) || r !== data[i+1] || r !== data[i+2]) {
      alreadyBilevel = false;
      break;
    }
  }
  const mask = alreadyBilevel ? data : assignBilevel(data,width);
  const step = alreadyBilevel ? 4 : 1;
  const packedWidth = Math.ceil(width/8);
  const rowLength = packedWidth + (art ? packedWidth%2 : 0);
  const bytes = new Uint8Array(rowLength*height);
  for (let y=0, i=0; y<height; y++) {
    const row = y*rowLength;
    for (let x=0; x<width; x++, i+=step) {
      if ((mask[i] === 0) === inkIsBlack)
        bytes[row+(x>>3)] |= 1 << (lsbFirst ? x%8 : 7-x%8);
    }
    // ART repeats the first byte as the pad on odd-length rows.
    if (rowLength !== packedWidth) bytes[row+packedWidth] = bytes[row];
  }
  return bytes;
}

function wbmpDimension(value) {
  const bytes = [value & 127];
  while ((value >>>= 7) !== 0) bytes.unshift((value & 127) | 128);
  return bytes;
}

function xbm(raster, width, height, filename) {
  const tail = filename.split(/[\\/]/).at(-1);
  const dot = tail.lastIndexOf('.');
  const name = dot > 0 ? tail.slice(0,dot) : tail;
  const parts = [`#define ${name}_width ${width}\n#define ${name}_height ${height}\nstatic char ${name}_bits[] = {\n  `];
  const units = Array.from({length:256},(_,i) => `0x${i.toString(16).padStart(2,'0').toUpperCase()}, `);
  const rows = [];
  for (let i=0; i<raster.length; i+=12) {
    let row = '';
    const end = Math.min(i+12,raster.length);
    for (let j=i; j<end; j++) row += units[raster[j]];
    rows.push(end-i === 12 ? row+'\n  ' : row);
    if (rows.length === 1024) parts.push(rows.splice(0).join(''));
  }
  parts.push(rows.join(''),'};\n');
  return new Blob(parts,{type:'image/x-xbitmap'});
}

export function encodeMonochrome(data,width,height,format,filename) {
  const art = format === 'art';
  const inkIsBlack = !art && format !== 'wbmp';
  const lsbFirst = format === 'mono' || format === 'rgf' || format === 'xbm';
  if (format === 'rgf' && (width > 255 || height > 255))
    throw new Error(`Quantizer.exe: Dimensions must be less than 255x255 \`${filename}' @ error/rgf.c/WriteRGFImage/345`);
  const bytes = pack(data,width,height,inkIsBlack,lsbFirst,art);
  if (format === 'xbm') return xbm(bytes,width,height,filename);
  let prefix = [];
  if (format === 'rgf') prefix = [width,height];
  if (format === 'wbmp') prefix = [0,0,...wbmpDimension(width),...wbmpDimension(height)];
  if (format === 'otb') prefix = width >= 256 || height >= 256
    ? [16,width>>8,width,height>>8,height,1]
    : [0,width,height,1];
  if (art) prefix = [0,0,width,width>>8,0,0,height,height>>8];
  return new Blob([Uint8Array.from(prefix),bytes],{
    type:format === 'wbmp' ? 'image/vnd.wap.wbmp' : 'application/octet-stream',
  });
}
