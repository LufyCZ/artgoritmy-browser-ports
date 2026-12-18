// File-format adapters for the GDI+ codecs. Processing buffers stay straight BGRA.
import { Bitmap } from './gdi.js';
import { decodeFax } from './ccitt.js';
import { readWindowsGif, windowsGifPlayback } from '../../../../_runtime/gif/WindowsRaster.mjs';
import { encodeWindowsGifBitmap, encodeWindowsGifSource } from '../../../../_runtime/gif/WindowsEncode.mjs';
import { coalesceJpegIcc, decodeImportedJpeg, inspectJpeg, jpegIccProfile, jpegTiffQuantization, losslessJpeg, packJpegIcc, windowsCmykJpegIndex, windowsJpegIccPayload, windowsRgbJpegIndex } from '../../../../_runtime/gdip-jpeg/Import.mjs';
import { jpegWithMetadata, readImageMetadata, windowsGifExif, windowsGifTiffFields } from '../../../../_runtime/gdip-jpeg/Metadata.mjs';
import { decodeWindowsPngRaster } from '../../../../_runtime/gdip-png/DecodeAlpha.mjs';
import { encodeMemoryBmpPNG, windowsPngDensity } from '../../../../_runtime/gdip-png/MemoryBmp.mjs';
import { windowsOpaqueGray16 } from '../../../../_runtime/gdip-png/Gray16.mjs';
import { encodeJpeg } from '../../../../_runtime/ijg/Jpeg.mjs';
import { encodeTiff } from '../../../../_runtime/tiff/GdiEncode.mjs';
import { decodeTIFF as decodeWindowsTiff } from '../../../../_runtime/tiff/GdiDecode.mjs';
import { windowsLinearRgb16, windowsTiffRgb8 } from '../../../../_runtime/tiff/LinearRgb16.mjs';
import { readWindowsBmp } from '../../../../_runtime/gdip-bmp.mjs';
import { decodeGdiMetafileBitmap, gdiMetafileKind } from '../../../../_runtime/gdip-metafile.mjs';
import { jpegFrame, jpegHeaderSegments } from '../../../../_runtime/libjpeg/header.mjs';

export class MissingJpegScanError extends Error {
  constructor(){super('Parameter is not valid.');}
}
export function encodeBMP(bitmap) {
  const {bits=32,palette,indices,ppm=[3780,3780],whiteTail} = bitmap.sourceBmp ?? {};
  const w = bitmap.Width, h = bitmap.Height, stride = Math.ceil(w * bits / 32) * 4;
  const colors = palette ? palette.length / 4 : 0, offset = 54 + colors * 4;
  const out = new Uint8Array(offset + stride * h), v = new DataView(out.buffer);
  out.set([66, 77]); v.setUint32(2, out.length, true); v.setUint32(10, offset, true); v.setUint32(14, 40, true);
  v.setInt32(18, w, true); v.setInt32(22, h, true); v.setUint16(26, 1, true); v.setUint16(28, bits, true);
  // GDI+ writes zero for biSizeImage on these uncompressed DIBs.
  v.setInt32(38, ppm[0], true); v.setInt32(42, ppm[1], true);
  v.setUint32(46, colors, true); v.setUint32(50, colors, true);
  if (palette) out.set(palette,54);
  for (let y = 0; y < h; y++) {
    let dest = offset + (h - y - 1) * stride, src = y * w * 4;
    if (bits === 32) out.set(bitmap.data.subarray(src, src + w * 4),dest);
    else if (bits === 24) for (let x=0; x<w; x++, src+=4) {
      out[dest++]=bitmap.data[src]; out[dest++]=bitmap.data[src+1]; out[dest++]=bitmap.data[src+2];
    }
    else if (indices && bits===8) out.set(indices.subarray(y*w,(y+1)*w),dest);
    else if (indices) for(let x=0;x<w;x++){
      const bit=x*bits;
      out[dest+(bit>>3)]|=indices[y*w+x]<<(8-bits-(bit&7));
    }
    else for (let x=0; x<w; x++,src+=4) out[dest++]=bitmap.data[src]; // Grayscale JPEG
    if(whiteTail&&(w&7))out[dest+(w>>3)]|=(1<<(8-(w&7)))-1;
  }
  return out;
}
const grayscalePalette = Uint8Array.from({length:1024},(_,i)=>i%4===3 ? 255 : i>>2);
function indexedColors(bitmap) {
  const source=bitmap.sourceBmp;
  if(!source?.palette)return undefined;
  const palette=new Uint8Array(source.palette.length/4*3),alpha=new Uint8Array(palette.length/3);
  let alphaLength=0;
  for(let i=0;i<alpha.length;i++){
    const p=i*4;
    palette.set([source.palette[p+2],source.palette[p+1],source.palette[p]],i*3);
    alpha[i]=source.palette[p+3];
    if(alpha[i]!==255)alphaLength=i+1;
  }
  const indices=source.indices??Uint8Array.from({length:bitmap.Width*bitmap.Height},(_,i)=>bitmap.data[i*4]);
  return {indices,palette,depth:source.bits,alpha:alpha.subarray(0,alphaLength),whiteTail:source.whiteTail};
}
export function encodeTIFF(bitmap) {
  const {metadata,icc=[]}=bitmap.jpegSave??{};
  const rgba=straightRgba(bitmap);
  const fields=[...(bitmap.tiffFields??[]),...(metadata?.tiffFields??[])];
  const profile=metadata?.sourcePng?.color?.icc ?? jpegIccProfile(icc);
  if(profile)fields.push({tag:34675,type:7,values:profile});
  const generated={photo:2,depth:8,samples:bitmap.pngRgb||bitmap.sourceBmp?.bits===24?3:4,
    dpi:metadata?.pngDpi??metadata?.dpi??[96,96],unit:2};
  let source=bitmap.tiffProfile??generated;
  const indexed=bitmap.gifSource?null:indexedColors(bitmap);
  if(indexed&&!bitmap.tiffProfile){
    const slots=1<<indexed.depth;
    const palette=Array.from({length:slots*3},(_,i)=>(indexed.palette[3*(i%slots)+Math.floor(i/slots)]??0)*257);
    source={...generated,photo:3,samples:1,depth:indexed.depth,indices:indexed.indices,palette};
  }
  // GIFs become 32-bit TIFFs. The TIFF color map cannot represent the
  // transparent entry, so the file carries GIF metadata alongside RGBA.
  const result=encodeTiff({...rgba,source:{...source,fields}});
  return result??encodeTiff({...rgba,source:{...generated,fields}});
}
function straightRgba(bitmap) {
  const data = new Uint8Array(bitmap.data.length);
  for (let i=0; i<data.length; i+=4) {
    data[i]=bitmap.data[i+2]; data[i+1]=bitmap.data[i+1]; data[i+2]=bitmap.data[i]; data[i+3]=bitmap.data[i+3];
  }
  return {width:bitmap.Width,height:bitmap.Height,data};
}
export function encodeGIF(bitmap) {
  return encodeWindowsGifBitmap(straightRgba(bitmap),{indexed:indexedColors(bitmap)});
}
function encodePNG(bitmap) {
  const {metadata,icc=[]}=bitmap.jpegSave??{};
  const [x,y]=(metadata?.pngDpi??metadata?.dpi??[96,96]).map(windowsPngDensity);
  const source=bitmap.sourceBmp;
  const tiff=bitmap.tiffProfile;
  // GDI+ preserves RGB TIFF words on TIFF resave, but the PNG encoder
  // converts these 48-bit source channels into a linear-light 0–8192 range.
  const wide=tiff?.photo===2&&tiff.depth===16&&tiff.wideSamples?{
    channels:3,samples:Uint16Array.from(tiff.wideSamples,windowsLinearRgb16)
  }:undefined;
  return encodeMemoryBmpPNG(straightRgba(bitmap),{
    rgb:bitmap.pngRgb||source?.bits===24,reduceWindow:true, indexed:indexedColors(bitmap),wide,
    pixelsPerMeterX:x,pixelsPerMeterY:y,icc:jpegIccProfile(icc),color:metadata?.sourcePng?.color,text:metadata?.pngText,
    omitSRGB:metadata?.sourcePng?.srgb,omitDensity:metadata?.sourcePng?.hasDensity===false,
  });
}
function windowsTiffBitmap(decoded, metadata) {
  const source=decoded.source, {photo,depth,samples,indices,palette}=source;
  const bmp=Bitmap.fromImageData(decoded), ppm=metadata.dpi.map(dpi=>Math.round(dpi/.0254));
  bmp.tiffProfile=source;
  if(depth===16&&photo===2&&source.wideSamples){
    const wideSamples=samples===3?source.wideSamples:
      Uint16Array.from({length:decoded.width*decoded.height*3},(_,i)=>source.wideSamples[Math.floor(i/3)*samples+i%3]);
    bmp.tiffProfile={...source,samples:3,wideSamples};
    for(let i=0;i<wideSamples.length/3;i++){
      bmp.data[i*4]=windowsTiffRgb8(wideSamples[i*3+2]);
      bmp.data[i*4+1]=windowsTiffRgb8(wideSamples[i*3+1]);
      bmp.data[i*4+2]=windowsTiffRgb8(wideSamples[i*3]);
    }
    bmp.sourceBmp={bits:24,ppm};
  }else if(depth===16&&[0,1].includes(photo)&&source.wideSamples){
    for(let i=0;i<source.wideSamples.length;i++){
      const value=windowsOpaqueGray16(photo===0?65535-source.wideSamples[i]:source.wideSamples[i]);
      bmp.data[i*4]=bmp.data[i*4+1]=bmp.data[i*4+2]=value;
    }
    bmp.sourceBmp={bits:32,ppm};
  }else if(indices&&depth===1&&photo!==3){
    // The loaded DIB's monochrome palette is BlackIsZero.
    const indices=Uint8Array.from({length:decoded.width*decoded.height},(_,i)=>bmp.data[i*4]>>>7);
    bmp.sourceBmp={bits:1,palette:Uint8Array.of(0,0,0,255,255,255,255,255),indices,ppm,whiteTail:true};
  }else if(indices&&photo===3){
    const size=1<<depth;
    const bgra=Uint8Array.from({length:4*size},(_,i)=>i%4===3?255:Math.floor(palette[(2-i%4)*size+(i>>2)]/257));
    bmp.sourceBmp={bits:depth===2?4:depth,palette:bgra,indices,ppm};
  }else if(indices){
    const normalized=Uint8Array.from({length:decoded.width*decoded.height},(_,i)=>bmp.data[i*4]);
    bmp.sourceBmp={bits:8,palette:grayscalePalette,indices:normalized,ppm};
    bmp.tiffProfile={...source,photo:1,depth:8,indices:normalized};
  }else bmp.sourceBmp={bits:[2,6].includes(photo)&&samples===3?24:32,ppm};
  return bmp;
}
export async function saveImage(bitmap, filename) {
  // Cached encoder data may survive Dispose after a failed image replacement.
  bitmap._check();
  const ext = filename.split('.').pop().toUpperCase();
  if (ext == 'BMP') return bitmap.bmpOriginal??new Blob([encodeBMP(bitmap)], {type: 'image/bmp'});
  if (ext == 'GIF') {
    if (bitmap.gifSource) return encodeWindowsGifSource(bitmap.gifSource.bytes,bitmap.gifSource.raster);
    return new Blob([encodeGIF(bitmap)], {type: 'image/gif'});
  }
  if (ext == 'TIFF') return encodeTIFF(bitmap);
  // Image.Save falls back to PNG if GDI+ has no encoder for the requested format GUID.
  if (['PNG','EMF','EXIF','ICON','MEMORYBMP','WMF'].includes(ext)) {
    return encodePNG(bitmap);
  }
  const {metadata,icc,original} = bitmap.jpegSave ?? {};
  if (original) return original;
  const jpeg = encodeJpeg(straightRgba(bitmap),90,{dpi:metadata?.dpi??96});
  // Invalid physical JFIF density is re-encoded with a zeroed density tag.
  if (metadata?.badDensity) jpeg.fill(0,14,18);
  const pngProfile=metadata?.sourcePng?.color?.icc;
  const profilePackets=pngProfile ? packJpegIcc(pngProfile,windowsJpegIccPayload) : icc;
  return jpegWithMetadata(jpeg,metadata?.exif,profilePackets??undefined);
}
function unpackLZW(input) {
  let pos = 0, size = 9, next = 258, old = null, dict, out = [];
  const reset = () => { dict = Array.from({length: 256}, (_, i) => [i]); size = 9; next = 258; old = null; };
  reset();
  while (pos + size <= input.length * 8) {
    let code = 0; for (let b = 0; b < size; b++, pos++) code = (code << 1) | ((input[pos >> 3] >> (7 - (pos & 7))) & 1);
    if (code == 256) { reset(); continue; } if (code == 257) break;
    const entry = dict[code] || (code == next && old ? [...old, old[0]] : null);
    if (!entry) throw new Error('Parameter is not valid.');
    for (const value of entry) out.push(value);
    if (old && next < 4096) { dict[next++] = [...old, entry[0]]; if (next == (1 << size) - 1 && size < 12) size++; }
    old = entry;
  }
  return new Uint8Array(out);
}
export async function decodeTIFF(buffer) {
  const bytes = new Uint8Array(buffer), v = new DataView(buffer), le = bytes[0] == 73;
  const u16 = p => v.getUint16(p, le), u32 = p => v.getUint32(p, le);
  if (u16(2) != 42) throw new Error('Parameter is not valid.');
  const ifd = u32(4), fields = new Map();
  for (let i = 0; i < u16(ifd); i++) {
    const p = ifd + 2 + 12 * i, type = u16(p + 2), n = u32(p + 4), width = type == 3 ? 2 : type == 4 ? 4 : 1;
    const offset = n * width <= 4 ? p + 8 : u32(p + 8), values = [];
    for (let k = 0; k < n; k++) values.push(type == 3 ? u16(offset + k * 2) : type == 4 ? u32(offset + k * 4) : bytes[offset + k]);
    fields.set(u16(p), values);
  }
  const get = (tag, fallback) => fields.get(tag)?.[0] ?? fallback;
  const w = get(256), h = get(257), originalSamples = get(277, 1), compression = get(259, 1), originalPhoto = get(262, 1);
  const jpeg = compression == 7, samples = jpeg ? 3 : originalSamples, depth = jpeg ? 8 : get(258, 1), photo = jpeg ? 2 : originalPhoto;
  if (!w || !h || ![1,2,4,8,16].includes(depth) || ![0,1,2,3,4,6].includes(photo)) throw new Error('Parameter is not valid.');
  if (compression == 6 && fields.has(513)) {
    return Bitmap.fromBlob(new Blob([bytes.slice(get(513),get(513) + get(514))], {type:'image/jpeg'}));
  }
  const planar = get(284,1) == 2 && !jpeg, tiled = fields.has(324), rows = get(278,h);
  const blockW = tiled ? get(322) : w, blockH = tiled ? get(323) : rows;
  const across = Math.ceil(w / blockW), down = Math.ceil(h / blockH), blocks = across * down;
  const offsets = fields.get(tiled ? 324 : 273), counts = fields.get(tiled ? 325 : 279);
  if (!offsets || !counts || !blockW || !blockH) throw new Error('Parameter is not valid.');
  const values = new Uint16Array(w * h * samples), max = (1 << depth) - 1;
  for (let strip = 0; strip < offsets.length; strip++) {
    const plane = planar ? Math.trunc(strip / blocks) : 0, block = planar ? strip % blocks : strip;
    const left = (block % across) * blockW, top = Math.trunc(block / across) * blockH;
    const stripRows = tiled ? blockH : Math.min(blockH,h - top), channels = planar ? 1 : samples;
    const rowBytes = Math.ceil(blockW * channels * depth / 8);
    let raw = bytes.slice(offsets[strip], offsets[strip] + counts[strip]);
    if (get(266,1) == 2) raw = raw.map(n => { n = (n >> 4) | ((n & 15) << 4); n = ((n & 204) >> 2) | ((n & 51) << 2); return ((n & 170) >> 1) | ((n & 85) << 1); });
    if ([2,3,4].includes(compression)) raw = decodeFax(raw,blockW,stripRows,compression,get(compression == 3 ? 292 : 293,0));
    else if (compression == 32773) {
      const data = []; for (let p = 0; p < raw.length;) {
        const n = (raw[p++] << 24) >> 24;
        if (n >= 0) for (let i = 0; i <= n; i++) data.push(raw[p++]);
        else if (n != -128) { const value = raw[p++]; for (let i = 0; i < 1 - n; i++) data.push(value); }
      } raw = new Uint8Array(data);
    } else if (compression == 5) raw = unpackLZW(raw);
    else if (compression == 8 || compression == 32946) raw = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    else if (jpeg) {
      const tables = fields.get(347);
      if (tables) raw = new Uint8Array([...tables.slice(0,-2),...raw.slice(2)]);
      const decoded = await Bitmap.fromBlob(new Blob([raw],{type:'image/jpeg'}));
      raw = new Uint8Array(blockW * stripRows * 3);
      for (let y = 0; y < stripRows; y++) for (let x = 0; x < blockW; x++) {
        const from = (y * decoded.Width + x) * 4;
        raw.set([decoded.data[from + 2],decoded.data[from + 1],decoded.data[from]],(y * blockW + x) * 3);
      }
    } else if (compression != 1) throw new Error('Parameter is not valid.');
    if (photo == 6 && !planar && depth == 8) {
      const [sx,sy] = fields.get(530) || [2,2], unpacked = new Uint8Array(blockW * stripRows * 3);
      let p = 0;
      for (let y = 0; y < stripRows; y += sy) for (let x = 0; x < blockW; x += sx) {
        const cb = raw[p + sx * sy], cr = raw[p + sx * sy + 1];
        for (let yy = 0; yy < sy; yy++) for (let xx = 0; xx < sx; xx++) if (x + xx < blockW && y + yy < stripRows) {
          unpacked.set([raw[p + yy * sx + xx],cb,cr],((y + yy) * blockW + x + xx) * 3);
        }
        p += sx * sy + 2;
      }
      raw = unpacked;
    }
    if (raw.length < stripRows * rowBytes) throw new Error('Parameter is not valid.');
    const sample = (row,i) => {
      const bit = i * depth, offset = row * rowBytes + (bit >> 3);
      return depth == 16 ? (le ? raw[offset] + raw[offset + 1] * 256 : raw[offset] * 256 + raw[offset + 1]) : (raw[offset] >> (8 - depth - (bit & 7))) & max;
    };
    for (let y = 0; y < stripRows; y++) {
      const previous = new Array(channels).fill(0);
      for (let x = 0; x < blockW; x++) for (let c = 0; c < channels; c++) {
        let value = sample(y,x * channels + c);
        if (get(317,1) == 2) value = (value + previous[c]) & max;
        previous[c] = value;
        if (left + x < w && top + y < h) values[((top + y) * w + left + x) * samples + (planar ? plane : c)] = value;
      }
    }
  }
  const orientation = get(274,1), rotated = orientation >= 5 && orientation <= 8;
  const result = new Bitmap(rotated ? h : w,rotated ? w : h), clamp = n => Math.min(255,Math.max(0,Math.round(n)));
  result.pngRgb=photo===2&&samples===3;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = values.subarray((y * w + x) * samples,(y * w + x + 1) * samples);
    let r,g,b,a = 255;
    if (photo == 2) { [r,g,b] = [...s].map(n => Math.trunc(n * 255 / max)); if (samples > 3) a = Math.trunc(s[3] * 255 / max); }
    else if (photo == 3) { const map = fields.get(320), n = 1 << depth; r = map[s[0]] >> 8; g = map[s[0] + n] >> 8; b = map[s[0] + n * 2] >> 8; }
    else if (photo == 4) { r = clamp(255 * (1 - s[0] / max) * (1 - s[3] / max)); g = clamp(255 * (1 - s[1] / max) * (1 - s[3] / max)); b = clamp(255 * (1 - s[2] / max) * (1 - s[3] / max)); }
    else if (photo == 6) { r = clamp(s[0] + 1.402 * (s[2] - 128)); g = clamp(s[0] - .344136 * (s[1] - 128) - .714136 * (s[2] - 128)); b = clamp(s[0] + 1.772 * (s[1] - 128)); }
    else { r = g = b = Math.trunc((photo == 0 ? max - s[0] : s[0]) * 255 / max); if (samples > 1) a = Math.trunc(s[1] * 255 / max); }
    if (get(338,2) == 1 && a > 0) { r = Math.min(255,Math.round(r * 255 / a)); g = Math.min(255,Math.round(g * 255 / a)); b = Math.min(255,Math.round(b * 255 / a)); }
    const [dx,dy] = [[x,y],[w-x-1,y],[w-x-1,h-y-1],[x,h-y-1],[y,x],[h-y-1,x],[h-y-1,w-x-1],[y,w-x-1]][orientation-1] || [x,y];
    result.data.set([b,g,r,a],(dy * result.Width + dx) * 4);
  }
  return result;
}

export async function loadImage(blob) {
  const header = new Uint8Array(await blob.slice(0,44).arrayBuffer());
  const metafile=gdiMetafileKind(header);
  if(metafile) {
    try {
      const {width,height,bgra}=await decodeGdiMetafileBitmap(await blob.arrayBuffer(),metafile);
      return new Bitmap(width,height,bgra);
    } catch { throw new Error('Parameter is not valid.'); }
  }
  if ((header[0] == 73 && header[1] == 73 && header[2] == 42) || (header[0] == 77 && header[1] == 77 && header[3] == 42)) {
    try {
      const buffer=await blob.arrayBuffer();
      const native=await decodeWindowsTiff(buffer,{sourceProfile:true}).catch(()=>null);
      const metadata=readImageMetadata(buffer);
      const bmp=native?.source?windowsTiffBitmap(native,metadata):await decodeTIFF(buffer);
      bmp.jpegSave={metadata};
      return bmp;
    } catch { throw new Error('Parameter is not valid.'); }
  }
  const supported = (header[0] == 66 && header[1] == 77) || (header[0] == 255 && header[1] == 216) ||
    (header[0] == 71 && header[1] == 73 && header[2] == 70) || (header[0] == 137 && header[1] == 80 && header[2] == 78 && header[3] == 71) ||
    (header[0] == 0 && header[1] == 0 && header[2] == 1 && header[3] == 0);
  if (!supported) throw new Error('Parameter is not valid.');
  const type = header[0] == 66 ? 'image/bmp' : header[0] == 255 ? 'image/jpeg' : header[0] == 71 ? 'image/gif' : header[0] == 137 ? 'image/png' : 'image/x-icon';
  if (type === 'image/gif') {
    try {
      const bytes = new Uint8Array(await blob.arrayBuffer()), gif = readWindowsGif(bytes);
      if (gif) {
        const bitmap = Bitmap.fromImageData({width:gif.width,height:gif.height,data:gif.data});
        bitmap.playback = windowsGifPlayback(gif);
        bitmap.gifSource = {bytes,raster:gif};
        bitmap.jpegSave = {metadata:{exif:windowsGifExif(gif.gif)}};
        bitmap.tiffFields = windowsGifTiffFields(gif.gif);
        if (gif.indexed) {
          const table = gif.gif.first.local ?? gif.gif.global;
          const palette = Uint8Array.from({length:table.length/3*4},(_,i)=>{
            const slot=i>>2, channel=i&3;
            return channel===3 ? (slot===gif.transparent ? 0 : 255) : table[slot*3+2-channel];
          });
          bitmap.sourceBmp = {bits:8,palette,indices:gif.indices};
        }
        return bitmap;
      }
    } catch { /* Invalid GIFs use the same error as other invalid images. */ }
    throw new Error('Parameter is not valid.');
  }
  if (type === 'image/jpeg') {
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const jpeg = await decodeImportedJpeg(bytes,{windowsCmyk:true,recoverEof:true}).catch(error=>{
      if(error.message==='image file is truncated'&&jpegFrame(bytes)){
        const segment=Array.from(jpegHeaderSegments(bytes)).at(-1)?.[1];
        if(segment&&segment.byteOffset+segment.length===bytes.byteOffset+bytes.length)
          throw new MissingJpegScanError();
      }
      throw new Error('Parameter is not valid.');
    });
    if(!jpeg.rgba)throw new Error('Parameter is not valid.');
    const bitmap = Bitmap.fromImageData({width:jpeg.width,height:jpeg.height,data:jpeg.rgba});
    // The BMP-save path truncates fractional EXIF rationals before
    // converting their units, unlike the metadata-preserving JPEG path.
    const metadata = readImageMetadata(buffer,{truncateExifDensity:true});
    const ppm = metadata.dpi.map(value=>Math.round(value/.0254));
    bitmap.sourceBmp = jpeg.mode==='L' ? {bits:8,palette:grayscalePalette,ppm} : {bits:24,ppm};
    const cmyk=jpeg.mode==='CMYK';
    const header=inspectJpeg(bytes,{normalizeForSave:jpeg.mode==='RGB'});
    const index=cmyk?windowsCmykJpegIndex(header):windowsRgbJpegIndex(header);
    const icc=cmyk?index.icc:coalesceJpegIcc(index.icc);
    if(icc!==index.icc && index.heads) {
      index.heads=index.heads.filter(segment=>!index.icc.includes(segment));
      // APP1 stays ahead of ICC, which precedes the coding tables.
      const firstTable=index.heads.findIndex(segment=>segment[1]!==0xe1);
      index.heads.splice(firstTable<0?index.heads.length:firstTable,0,...icc);
    }
    bitmap.jpegSave={metadata,icc,original:losslessJpeg(bytes,index,metadata,jpeg.mode)};
    bitmap.tiffFields=jpegTiffQuantization(index);
    // TIFF can keep the four original ink channels even though the
    // preview and processing path work on Windows-converted RGB.
    if(jpeg.cmyk)bitmap.tiffProfile={photo:5,depth:8,samples:4,cmykSamples:jpeg.cmyk,dpi:metadata.dpi,unit:2};
    return bitmap;
  }
  const buffer=await blob.arrayBuffer();
  let bitmap;
  if(type==='image/bmp') {
    let decoded;
    try { decoded=readWindowsBmp(new Uint8Array(buffer)); }
    catch { throw new Error('Parameter is not valid.'); }
    if(decoded) {
      bitmap=Bitmap.fromImageData(decoded);
      bitmap.bmpOriginal=decoded.originalFormat;
      bitmap.pngRgb=decoded.rgb;
      bitmap.jpegSave={metadata:readImageMetadata(buffer)};
      if(decoded.indexed) bitmap.sourceBmp=decoded.indexed;
      return bitmap;
    }
  }
  if(type==='image/png') {
    const raster=await decodeWindowsPngRaster(buffer).catch(()=>null);
    if(raster) {
      bitmap=Bitmap.fromImageData(raster);
      const metadata=readImageMetadata(buffer,{pngColorMetadata:true});
      const ppm=metadata.dpi.map(dpi=>Math.round(dpi/.0254));
      bitmap.jpegSave={metadata};
      // The original expands PNG tRNS to straight RGBA, unlike GIF's
      // indexed transparency. Opaque PNGs retain the palette and indices.
      if(raster.indices&&!raster.opacity?.length){
        const palette=Uint8Array.from({length:raster.palette.length/3*4},(_,i)=>
          i%4===3?255:raster.palette[(i>>2)*3+2-i%4]);
        bitmap.sourceBmp={bits:raster.depth===2?4:raster.depth,palette,indices:raster.indices,ppm};
      }else bitmap.sourceBmp={bits:raster.type===2&&raster.depth===8&&!raster.key?24:32,ppm};
      return bitmap;
    }
  }
  bitmap ??= await Bitmap.fromBlob(new Blob([buffer],{type}));
  if(type==='image/png' || type==='image/bmp') {
    bitmap.jpegSave={metadata:readImageMetadata(buffer,{pngColorMetadata:type==='image/png'})};
    bitmap.pngRgb=type==='image/png'
      ? new Uint8Array(buffer)[25]===2 && !bitmap.data.some((value,i)=>i%4===3&&value!==255)
      : buffer.byteLength>=54 && new DataView(buffer).getUint16(28,true)===24;
  }
  return bitmap;
}
export function readParameterText(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] == 255 && bytes[1] == 254 && bytes[2] == 0 && bytes[3] == 0 || bytes[0] == 0 && bytes[1] == 0 && bytes[2] == 254 && bytes[3] == 255) {
    const le = bytes[0] == 255, view = new DataView(buffer); let text = '';
    for (let p = 4; p + 3 < bytes.length; p += 4) {
      const point = view.getUint32(p, le); text += String.fromCodePoint(point > 0x10ffff || point >= 0xd800 && point <= 0xdfff ? 0xfffd : point);
    }
    if ((bytes.length - 4) % 4) text += '\ufffd';
    return text;
  }
  const encoding = bytes[0] == 255 && bytes[1] == 254 ? 'utf-16le' : bytes[0] == 254 && bytes[1] == 255 ? 'utf-16be' : 'utf-8';
  return new TextDecoder(encoding).decode(bytes);
}
