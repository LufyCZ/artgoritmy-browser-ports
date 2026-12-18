import { encodeIndices } from './Lzw.mjs';
import { adaptiveGifPalette } from './WindowsPalette.mjs';
import { nearestIndex, readWindowsGif } from './WindowsRaster.mjs';

const loopOnce = Uint8Array.of(
  0x21, 0xff, 11, ...Array.from('NETSCAPE2.0', c => c.charCodeAt(0)), 3, 1, 1, 0, 0,
);
const gif89a = [71, 73, 70, 56, 57, 97];

function ditherComposite(data, width, height, palette, alphaIndex = -1) {
  const results = new Uint8Array(width * height);
  // Serpentine Floyd–Steinberg with signed fixed-point errors. WIC indexes
  // its nearest-color table with the corrected RGB high nibbles, then
  // propagates the difference from the actual palette color (not the cell).
  const cache = new Int16Array(4096).fill(-1);
  let current = new Int32Array((width + 2) * 3), next = new Int32Array(current.length);
  for (let y = 0; y < height; y++) {
    const step = y & 1 ? 1 : -1;
    for (let i = 0; i < width; i++) {
      const x = step > 0 ? i : width - 1 - i, out = y * width + x;
      const e = (x + 1) * 3, p = out * 4;
      const r = Math.max(0, Math.min(255, ((data[p] << 4) + current[e]) >> 4));
      const g = Math.max(0, Math.min(255, ((data[p + 1] << 4) + current[e + 1]) >> 4));
      const b = Math.max(0, Math.min(255, ((data[p + 2] << 4) + current[e + 2]) >> 4));
      const cell = ((r & 0xf0) << 4) | (g & 0xf0) | (b >> 4);
      let index = cache[cell];
      if (index < 0) index = cache[cell] = nearestIndex(palette, -1, r, g, b, 255);
      results[out] = alphaIndex >= 0 && data[p + 3] === 0 ? alphaIndex : index;
      for (let channel = 0; channel < 3; channel++) {
        const error = (channel === 0 ? r : channel === 1 ? g : b) - palette[index * 3 + channel];
        current[e + channel + 3 * step] += 7 * error;
        next[e + channel - 3 * step] += 3 * error;
        next[e + channel] += 5 * error;
        next[e + channel + 3 * step] += error;
      }
    }
    [current, next] = [next, current];
    next.fill(0);
  }
  return results;
}

function encodeGif(bytes, gif, indices, transparent, dynamicTable = null) {
  const { global, first, comments } = gif;
  // The GDI+ writer uses the original global table if present, even when
  // a local table supplied the colors used to display the decoded pixels.
  const table = dynamicTable ?? global ?? first.local;
  const bits = Math.max(2, Math.ceil(Math.log2(table.length / 3)));
  const paletteLength = 3 << bits;
  const header = new Uint8Array(13 + (dynamicTable ? 0 : paletteLength));
  header.set(gif89a);
  header.set(bytes.subarray(6, 10), 6);
  header[10] = dynamicTable ? 0x70 : (global ? 0x80 : 0xf0) | (bits - 1);
  header[11] = global ? bytes[11] : 0;
  if (!dynamicTable) header.set(table, 13);

  const control = Uint8Array.of(0x21, 0xf9, 4, transparent >= 0 ? 1 : 0,
    first.control?.[1] ?? 0, first.control?.[2] ?? 0, Math.max(0, transparent), 0);
  const image = Uint8Array.of(0x2c, 0, 0, 0, 0, ...bytes.subarray(6, 10), dynamicTable ? 0x80 | (bits - 1) : 0);
  // The GDI+ global-table path starts with 8-bit codes even for small
  // palettes. The local-table writer uses the palette depth. Both clear the
  // dictionary two entries before the standard 4096-code limit.
  const minBits = dynamicTable ? bits : 8;
  const parts = [header, ...comments, loopOnce, control, image];
  if (dynamicTable) {
    const local = new Uint8Array(paletteLength);
    local.set(table);
    parts.push(local);
  }
  return new Blob(gifImageData(parts,indices,minBits), { type: 'image/gif' });
}

function gifImageData(parts,indices,minBits) {
  const codes = encodeIndices(indices,minBits,4094);
  parts.push(Uint8Array.of(minBits));
  for (let offset = 0; offset < codes.length; offset += 255) {
    const part = codes.subarray(offset, offset + 255);
    parts.push(Uint8Array.of(part.length), part);
  }
  parts.push(Uint8Array.of(0,0x3b));
  return parts;
}

function encodeComposite(bytes, gif, data, transparent) {
  const {width, height, global} = gif;
  if (global) return encodeGif(bytes, gif, ditherComposite(data, width, height, global), transparent);

  // Without a source global table the encoder puts a generated palette on
  // the image descriptor. In this 32-bit path WIC always reserves a trailing
  // transparent entry, even if the image's pixels happen to be fully opaque.
  // Small color sets retain the first occurrence of each RGB.
  const unique = new Set(), colors = [];
  let palette;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], key = r << 16 | g << 8 | b;
    if (!unique.has(key)) { unique.add(key); colors.push(r,g,b); }
    if (unique.size > 255) { palette = adaptiveGifPalette(data); break; }
  }
  palette ??= Uint8Array.from(colors);
  const indices = ditherComposite(data, width, height, palette, palette.length / 3);
  const table = new Uint8Array(palette.length + 3);
  table.set(palette);
  return encodeGif(bytes, gif, indices, transparent, table);
}

export function encodeWindowsGifSource(bytes, source = readWindowsGif(bytes)) {
  if (!source) return null;
  const {gif,data,indexed,transparent,indices,flattened} = source;
  return flattened ? encodeComposite(bytes,gif,data,transparent)
    : indexed && !gif.otherExtensions ? encodeGif(bytes,gif,indices,transparent)
      : new Blob([bytes], {type:'image/gif'});
}

const halftone = Uint8Array.from({length:252*3},(_,i)=>{
  const slot=Math.floor(i/3);
  if(i%3===0)return Math.round(Math.floor(slot/42)*255/5);
  if(i%3===1)return Math.round(Math.floor(slot/6)%7*255/6);
  return slot%6*51;
});
const cubeTail=[192,192,192,128,128,128,128,0,0,0,128,0,0,0,128,128,128,0,128,0,128,0,128,128];
const cube224 = Uint8Array.from({length:224*3},(_,i)=>{
  if(i>=648)return cubeTail[i-648];
  const slot=Math.floor(i/3);
  return 51*(i%3===0?Math.floor(slot/36):i%3===1?Math.floor(slot/6)%6:slot%6);
});

export function encodeWindowsGifBitmap({width,height,data},{indexed}={}) {
  if (width<1 || height<1 || width>65535 || height>65535) throw new Error('A generic error occurred in GDI+.');
  const dims=[width&255,width>>8,height&255,height>>8];
  const header=new Uint8Array(13+768);
  header.set([...gif89a,...dims,0xf7,0,0]);
  const palette=indexed?(indexed.depth===8?indexed.palette:cube224):halftone;
  header.set(palette,13);
  const parts=[header];
  // The generic color path writes a transparent slot, but no source
  // pixels select it. Even zero-alpha pixels contribute their straight RGB.
  if(!indexed)parts.push(Uint8Array.of(0x21,0xf9,4,1,0,0,252,0));
  parts.push(Uint8Array.of(0x2c,0,0,0,0,...dims,0));
  let indices;
  if(indexed?.depth===8)indices=indexed.indices;
  else if(indexed){
    // For packed sources Windows maps each palette entry once, without
    // diffusing the error into adjacent pixels.
    const remap=Uint8Array.from({length:indexed.palette.length/3},(_,i)=>
      nearestIndex(palette,-1,indexed.palette[3*i],indexed.palette[3*i+1],indexed.palette[3*i+2],255));
    indices=Uint8Array.from(indexed.indices,index=>remap[index]);
  }else indices=ditherComposite(data,width,height,palette);
  gifImageData(parts,indices,8);
  const out=new Uint8Array(parts.reduce((size,part)=>size+part.length,0));
  let at=0;
  for(const part of parts){out.set(part,at);at+=part.length;}
  return out;
}
