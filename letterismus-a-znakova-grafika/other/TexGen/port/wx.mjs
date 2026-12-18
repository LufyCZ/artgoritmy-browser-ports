import { deflate } from '../../../../_runtime/pako/deflate.mjs';
import { encodeJpeg } from '../../../../_runtime/ijg/Jpeg.mjs';
import { jpegFrame, usesVerticalChromaOnly } from '../../../../_runtime/libjpeg/header.mjs';
import { decodeJpegWithEofRecovery } from '../../../../_runtime/libjpeg/recovery.mjs';
import { decodeIndices } from '../../../../_runtime/gif/Lzw.mjs';
import { bitmap, bitmapToImage, WxImageWarning, MSVCRTRandom } from './common.mjs';
import { gdiStrike, isGdiBitmapStrike, loadGdiStrike, loadGdiTextTable, paintGdiBitmapText, paintGdiText } from './GdiClearType.mjs';
import {decodeWxPcx,decodeWxPnm} from './WxLegacyRaster.mjs';
import {decodeWxTarga} from './WxTarga.mjs';
import {decodeWxAni} from './WxAni.mjs';
import {decodeWxXpm} from './WxXpm.mjs';
import {decodeWxTiff} from './WxTiff.mjs';

// The wxWidgets functions used by TexGen; no image scaling or alpha compositing.
export function rgba(bmp) {
  const out = new Uint8ClampedArray(bmp.width * bmp.height * 4);
  for (let i = 0, j = 0; i < bmp.pixels.length; i += 3, j += 4) {
    const white = bmp.alpha ? 255 - bmp.alpha[i / 3] : 0;
    out[j] = bmp.pixels[i] + white; out[j + 1] = bmp.pixels[i + 1] + white; out[j + 2] = bmp.pixels[i + 2] + white; out[j + 3] = 255;
  }
  return out;
}

export function pointPixels(pointSize) { return Math.trunc(pointSize * 96 / 72 + 0.5); }

// Win32 colour-dialog HLS uses 0..240, with hue 160 for achromatic colours.
export function RGBtoHLS([r, g, b]) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), diff = max - min, sum = max + min;
  const l = Math.trunc((sum * 240 + 255) / 510);
  if (!diff) return [160, l, 0];
  const s = l <= 120 ? Math.trunc((diff * 240 + sum / 2) / sum) : Math.trunc((diff * 240 + (510 - sum) / 2) / (510 - sum));
  const delta = v => Math.trunc(((max - v) * 40 + Math.trunc(diff / 2)) / diff);
  let h = r === max ? delta(b) - delta(g) : g === max ? 80 + delta(r) - delta(b) : 160 + delta(g) - delta(r);
  if (h < 0) h += 240;
  if (h >= 240) h -= 240;
  return [h, l, s];
}
export function HLStoRGB([h, l, s]) {
  if (!s) { const v = Math.trunc(l * 255 / 240); return [v, v, v]; }
  const m2 = l <= 120 ? Math.trunc((l * (240 + s) + 120) / 240) : l + s - Math.trunc((l * s + 120) / 240);
  const m1 = 2 * l - m2;
  const hue = v => {
    if (v < 0) v += 240;
    if (v > 240) v -= 240;
    if (v < 40) return m1 + Math.trunc(((m2 - m1) * v + 20) / 40);
    if (v < 120) return m2;
    if (v < 160) return m1 + Math.trunc(((m2 - m1) * (160 - v) + 20) / 40);
    return m1;
  };
  return [h + 80, h, h - 80].map(v => Math.trunc((hue(v) * 255 + 120) / 240));
}

export function fontCSS(f) {
  const generic = /times|georgia|serif/i.test(f.faceName) && !/sans/i.test(f.faceName) ? 'serif' : /courier|mono/i.test(f.faceName) ? 'monospace' : 'sans-serif';
  const family = JSON.stringify(f.faceName);
  // Used for the font dialog sample and for uncaptured fonts or glyphs.
  return `${f.style} ${pointPixels(f.pointSize) || 16}px ${family}, ${generic}`;
}

// Binary mask for fonts without a captured GDI strike.
export function stampMask(bmp, mask, width, height, x, y, color) {
  for (let j = Math.max(0, -y); j < Math.min(height, bmp.height - y); j++) {
    for (let i = Math.max(0, -x); i < Math.min(width, bmp.width - x); i++) {
      if (mask[(j * width + i) * 4 + 3] < 128) continue;
      const dest = ((y + j) * bmp.width + x + i) * 3;
      bmp.pixels[dest] = color[0]; bmp.pixels[dest + 1] = color[1]; bmp.pixels[dest + 2] = color[2];
      if (bmp.alpha) bmp.alpha[dest / 3] = 0; // GDI text writes RGB and clears the DIB pixel's alpha byte.
    }
  }
}

export class wxTextDC {
  constructor() {
    this.surface = document.createElement('canvas');
    this.dc = this.surface.getContext('2d', { willReadFrequently: true });
  }
  PrepareGeneration(data, random) {
    this.strikes = new Map();
    if (!data.charset) return;
    const font = data.font;
    const planned = new Set();
    // Prefetch only the point sizes used by this operation. The lookahead
    // uses a copy of the RNG; the real draws still occur in Canvas order.
    const preview = new MSVCRTRandom(random.state);
    for (let i=0;i<data.num_chars;i++) {
      preview.rand();
      const points = font.pointSize+preview.rand()%(data.random_enl+1);
      preview.rand();
      preview.rand();
      const strike = gdiStrike({...font,pointSize:points});
      if (strike) planned.add(strike.key);
    }
    if (!planned.size) return;
    const table = [...planned].some(key => !isGdiBitmapStrike(key)) ? loadGdiTextTable() : null;
    return Promise.all([table, ...Array.from(planned, async key =>
      [key,await loadGdiStrike(key)])]).then(([table,...entries]) => {
      this.gdiTable = table;
      this.strikes = new Map(entries);
    });
  }
  SetFont(f) {
    this.f = { ...f };
    const strike = gdiStrike(f);
    this.gdi = strike && this.strikes?.get(strike.key);
    if (this.gdi) {
      this.gdiStyle = strike.style;
      return {width:strike.width,height:strike.height};
    }
    return this.SetFallbackFont();
  }
  SetFallbackFont() {
    const f = this.f;
    this.dc.font = fontCSS(f);
    const m = this.dc.measureText('Hg');
    this.ascent = Math.ceil(m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent);
    this.height = Math.max(1, this.ascent + Math.ceil(m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent));
    // GDI uses TEXTMETRIC.tmAveCharWidth, not the width of the chosen character.
    // shortcut: Canvas exposes no TEXTMETRIC; approximate the font's average advance until native GDI metrics exist.
    this.width = Math.max(1, Math.round(this.dc.measureText('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz').width / 52));
    return { width: this.width, height: this.height };
  }
  DrawText(bmp, ch, x, y, color) {
    if (ch === '\0' || ch === '\n' || ch === '\r' || ch === '\t') return;
    if (this.gdi) {
      const glyph = this.gdi.glyph(ch,this.gdiStyle);
      if (glyph) {
        if (glyph.bitmapStrike) paintGdiBitmapText(bmp,glyph,x,y,color);
        else paintGdiText(bmp,glyph,x,y,color,this.gdiTable);
        return;
      }
      this.SetFallbackFont();
    }
    const dc = this.dc;
    dc.font = fontCSS(this.f);
    const m = dc.measureText(ch);
    const margin = Math.ceil(Math.max(2, m.actualBoundingBoxLeft, m.actualBoundingBoxRight - m.width));
    const width = Math.max(1, Math.ceil(m.width) + margin * 2);
    const height = this.height + 4;
    this.surface.width = width;
    this.surface.height = height;
    dc.font = fontCSS(this.f);
    dc.textBaseline = 'alphabetic';
    dc.fillStyle = '#000';
    dc.fillText(ch, margin, this.ascent);
    const thickness = Math.max(1, Math.trunc((pointPixels(this.f.pointSize) || 16) / 14));
    if (this.f.underline) dc.fillRect(margin, this.ascent + 1, Math.round(m.width), thickness);
    if (this.f.strike) dc.fillRect(margin, Math.round(this.ascent * 0.6), Math.round(m.width), thickness);
    stampMask(bmp, dc.getImageData(0, 0, width, height).data, width, height, x - margin, y, color);
  }
}

export function encodeBMP(bmp) {
  const channels = bmp.alpha ? 4 : 3;
  const stride = Math.ceil(bmp.width * channels / 4) * 4;
  const out = new Uint8Array(54 + stride * bmp.height);
  const d = new DataView(out.buffer);
  out[0] = 66; out[1] = 77;
  d.setUint32(2, out.length, true); d.setUint32(10, 54, true); d.setUint32(14, 40, true);
  d.setInt32(18, bmp.width, true); d.setInt32(22, bmp.height, true);
  d.setUint16(26, 1, true); d.setUint16(28, channels * 8, true);
  d.setUint32(34, stride * bmp.height, true);
  for (let y = 0; y < bmp.height; y++) {
    for (let x = 0; x < bmp.width; x++) {
      const s = (y * bmp.width + x) * 3, t = 54 + (bmp.height - 1 - y) * stride + x * channels;
      out[t] = bmp.pixels[s + 2]; out[t + 1] = bmp.pixels[s + 1]; out[t + 2] = bmp.pixels[s];
      if (bmp.alpha) out[t + 3] = bmp.alpha[s / 3];
    }
  }
  return out;
}

// Match the bundled wxWidgets 2.8.10 RLE cursor, including its different
// row-end and vertical-delta behavior for the two indexed encodings.
function decodeIndexedBMPRLE(bytes,offset,width,height,bits,colors,fail,cursor) {
  const paletteStart = 54; // This wx handler reads from the 40-byte DIB boundary.
  if (colors < 1 || colors > 2**bits || paletteStart+colors*4 > offset || offset > bytes.length) fail();
  const palette = Array.from({length:colors},(_,i) => {
    const p = paletteStart+i*4;
    return Uint8Array.of(bytes[p+2],bytes[p+1],bytes[p]);
  });
  const bmp = bitmap(width,height);
  for (let i=0; i<bmp.pixels.length; i+=3) bmp.pixels.set(palette[0],i);

  const four = bits === 4;
  const next = () => bytes[offset++] ?? 255; // wxInputStream::GetC at EOF.
  let x=0, y=height-1;
  const put = index => {
    if (!palette[index]) fail();
    bmp.pixels.set(palette[index],(y*width+x++)*3);
  };
  const unpack = (value,i) => four ? (i%2 === 0 ? value>>4 : value&15) : value;
  while (y >= 0) {
    if (x >= width) {
      x=0;
      y--;
      continue;
    }
    const count=next(), code=next();
    if (count) {
      for (let i=0; i<count && x<width; i++) put(unpack(code,i));
    } else if (code === 0) {
      if (four && x !== 0) x=width;
    } else if (code === 1) {
      break;
    } else if (code === 2) {
      x+=next();
      y+=(four ? -1 : 1)*next();
      if (x > width || y < 0 || y >= height) fail();
    } else {
      if (code > width-x) fail();
      let value;
      for (let i=0; i<code; i++) {
        if (!four || i%2 === 0) value=next();
        put(unpack(value,i));
      }
      if ((four ? Math.ceil(code/2) : code)%2 !== 0) next();
    }
  }
  if (cursor) cursor.end=offset;
  return bmp;
}

export function decodeBMP(bytes) { return decodeWxBmpRaster(bytes); }

function decodeWxBmpRaster(bytes,cursor) {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fail = () => { throw new Error('BMP: error in BMP image format.'); };
  if (bytes.length < 26 || d.getUint16(0, true) !== 0x4d42) fail();
  const offset = d.getUint32(10, true), header = d.getUint32(14, true);
  if (header !== 12 && (header < 40 || 14 + header > bytes.length)) fail();
  const width = header === 12 ? d.getUint16(18, true) : d.getInt32(18, true);
  const signedHeight = header === 12 ? d.getUint16(20, true) : d.getInt32(22, true);
  const height = Math.abs(signedHeight);
  const bits = d.getUint16(header === 12 ? 24 : 28, true);
  const compression = header === 12 ? 0 : d.getUint32(30, true);
  if (width < 1 || height < 1 || ![1, 4, 8, 16, 24, 32].includes(bits)) fail();
  if (compression === 1 || compression === 2) {
    if (bits !== (compression === 1 ? 8 : 4)) throw new Error("DIB Header: Encoding doesn't match bitdepth.");
    if (signedHeight < 1 || width > 32767 || height > 32767) fail();
    return decodeIndexedBMPRLE(bytes,offset,width,height,bits,d.getUint32(46,true) || 2**bits,fail,cursor);
  }
  // Keep the browser fallback for encodings outside the direct wx paths.
  if (compression !== 0 && compression !== 3) return null;
  const stride = Math.ceil(width * bits / 32) * 4;
  if (offset + stride * height > bytes.length) fail();
  if (cursor) cursor.end=offset+stride*height;
  const bmp = bitmap(width, height);
  // wxBMPHandler always supplies an alpha plane for 32-bit BMP. It only
  // copies the high byte for BI_RGB, leaving BI_BITFIELDS alpha zero.
  if (bits === 32) bmp.alpha = new Uint8Array(width * height);
  let masks = bits === 16 ? [0x7c00, 0x3e0, 0x1f] : [0xff0000, 0xff00, 0xff];
  if (compression === 3) {
    if (14 + 40 + 12 > bytes.length) fail();
    masks = [54, 58, 62].map(p => d.getUint32(p, true));
  }
  const channel = (v, mask) => {
    if (!mask) return 0;
    const shift = 31 - Math.clz32(mask & -mask);
    const width = 32 - Math.clz32(mask >>> shift);
    // The old wx handler left-aligns the masked sample, with no bit
    // replication or full-range scaling. An over-wide channel is zero.
    return width > 8 ? 0 : ((v & mask) >>> shift) << (8 - width);
  };
  for (let y = 0; y < height; y++) {
    const row = offset + (signedHeight < 0 ? y : height - 1 - y) * stride;
    for (let x = 0; x < width; x++) {
      const dest = (y * width + x) * 3;
      let col;
      if (bits <= 8) {
        const index = (bytes[row + (x * bits >> 3)] >> (8 - bits - x * bits % 8)) & ((1 << bits) - 1);
        const p = 14 + header + index * (header === 12 ? 3 : 4);
        if (p + 3 > offset) fail();
        col = [bytes[p + 2], bytes[p + 1], bytes[p]];
      } else if (bits === 24) {
        const p = row + x * 3;
        col = [bytes[p + 2], bytes[p + 1], bytes[p]];
      } else {
        const v = bits === 16 ? d.getUint16(row + x * 2, true) : d.getUint32(row + x * 4, true);
        col = masks.map(mask => channel(v, mask));
        if (bmp.alpha && compression === 0) bmp.alpha[dest / 3] = v >>> 24;
      }
      bmp.pixels.set(col, dest);
    }
  }
  return bmp;
}

// ICO and CUR share the archived wx DIB reader. The device-independent
// BMP half is followed by a separate bottom-up one-bit mask.
function decodeWxIcon(bytes,streamCursor) {
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const invalid=() => { throw new Error('ICO: Invalid icon index.'); };
  if (bytes.length<6) invalid();
  const entries=d.getUint16(4,true);
  if (!entries || 6+entries*16>bytes.length) invalid();
  let selected=0,widthBest=0,colorBest=0;
  for (let row=6; row<6+entries*16; row+=16) {
    const width=bytes[row],colors=bytes[row+2] || 255;
    if (width>=widthBest && colors>=colorBest) {
      selected=d.getUint32(row+12,true);
      widthBest=width;
      colorBest=colors;
    }
  }
  const unreadable=() => { throw new Error('Error in reading image DIB.'); };
  if (selected<6+entries*16 || selected+40>bytes.length) unreadable();
  const width=d.getInt32(selected+4,true),height=Math.trunc(d.getInt32(selected+8,true)/2);
  const bits=d.getUint16(selected+14,true),compression=d.getUint32(selected+16,true);
  if (width>32767) throw new Error('DIB Header: Image width > 32767 pixels for file.');
  if (height>32767) throw new Error('DIB Header: Image height > 32767 pixels for file.');
  if (![1,4,8,16,24,32].includes(bits)) throw new Error('DIB Header: Unknown bitdepth in file.');
  if (compression>3) throw new Error('DIB Header: Unknown encoding in file.');
  if (compression===3 && bits!==16 && bits!==32) throw new Error("DIB Header: Encoding doesn't match bitdepth.");
  if (width<1 || height<1 || width*height*4>0x7fffffff) unreadable();
  const colors=bits<=8 ? d.getUint32(selected+32,true) || 2**bits : 0;
  if (bits<=8 && colors>2**bits) unreadable();

  // Wrap the selected DIB so the BMP path reads its samples and also
  // reports where wx would start reading the stencil.
  const wrapped=new Uint8Array(14+bytes.length-selected);
  wrapped.set(bytes.subarray(selected),14);
  wrapped.set([66,77]);
  const header=new DataView(wrapped.buffer);
  header.setUint32(10,54+colors*4+(compression===3 ? 12 : 0),true);
  header.setUint32(14,40,true);
  header.setInt32(22,height,true);
  const cursor={};
  const image=decodeWxBmpRaster(wrapped,cursor);
  const pixelStride=4*Math.ceil(width/32);
  if (cursor.end+pixelStride*height>wrapped.length)
    throw new Error('ICO: Error in reading mask DIB.');
  if (streamCursor) streamCursor.end=selected+cursor.end-14+pixelStride*height;
  const pixels=image.pixels, seen=new Set();
  const key=(r,g,b) => r|(g<<8)|(b<<16);
  for (let p=0; p<pixels.length; p+=3) seen.add(key(pixels[p],pixels[p+1],pixels[p+2]));
  let r=1,g=0,b=0;
  while (seen.has(key(r,g,b))) {
    if (++r===255) {
      r=0;
      if (++g===255) { g=0; b++; }
    }
    if (b===255) throw new Error('No unused colour in image being masked.');
  }
  image.mask=[r,g,b];
  for (let y=0; y<height; y++) {
    const row=cursor.end+(height-1-y)*pixelStride;
    for (let x=0; x<width; x++) {
      if (wrapped[row+(x>>3)] & (128>>(x%8))) pixels.set(image.mask,3*(y*width+x));
    }
  }
  return image;
}

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = new Uint8Array(data.length + 12), d = new DataView(out.buffer);
  d.setUint32(0, data.length);
  out.set(new TextEncoder().encode(type), 4); out.set(data, 8);
  d.setUint32(out.length - 4, crc32(out.subarray(4, out.length - 4)));
  return out;
}
function concat(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let pos = 0;
  for (const part of parts) { out.set(part, pos); pos += part.length; }
  return out;
}
async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function encodePNG(bmp) {
  const {width,height,pixels,alpha,mask} = bmp;
  const withAlpha = Boolean(alpha || mask);
  const ihdr = new Uint8Array(13), d = new DataView(ihdr.buffer);
  d.setUint32(0, width); d.setUint32(4, height); ihdr[8] = 8; ihdr[9] = withAlpha ? 6 : 2;
  const channels = withAlpha ? 4 : 3, stride = width * channels;
  const raw = new Uint8Array((stride + 1) * height);
  let prev = new Uint8Array(stride), row = new Uint8Array(stride);
  const filtered = Array.from({length: 5}, () => new Uint8Array(stride));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x, at = x * channels;
      row[at] = pixels[p * 3]; row[at + 1] = pixels[p * 3 + 1]; row[at + 2] = pixels[p * 3 + 2];
      if (withAlpha) {
        const masked = mask && row[at] === mask[0] && row[at+1] === mask[1] && row[at+2] === mask[2];
        row[at+3] = masked ? 0 : (alpha?.[p] ?? 255);
      }
    }
    // libpng 1.2 scores a filter by the sum of absolute signed residues.
    // Ties retain the first candidate in PNG filter order.
    let best = 0, score = Infinity;
    for (let f = 0; f < 5; f++) {
      let sum = 0;
      for (let i = 0; i < stride; i++) {
        const a = i >= channels ? row[i - channels] : 0, b = prev[i], c = i >= channels ? prev[i - channels] : 0;
        const predictor = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >>> 1 : paeth(a, b, c);
        const byte = (row[i] - predictor) & 255;
        filtered[f][i] = byte;
        sum += byte < 128 ? byte : 256 - byte;
      }
      if (sum < score) { best = f; score = sum; }
    }
    const offset = y * (stride + 1);
    raw[offset] = best;
    raw.set(filtered[best], offset + 1);
    [prev,row] = [row,prev];
  }
  const compressed = deflate(raw, {level: 6, strategy: 1}); // zlib Z_FILTERED
  // png_write_IDAT shrinks the advertised window for small noninterlaced images.
  const bits = Math.max(8, Math.min(15, Math.ceil(Math.log2(raw.length))));
  const cmf = ((bits - 8) << 4) | 8, flg = compressed[1] & 0xe0;
  compressed[0] = cmf;
  compressed[1] = flg | ((31 - ((cmf * 256 + flg) % 31)) % 31);
  const chunks = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', ihdr),
    chunk('sBIT', new Uint8Array(channels).fill(8))];
  for (let offset = 0; offset < compressed.length; offset += 8192) {
    chunks.push(chunk('IDAT', compressed.subarray(offset, offset + 8192)));
  }
  chunks.push(chunk('IEND', new Uint8Array()));
  return concat(chunks);
}

export function paeth(a, b, c) {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}
export async function decodePNG(bytes) {
  const fail = () => { throw new Error("Couldn't load a PNG image - file is corrupted or not enough memory."); };
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 33 || bytes.subarray(0, 8).some((v, i) => v !== [137, 80, 78, 71, 13, 10, 26, 10][i])) fail();
  let width, height, depth, type, interlace, palette, transparency, ended = false;
  const compressed = [];
  for (let pos = 8; pos + 12 <= bytes.length;) {
    const n = d.getUint32(pos);
    if (pos + n + 12 > bytes.length) fail();
    const name = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8)), data = bytes.subarray(pos + 8, pos + 8 + n);
    if (crc32(bytes.subarray(pos + 4, pos + 8 + n)) !== d.getUint32(pos + 8 + n)) fail();
    if (name === 'IHDR') {
      if (n !== 13 || width !== undefined) fail();
      width = d.getUint32(pos + 8); height = d.getUint32(pos + 12);
      [depth, type] = data.subarray(8, 10); interlace = data[12];
      if (!width || !height || data[10] || data[11] || interlace > 1) fail();
    } else if (name === 'PLTE') { palette = data; }
    else if (name === 'tRNS') { transparency = data; }
    else if (name === 'IDAT') compressed.push(data);
    else if (name === 'IEND') { ended = true; break; }
    pos += n + 12;
  }
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (!ended || !channels || ![1, 2, 4, 8, 16].includes(depth) || (type !== 0 && type !== 3 && depth < 8) || (type === 3 && (depth === 16 || !palette))) fail();
  let raw;
  try { raw = await inflate(concat(compressed)); } catch { fail(); }
  const bmp = bitmap(width, height), bpp = Math.max(1, Math.ceil(channels * depth / 8));
  if (type === 4 || type === 6 || transparency) bmp.alpha = new Uint8Array(width * height).fill(255);
  const transparentValues = transparency && type !== 3 ? Array.from({ length: transparency.length / 2 }, (_, i) => (transparency[i * 2] << 8) | transparency[i * 2 + 1]) : null;
  const passes = interlace ? [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]] : [[0, 0, 1, 1]];
  let pos = 0;
  for (const [sx, sy, dx, dy] of passes) {
    const pw = Math.max(0, Math.ceil((width - sx) / dx)), ph = Math.max(0, Math.ceil((height - sy) / dy));
    if (!pw || !ph) continue;
    const stride = Math.ceil(pw * channels * depth / 8);
    let prev = new Uint8Array(stride);
    for (let y = 0; y < ph; y++) {
      if (pos + stride + 1 > raw.length) fail();
      const filter = raw[pos++], row = raw.slice(pos, pos + stride); pos += stride;
      if (filter > 4) fail();
      for (let i = 0; i < stride; i++) {
        const a = i >= bpp ? row[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
        row[i] = (row[i] + [0, a, b, Math.trunc((a + b) / 2), paeth(a, b, c)][filter]) & 255;
      }
      for (let x = 0; x < pw; x++) {
        const dest = ((sy + y * dy) * width + sx + x * dx) * 3;
        const sample = ch => {
          const bit = (x * channels + ch) * depth;
          if (depth >= 8) return row[bit >> 3]; // libpng strips the low byte of 16-bit channels.
          return (row[bit >> 3] >> (8 - depth - bit % 8)) & ((1 << depth) - 1);
        };
        const fullSample = ch => depth === 16 ? (row[(x * channels + ch) * 2] << 8) | row[(x * channels + ch) * 2 + 1] : sample(ch);
        let col;
        if (type === 3) {
          const p = sample(0) * 3;
          if (p + 3 > palette.length) fail();
          col = palette.subarray(p, p + 3);
          if (bmp.alpha) bmp.alpha[dest / 3] = transparency[sample(0)] ?? 255;
        } else if (type === 0 || type === 4) {
          const gray = sample(0) * (depth < 8 ? 255 / ((1 << depth) - 1) : 1);
          col = [gray, gray, gray];
        } else col = [sample(0), sample(1), sample(2)];
        if (type === 4 || type === 6) bmp.alpha[dest / 3] = sample(channels - 1);
        if (transparentValues?.every((v, ch) => fullSample(ch) === v)) bmp.alpha[dest / 3] = 0;
        bmp.pixels.set(col, dest);
      }
      prev = row;
    }
  }
  if (pos !== raw.length) fail();
  // wxPNGHandler prefers a colour mask when binary transparency has a single, unambiguous RGB colour.
  if (bmp.alpha) {
    let mask = null, partial = false;
    for (let p = 0; p < bmp.alpha.length; p++) {
      if (bmp.alpha[p] === 255) continue;
      if (bmp.alpha[p] !== 0) { partial = true; break; }
      const color = Array.from(bmp.pixels.subarray(p * 3, p * 3 + 3));
      if (!mask) mask = color;
      else if (mask.some((v, c) => v !== color[c])) { partial = true; break; }
    }
    if (mask && !partial) for (let p = 0; p < bmp.alpha.length; p++) {
      if (bmp.alpha[p] && mask.every((v, c) => bmp.pixels[p * 3 + c] === v)) { partial = true; break; }
    }
    if (!partial) { if (mask) bmp.mask = mask; delete bmp.alpha; }
  }
  return bmp;
}

export function gifLZW(bytes, minimum, count, { allowShort = false } = {}) {
  const fail = () => { throw new Error('GIF: error in GIF image format.'); };
  if (!Number.isInteger(minimum) || minimum < 2 || minimum > 8) fail();
  // wx publishes what it decoded and leaves the rest of the buffer unwritten.
  // Zero indices give that undefined area a stable fill instead of old memory.
  const out = new Uint8Array(count);
  let written = 0;
  decodeIndices(bytes, minimum, index => { out[written++] = index; }, count, fail, { allowShort });
  return out;
}

export function decodeGIF(bytes) {
  const fail = () => { throw new Error('GIF: error in GIF image format.'); };
  if (bytes.length < 13 || !['GIF87a', 'GIF89a'].includes(String.fromCharCode(...bytes.subarray(0, 6)))) fail();
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 13, globalPalette, transparent = -1, firstFrame = null;
  if (bytes[10] & 128) {
    const n = (1 << ((bytes[10] & 7) + 1)) * 3;
    if (pos + n > bytes.length) fail();
    globalPalette = bytes.slice(pos, pos + n); pos += n;
  }
  const blocks = (allowTruncated = false) => {
    const parts = [];
    while (pos < bytes.length) {
      const n = bytes[pos++];
      if (!n) return concat(parts);
      // The decoder consumes whole packets, not the available fragment of an
      // incomplete final packet. Finish the current frame with a warning.
      if (pos + n > bytes.length) break;
      parts.push(bytes.subarray(pos, pos + n)); pos += n;
    }
    if (!allowTruncated) fail();
    pos = bytes.length;
    return concat(parts);
  };
  while (pos < bytes.length) {
    const marker = bytes[pos++];
    if (marker === 0x3b) { if (firstFrame) return firstFrame; fail(); }
    if (marker === 0x21) {
      const label = bytes[pos++], data = blocks();
      if (label === 0xf9) {
        if (data.length !== 4) fail();
        transparent = data[0] & 1 ? data[3] : -1;
      }
    } else if (marker === 0x2c) {
      if (pos + 9 > bytes.length) fail();
      // wxGIFDecoder::ConvertToImage uses GetFrameSize, ignoring the logical screen and frame offset.
      const width = d.getUint16(pos + 4, true), height = d.getUint16(pos + 6, true), packed = bytes[pos + 8];
      pos += 9;
      let palette = globalPalette?.slice();
      if (packed & 128) {
        const n = (1 << ((packed & 7) + 1)) * 3;
        if (pos + n > bytes.length) fail();
        palette = bytes.slice(pos, pos + n); pos += n;
      }
      if (!palette || !width || !height) fail();
      const minimum = bytes[pos++], indices = gifLZW(blocks(true), minimum, width * height, { allowShort: true });
      if (transparent !== -1) {
        if (transparent * 3 + 3 > palette.length) fail();
        // wx 2.8 reserves magenta for its mask and shifts existing magenta entries to #ff00fe.
        for (let i = 0; i < palette.length; i += 3) {
          if (palette[i] === 255 && palette[i + 1] === 0 && palette[i + 2] === 255) palette[i + 2] = 254;
        }
        palette.set([255, 0, 255], transparent * 3);
      }
      const bmp = bitmap(width, height), rows = [];
      if (transparent !== -1) bmp.mask = [255, 0, 255];
      if (packed & 64) {
        for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let y = start; y < height; y += step) rows.push(y);
      } else for (let y = 0; y < height; y++) rows.push(y);
      for (let i = 0; i < indices.length; i++) {
        const index = indices[i] * 3;
        if (index + 3 > palette.length) fail();
        bmp.pixels.set(palette.subarray(index, index + 3), (rows[Math.trunc(i / width)] * width + i % width) * 3);
      }
      if (!firstFrame) firstFrame = bmp;
      transparent = -1;
    } else fail();
  }
  if (firstFrame) { firstFrame.warning = 'GIF: data stream seems to be truncated.'; return firstFrame; }
  fail();
}

async function decodeWxJPEG(bytes) {
  let decoded;
  try {
    const boxUpsampling = usesVerticalChromaOnly(jpegFrame(bytes));
    decoded = await decodeJpegWithEofRecovery(bytes, { boxUpsampling });
  } catch {
    throw new Error("JPEG: Couldn't load - file is probably corrupted.");
  }
  const { width, height, mode, data } = decoded;
  // The decoder consumes the stored orientation and sample colors. This is
  // the wxJPEGHandler path, not display through the browser's image pipeline.
  if (mode === 'RGB') return bitmap(width, height, data);
  const result = bitmap(width, height);
  if (mode === 'L') {
    for (let i = 0; i < data.length; i++) result.pixels.fill(data[i], 3 * i, 3 * i + 3);
  } else {
    // wx rounds the complement of the total ink coverage upwards.
    for (let i = 0, dest = 0; i < data.length; i += 4) {
      const light = 255 - data[i + 3];
      for (let channel = 0; channel < 3; channel++) {
        result.pixels[dest++] = Math.ceil((255 - data[i + channel]) * light / 255);
      }
    }
  }
  return result;
}

function loadWxBmp(bytes) {
  if (bytes.length<34) return decodeBMP(bytes);
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  // The archived handler always starts with the Windows DIB field
  // offsets. It does not interpret an OS/2 core header as 16-bit sizes.
  const width=d.getInt32(18,true),height=d.getInt32(22,true),bits=d.getUint16(28,true);
  if (width>32767) throw new Error('DIB Header: Image width > 32767 pixels for file.');
  if (height>32767) throw new Error('DIB Header: Image height > 32767 pixels for file.');
  if (![1,4,8,16,24,32].includes(bits)) throw new Error('DIB Header: Unknown bitdepth in file.');
  const compression=d.getUint32(30,true);
  if (compression>3) throw new Error('DIB Header: Unknown encoding in file.');
  if (compression===3 && bits!==16 && bits!==32) throw new Error("DIB Header: Encoding doesn't match bitdepth.");
  if (width<1 || height<1) {
    const error=new Error('Error in reading image DIB.');
    error.details="BMP: Couldn't allocate memory.\n"+error.message;
    throw error;
  }
  return decodeBMP(bytes);
}

export async function LoadFile(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  // wx registers BMP with its standard handlers and stops at the first
  // matching signature, even if that loader rejects the data.
  if (bytes[0]===66 && bytes[1]===77) return loadWxBmp(bytes);
  if (bytes[0]===137 && bytes[1]===80 && bytes[2]===78 && bytes[3]===71) return decodePNG(bytes);
  if (bytes[0] === 255 && bytes[1] === 216) return decodeWxJPEG(bytes);
  const tiff=await decodeWxTiff(bytes);
  if (tiff) return tiff;
  if (String.fromCharCode(...bytes.subarray(0, 3)) === 'GIF') return decodeGIF(bytes);
  const raster=decodeWxPnm(bytes) ?? decodeWxPcx(bytes);
  if (raster) return raster;
  // wx tries ICO/CUR before Targa. An ID-less raw RGB Targa starts
  // with the CUR signature and normally declares zero cursor entries.
  const icon=bytes[0]===0 && bytes[1]===0 && (bytes[2]===1 || bytes[2]===2) && bytes[3]===0;
  if (icon) return decodeWxIcon(bytes);
  const legacy=decodeWxAni(bytes,decodeWxIcon) ?? decodeWxTarga(bytes) ?? decodeWxXpm(bytes);
  if (legacy) return legacy;
  throw new WxImageWarning('No handler found for image type.');
}

export async function SaveFile(bmp, type) {
  if (!bmp) throw new Error('Invalid bitmap');
  if (type === 'gif') throw new Error('GIF: the handler is read-only!!');
  if (type === 'bmp') return new Blob([encodeBMP(bmp)], { type: 'image/bmp' });
  bmp = bitmapToImage(bmp);
  if (type === 'png') return new Blob([await encodePNG(bmp)], { type: 'image/png' });
  // wxJPEGHandler uses libjpeg defaults. Alpha is discarded after the
  // wxBitmap is converted to the straight RGB wxImage.
  const data = rgba({ ...bmp, alpha: undefined });
  return new Blob([encodeJpeg({width:bmp.width, height:bmp.height, data}, 75)], {type:'image/jpeg'});
}
