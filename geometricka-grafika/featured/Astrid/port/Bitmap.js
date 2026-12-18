import {decodeJpegWithEofRecovery} from '../../../../_runtime/libjpeg/recovery.mjs';
import {loadWindowsCmykGrid,windowsCmykToRgba} from '../../../../_runtime/gdip-jpeg/Cmyk.mjs';
import {readBmpRle} from '../../../../_runtime/gdip-bmp-rle.mjs';

export async function decodeJpegTile(bytes) {
  const {width,height,mode,data}=await decodeJpegWithEofRecovery(bytes);
  if(mode==='CMYK')return {width,height,pixels:windowsCmykToRgba(data,await loadWindowsCmykGrid()),bytes,tag:null};
  const pixels=new Uint8Array(width*height*4);
  for(let i=0,o=0;i<width*height;i++,o+=4){
    if(mode==='L')pixels[o]=pixels[o+1]=pixels[o+2]=data[i];
    else {
      pixels[o]=data[i*3];pixels[o+1]=data[i*3+1];pixels[o+2]=data[i*3+2];
    }
    pixels[o+3]=255;
  }
  return {width,height,pixels,bytes,tag:null};
}

// Bitmap.GetPixel/SetPixel use unpremultiplied ARGB; no canvas round-trip.
export function decodeBitmap(bytes) {
  bytes = new Uint8Array(bytes);
  if (bytes.length < 54) throw Error('Parameter is not valid.');
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (v.getUint16(0, true) !== 0x4d42 || v.getUint32(14, true) < 40) throw Error('Parameter is not valid.');
  const offset = v.getUint32(10, true), dibSize = v.getUint32(14, true);
  const width = v.getInt32(18, true), signedHeight = v.getInt32(22, true);
  const height = Math.abs(signedHeight), bpp = v.getUint16(28, true), compression = v.getUint32(30, true);
  const rle = dibSize === 40 && ((bpp === 4 && compression === 2) || (bpp === 8 && compression === 1));
  const alpha32 = dibSize === 108 && bpp === 32 && compression === 3 && bytes.length >= 122 &&
    v.getUint32(54, true) === 0xff0000 && v.getUint32(58, true) === 0xff00 &&
    v.getUint32(62, true) === 0xff && v.getUint32(66, true) === 0xff000000;
  if (width <= 0 || height <= 0 || ![1, 4, 8, 16, 24, 32].includes(bpp) ||
      (compression !== 0 && !(bpp === 16 && compression === 3) && !alpha32 && !rle)) throw Error('Parameter is not valid.');
  const stride = Math.ceil(width * bpp / 32) * 4;
  if (offset < 14 + dibSize || offset > bytes.length || (!rle && offset + height * stride > bytes.length))
    throw Error('Parameter is not valid.');
  if (rle) {
    const palette = 14 + dibSize, slots = 1 << bpp, colors = v.getUint32(46, true) || slots;
    const length = v.getUint32(34, true), end = length ? offset + length : bytes.length;
    if (signedHeight < 0 || width * height > 0x4000000 || v.getUint16(26, true) !== 1 ||
        colors > slots || palette + colors * 4 > offset || end > bytes.length) throw Error('Parameter is not valid.');
    const pixels = new Uint8Array(width * height * 4);
    // GDI+ initializes skipped pixels to opaque black, not palette index zero.
    for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
    readBmpRle(bytes, offset, end, width, height, bpp, (x, row, index) => {
      if (index >= colors) throw Error('Parameter is not valid.');
      const p = palette + 4 * index, to = ((height - 1 - row) * width + x) * 4;
      pixels[to] = bytes[p + 2]; pixels[to + 1] = bytes[p + 1]; pixels[to + 2] = bytes[p];
    });
    return {width, height, bpp, pixels, bytes, tag: null};
  }
  let greenBits = 5;
  if (compression === 3 && bpp === 16) {
    if (offset < 66 || bytes.length < 66 || v.getUint32(62, true) !== 0x001f) throw Error('Parameter is not valid.');
    const red = v.getUint32(54, true), green = v.getUint32(58, true);
    if (red === 0xf800 && green === 0x07e0) greenBits = 6;
    else if (red !== 0x7c00 || green !== 0x03e0) throw Error('Parameter is not valid.');
  }
  const expand5 = c => (c << 3) | (c >>> 2);
  const pixels = new Uint8Array(width * height * 4), palette = 14 + dibSize;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const row = offset + (signedHeight > 0 ? height - 1 - y : y) * stride;
    let p;
    if (bpp <= 8) {
      const bit = x * bpp;
      p = palette + ((bytes[row + (bit >> 3)] >> (8 - bpp - (bit & 7))) & ((1 << bpp) - 1)) * 4;
      if (p + 4 > offset) throw Error('Parameter is not valid.');
    } else if (bpp === 16) {
      // GDI+ expands the samples by replicating high bits, not by scaling
      // them through a floating-point 8-bit conversion.
      const packed = v.getUint16(row + 2 * x, true);
      const red = expand5((packed >>> (5 + greenBits)) & 31);
      const g = (packed >>> 5) & ((1 << greenBits) - 1);
      const green = greenBits === 6 ? (g << 2) | (g >>> 4) : expand5(g);
      pixels.set([red, green, expand5(packed & 31), 255], (y * width + x) * 4);
      continue;
    } else p = row + x * bpp / 8;
    pixels.set([bytes[p + 2], bytes[p + 1], bytes[p], alpha32 ? bytes[p + 3] : 255], (y * width + x) * 4);
  }
  return {width, height, bpp, pixels, bytes, tag: null};
}

export function recolor(img, foreground, background) {
  return img.map(current => {
    const clone = current.iconFrames?.at(-1) ?? current;
    if(clone.width<69 || clone.height<69) throw Error('Parameter must be positive and < Width.\nParameter name: x');
    // Drawing a multiframe ICO clone reactivates an original ARGB frame
    // after recoloring, replacing the modified clone pixels.
    if(current.iconFrames) return {...current,iconFrames:current.iconFrames.map(frame=>{
      const pixels=frame.pixels.slice();
      for(let i=0;i<pixels.length;i+=4) {
        for(let c=0;c<3;c++) pixels[i+c]=Math.round(pixels[i+c]*pixels[i+3]/255);
      }
      return {...frame,pixels,premultiplied:true};
    })};
    const pixels = current.pixels.slice();
    // Clone(..., Format24bppRgb) removes alpha before GetPixel compares ARGB values.
    for (let p = 3; p < pixels.length; p += 4) pixels[p] = 255;
    for (let i = 0; i < 69; i++) for (let j = 0; j < 69; j++) {
      const p = (i * current.width + j) * 4;
      if (pixels[p] === 0 && pixels[p+1] === 0 && pixels[p+2] === 0) pixels.set(foreground, p);
      else if (pixels[p] === 255 && pixels[p+1] === 255 && pixels[p+2] === 255) pixels.set(background, p);
    }
    return {...current, pixels};
  });
}

export function iconFrameForSize(frames, width, height) {
  const size=Math.max(width,height);
  const distance=frame=>Math.min(Math.abs(frame.width-size),Math.abs(frame.height-size));
  return frames.reduce((best,frame)=>distance(frame)<distance(best)?frame:best);
}

// Unlike Clone(Format24bppRgb) during export, the alphabet move uses
// new Bitmap(Image). GDI+ draws into a new transparent ARGB bitmap and
// reads back with a truncated 16.16 reciprocal.
export function copyTileBitmap(bitmap) {
  const copy={...bitmap,pixels:bitmap.pixels.slice(),memoryBitmap:true};
  delete copy.iconFrames;
  const {pixels}=copy;
  for(let i=0;i<pixels.length;i+=4) {
    const alpha=pixels[i+3];
    if(alpha===255)continue;
    const reciprocal=alpha?Math.floor(255*65536/alpha):0;
    for(let c=0;c<3;c++) {
      const premultiplied=Math.round(pixels[i+c]*alpha/255);
      pixels[i+c]=(premultiplied*reciprocal)>>>16;
    }
  }
  return copy;
}

export function encodeBitmap({width, height, pixels}) {
  const stride = width * 4, bytes = new Uint8Array(54 + stride * height), v = new DataView(bytes.buffer);
  v.setUint16(0, 0x4d42, true); v.setUint32(2, bytes.length, true); v.setUint32(10, 54, true);
  v.setUint32(14, 40, true); v.setInt32(18, width, true); v.setInt32(22, height, true);
  // Windows GDI+ writes zero biSizeImage for this uncompressed 32-bit bitmap.
  v.setUint16(26, 1, true); v.setUint16(28, 32, true);
  v.setInt32(38, 3780, true); v.setInt32(42, 3780, true);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const s = (y * width + x) * 4, d = 54 + (height - 1 - y) * stride + x * 4;
    bytes.set([pixels[s+2], pixels[s+1], pixels[s], pixels[s+3]], d);
  }
  return bytes;
}

export function gdiImageTransform(source, left, top, width, height) {
  // The archived executable requires x86. Its GDI+ rasterizer inverts the
  // rectangle transform as Singles, stores 16.16 coefficients, then uses
  // the top eight fraction bits for two independently rounded lerps.
  const f32 = Math.fround;
  const invArea = f32(1 / f32(source.width * source.height));
  const sx = f32(f32(width * source.height) * invArea);
  const sy = f32(f32(height * source.width) * invArea);
  const tx = f32(f32(f32(left * source.height) * source.width) * invArea);
  const ty = f32(f32(f32(top * source.width) * source.height) * invArea);
  const invDet = f32(1 / f32(sx * sy));
  const fixed = n => Math.floor(f32(f32(n * 65536) + 0.5));
  const dx = fixed(f32(sy * invDet)), dy = fixed(f32(sx * invDet));
  const u = fixed(f32(f32(-tx * sy) * invDet));
  const v = fixed(f32(f32(-ty * sx) * invDet));
  return {dx,dy,u,v};
}

export function gdiImageSample(position,step,offset) {
  const n=position*step+offset;
  return [Math.floor(n/65536),(n>>>8)&255];
}

export function gdiLerp(a,b,t) { return a+(((b-a)*t+128)>>8); }

export function drawImage(target, source, left, top, width, height) {
  if (source.iconFrames) source=iconFrameForSize(source.iconFrames,width,height);
  if (!source.premultiplied && width === source.width && height === source.height) {
    for (let y = Math.max(0, top); y < Math.min(target.height, top + height); y++) {
      const x = Math.max(0, left), end = Math.min(target.width, left + width);
      if (end > x) target.pixels.set(source.pixels.subarray(((y-top)*source.width+x-left)*4,((y-top)*source.width+end-left)*4),(y*target.width+x)*4);
    }
    return;
  }
  const {dx,dy,u,v}=gdiImageTransform(source,left,top,width,height),sample=gdiImageSample,lerp=gdiLerp;
  const topOfCanvas = Math.max(0, top), bottom = Math.min(target.height, top + height);
  const startX = Math.max(0, left), endX = Math.min(target.width, left + width);
  const columns = Array.from({length: Math.max(0, endX - startX)}, (_, i) => sample(startX + i, dx, u));
  // Out-of-bounds samples are premultiplied transparent black, including
  // just before the first texel. Reactivated ICO frames supply their alpha.
  const rgbaIndex = (x, y) => x < 0 || y < 0 || x >= source.width || y >= source.height
    ? -4 : (y * source.width + x) * 4;
  const data = source.pixels;
  const alphaAt = source.premultiplied ? index => data[index + 3] ?? 0 : index => index < 0 ? 0 : 255;
  for (let y = topOfCanvas; y < bottom; y++) {
    const [iy, fy] = sample(y, dy, v);
    for (let x = startX; x < endX; x++) {
      const [ix, fx] = columns[x - startX];
      const p = (y * target.width + x) * 4;
      const a = rgbaIndex(ix, iy), b = rgbaIndex(ix + 1, iy);
      const c = rgbaIndex(ix, iy + 1), d = rgbaIndex(ix + 1, iy + 1);
      let alpha = 255;
      if (source.premultiplied || a < 0 || b < 0 || c < 0 || d < 0) {
        alpha = lerp(lerp(alphaAt(a), alphaAt(b), fx), lerp(alphaAt(c), alphaAt(d), fx), fy);
      }
      for (let channel = 0; channel < 3; channel++) {
        const upper = lerp(data[a + channel] ?? 0, data[b + channel] ?? 0, fx);
        const lower = lerp(data[c + channel] ?? 0, data[d + channel] ?? 0, fx);
        const value = lerp(upper, lower, fy);
        target.pixels[p + channel] = Math.min(255, value + Math.round(target.pixels[p + channel] * (255 - alpha) / 255));
      }
      target.pixels[p + 3] = 255;
    }
  }
}
