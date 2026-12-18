// GDI+ TIFF input adapter, including the shared TIFF fax decoder.
import { decodeFax } from './ccitt.mjs';
import { loadWindowsCmykGrid, windowsCmykToRgba } from '../gdip-jpeg/Cmyk.mjs';
import { decodeJpeg } from '../libjpeg/decoder.mjs';
const invalid = () => { throw new Error('Parameter is not valid.'); };
function need(bytes, offset, count) {
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(count) || offset < 0 || count < 0 || offset + count > bytes.length) invalid();
}
function unpackLZW(input, length) {
  let pos = 0, size = 9, next = 258, old = null, dict, written = 0;
  const out = new Uint8Array(length);
  const reset = () => { dict = Array.from({length: 256}, (_, i) => [i]); size = 9; next = 258; old = null; };
  reset();
  while (pos + size <= input.length * 8) {
    let code = 0;
    for (let b = 0; b < size; b++, pos++) code = (code << 1) | ((input[pos >> 3] >> (7 - (pos & 7))) & 1);
    if (code == 256) { reset(); continue; }
    if (code == 257) break;
    const entry = dict[code] || (code == next && old ? [...old, old[0]] : null);
    if (!entry || written + entry.length > length) invalid();
    out.set(entry, written); written += entry.length;
    if (old && next < 4096) { dict[next++] = [...old, entry[0]]; if (next == (1 << size) - 1 && size < 12) size++; }
    old = entry;
  }
  if (written != length) invalid();
  return out;
}
function unpackBits(input, length) {
  const out = new Uint8Array(length); let p = 0, written = 0;
  while (p < input.length) {
    const n = input[p++];
    if (n == 128) continue;
    const count = n < 128 ? n + 1 : 257 - n;
    need(input, p, n < 128 ? count : 1);
    if (written + count > length) invalid();
    if (n < 128) { out.set(input.subarray(p, p + count), written); p += count; }
    else out.fill(input[p++], written, written + count);
    written += count;
  }
  if (written != length) invalid();
  return out;
}
async function inflate(input, length) {
  const reader = new Blob([input]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const out = new Uint8Array(length); let written = 0;
  try {
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      if (written + value.length > length) invalid();
      out.set(value, written); written += value.length;
    }
    if (written != length) invalid();
    return out;
  } finally { await reader.cancel(); }
}
const reverseBits = n => {
  n = (n >> 4) | ((n & 15) << 4); n = ((n & 204) >> 2) | ((n & 51) << 2);
  return ((n & 170) >> 1) | ((n & 85) << 1);
};

export async function decodeTIFF(buffer, { sourceProfile = false, windowsCmyk = false } = {}) {
  const bytes = new Uint8Array(buffer), v = new DataView(buffer), le = bytes[0] == 73;
  need(bytes, 0, 8);
  const u16 = p => v.getUint16(p, le), u32 = p => v.getUint32(p, le);
  if (!((bytes[0] == 73 && bytes[1] == 73) || (bytes[0] == 77 && bytes[1] == 77)) || u16(2) != 42) invalid();
  // Bitmap(filename) selects the first directory/frame. Metadata and later pages are not drawn.
  const ifd = u32(4), fields = new Map(), cmykProperties = [];
  if (ifd < 8) invalid();
  need(bytes, ifd, 2);
  const ifdSize = 2 + 12 * u16(ifd) + 4;
  need(bytes, ifd, ifdSize);
  const used = new Set([256,257,258,259,262,266,273,277,278,279,284,292,293,317,320,322,323,324,325,338,339,347,512,513,514,515,519,520,521,529,530,532]);
  if (sourceProfile) for (const tag of [270,274,282,283,296]) used.add(tag);
  for (let i = 0; i < u16(ifd); i++) {
    const p = ifd + 2 + 12 * i, tag = u16(p), type = u16(p + 2), n = u32(p + 4);
    if (!used.has(tag)) {
      if(sourceProfile&&windowsCmyk&&((tag===34675&&type===7)||([0x5090,0x5091].includes(tag)&&type===3)))
        cmykProperties.push({tag,type,n,p});
      continue;
    }
    const width = type === 2 && tag === 270 ? 1 : {1:1,3:2,4:4,5:8,7:1}[type];
    if (!width || !n) invalid();
    const offset = n * width <= 4 ? p + 8 : u32(p + 8), values = [];
    need(bytes, offset, n * width);
    for (let k = 0; k < n; k++) {
      const q = offset + k * width;
      if (type == 5 && !u32(q + 4)) invalid();
      values.push(type == 3 ? u16(q) : type == 4 ? u32(q) : type == 5 ? u32(q) / u32(q + 4) : bytes[q]);
    }
    fields.set(tag, values);
  }
  const get = (tag, fallback) => fields.get(tag)?.[0] ?? fallback;
  const w = get(256), h = get(257), originalSamples = get(277,1), compression = get(259,1), originalPhoto = get(262,1), originalDepth = get(258,1);
  const jpeg = compression == 7, planarConfig = get(284,1), planar = planarConfig == 2;
  const samples = jpeg && !planar ? 3 : originalSamples, depth = jpeg ? 8 : originalDepth, photo = jpeg && !planar ? 2 : originalPhoto;
  if (!w || !h || w > 32767 || h > 32767 || ![1,2,4,8,16,32].includes(originalDepth) || fields.get(258)?.some(n => n != originalDepth)) invalid();
  if (!([0,1].includes(originalPhoto) && originalSamples == 1 || originalPhoto == 2 && [3,4].includes(originalSamples) && originalDepth <= 16 ||
    originalPhoto == 3 && originalSamples == 1 && originalDepth <= 8 || originalPhoto == 5 && originalSamples == 4 && [8,16].includes(originalDepth) ||
    originalPhoto == 6 && originalSamples == 3 && originalDepth == 8)) invalid();
  const sampleFormat = get(339,1), predictor = get(317,1), fillOrder = get(266,1);
  if (![1,2].includes(planarConfig) || ![1,2].includes(fillOrder) || ![1,2].includes(predictor) ||
    !(sampleFormat == 1 || sampleFormat == 3 && depth == 32) || fields.get(339)?.some(n => n != sampleFormat) || predictor == 2 && depth == 32) invalid();
  const fax = [2,3,4,32771].includes(compression);
  if (![1,2,3,4,5,6,7,8,32946,32771,32773].includes(compression) || fax && (depth != 1 || samples != 1)) invalid();
  const indexed = [0,1,3].includes(originalPhoto) && originalDepth <= 8;
  const sourceInfo = () => {
    const x = get(282), y = get(283);
    // Both axes are required for GDI+ to report the source resolution.
    const hasResolution = x > 0 && y > 0;
    return {
      photo: originalPhoto, depth: originalDepth, samples: originalSamples,
      description: fields.get(270), orientation: get(274),
      dpi: hasResolution ? [x,y] : [96,96], unit: hasResolution ? get(296,2) : 2,
    };
  };
  if (compression == 6) {
    const scanRange = originalPhoto === 6 && !planar && fields.get(273)?.length === 1
      ? (ifd === 8 ? [ifd + ifdSize, bytes.length] : [8, ifd])
      : null;
    const decoded = await decodeOldJPEG(bytes, fields, w, h, scanRange);
    if (decoded.width != w || decoded.height != h) invalid();
    decoded.indexed = indexed;
    if (sourceProfile) decoded.source = sourceInfo();
    return decoded;
  }
  const tiled = fields.has(324), rows = get(278,h);
  const blockW = tiled ? get(322) : w, blockH = tiled ? get(323) : rows;
  if (!blockW || !blockH) invalid();
  const across = Math.ceil(w / blockW), down = Math.ceil(h / blockH), blocks = across * down;
  const offsets = fields.get(tiled ? 324 : 273), counts = fields.get(tiled ? 325 : 279), parts = blocks * (planar ? samples : 1);
  if (!offsets || offsets.length != parts || counts && counts.length != parts || !counts && compression != 1) invalid();
  const values = depth == 32 ? new Float64Array(w * h * samples) : new Uint16Array(w * h * samples), max = 2 ** depth - 1;
  const palette = fields.get(320);
  if (photo == 3 && (!palette || palette.length < 3 * 2 ** depth)) invalid();
  const [sx,sy] = fields.get(530) || [2,2];
  if (photo == 6 && (![1,2,4].includes(sx) || ![1,2,4].includes(sy))) invalid();
  for (let strip = 0; strip < parts; strip++) {
    const plane = planar ? Math.trunc(strip / blocks) : 0, block = strip % blocks;
    const left = (block % across) * blockW, top = Math.trunc(block / across) * blockH;
    const stripRows = tiled ? blockH : Math.min(blockH,h - top), channels = planar ? 1 : samples;
    const xStep = photo == 6 && planar && plane > 0 ? sx : 1, yStep = photo == 6 && planar && plane > 0 ? sy : 1;
    const inputW = Math.ceil(blockW / xStep), inputRows = Math.ceil(stripRows / yStep), rowBytes = Math.ceil(inputW * channels * depth / 8);
    const expected = photo == 6 && !planar ? Math.ceil(blockW / sx) * Math.ceil(stripRows / sy) * (sx * sy + 2) : rowBytes * inputRows;
    const count = counts?.[strip] ?? expected;
    need(bytes, offsets[strip], count);
    let raw = bytes.slice(offsets[strip], offsets[strip] + count);
    if (fillOrder == 2 && !jpeg) raw = raw.map(reverseBits);
    if (fax) {
      raw = decodeFax(raw,blockW,stripRows,compression,get(compression == 3 ? 292 : 293,0));
    } else if (compression == 32773) raw = unpackBits(raw,expected);
    else if (compression == 5) raw = unpackLZW(raw,expected);
    else if (compression == 8 || compression == 32946) raw = await inflate(raw,expected);
    else if (jpeg) {
      const tables = fields.get(347);
      if (tables) {
        if (tables[0] != 255 || tables[1] != 216 || raw[0] != 255 || raw[1] != 216) invalid();
        const joined = new Uint8Array(tables.length - 2 + raw.length - 2);
        joined.set(tables.slice(0,-2)); joined.set(raw.subarray(2),tables.length - 2); raw = joined;
      }
      const decoded = await decodeJPEG(raw);
      if (decoded.width != inputW || decoded.height < inputRows) invalid();
      raw = new Uint8Array(inputW * inputRows * channels);
      for (let i = 0; i < inputW * inputRows; i++) raw.set(decoded.data.subarray(i * 4,i * 4 + channels),i * channels);
    }
    if (photo == 6 && !planar) {
      need(raw,0,expected);
      const unpacked = new Uint8Array(rowBytes * stripRows); let p = 0;
      for (let y = 0; y < stripRows; y += sy) for (let x = 0; x < blockW; x += sx) {
        const cb = raw[p + sx * sy], cr = raw[p + sx * sy + 1];
        for (let yy = 0; yy < sy; yy++) for (let xx = 0; xx < sx; xx++) if (x + xx < blockW && y + yy < stripRows) {
          unpacked.set([raw[p + yy * sx + xx],cb,cr],((y + yy) * blockW + x + xx) * 3);
        }
        p += sx * sy + 2;
      }
      raw = unpacked;
    }
    need(raw,0,inputRows * rowBytes);
    const view = new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
    const sample = (row,i) => {
      const bit = i * depth, offset = row * rowBytes + Math.trunc(bit / 8);
      return depth == 32 ? (sampleFormat == 3 ? view.getFloat32(offset,le) : view.getUint32(offset,le)) :
        depth == 16 ? view.getUint16(offset,le) : (raw[offset] >> (8 - depth - (bit & 7))) & max;
    };
    for (let y = 0; y < inputRows; y++) {
      const previous = new Array(channels).fill(0);
      for (let x = 0; x < inputW; x++) for (let c = 0; c < channels; c++) {
        let value = sample(y,x * channels + c);
        if (predictor == 2) value = (value + previous[c]) & max;
        previous[c] = value;
        for (let yy = 0; yy < yStep; yy++) for (let xx = 0; xx < xStep; xx++) {
          const dx = left + x * xStep + xx, dy = top + y * yStep + yy;
          if (dx < w && dy < h) values[(dy * w + dx) * samples + (planar ? plane : c)] = value;
        }
      }
    }
  }
  // Bitmap(filename) leaves orientation metadata unapplied; the source never calls RotateFlip.
  // Windows can expose converted RGB for drawing while keeping unchanged
  // TIFF ink samples for a subsequent save. Only the tested 8-bit path
  // uses the default Windows ink transform.
  const cmykSamples=windowsCmyk&&photo===5&&depth===8&&!jpeg?Uint8Array.from(values):undefined;
  const grid=cmykSamples?await loadWindowsCmykGrid().catch(()=>null):null;
  const data=grid?windowsCmykToRgba(cmykSamples,grid):null;
  const result = { width: w, height: h, data: data?new Uint8ClampedArray(data.buffer):new Uint8ClampedArray(w * h * 4), indexed };
  const clamp = n => Math.min(255,Math.max(0,Math.round(n)));
  const scale = n => sampleFormat == 3 ? clamp(n * 255) : depth > 8 ? Math.floor(n / 2 ** (depth - 8)) : Math.trunc(n * 255 / max);
  // GDI+ scales TIFF colormap words across the whole range, including
  // those attached to a packed 4-bit palette.
  const scalePalette = n => Math.floor(n / 257);
  const coefficients = fields.get(529) || [.299,.587,.114], reference = fields.get(532) || [0,255,128,255,128,255];
  if(!data)for (let i = 0; i < w * h; i++) {
    const s = values.subarray(i * samples,(i + 1) * samples); let r,g,b,a = 255;
    if (photo == 2) { [r,g,b] = [...s].map(scale); if (samples > 3 && depth <= 8) a = scale(s[3]); }
    else if (photo == 3) { const n = 2 ** depth; r = scalePalette(palette[s[0]]); g = scalePalette(palette[s[0] + n]); b = scalePalette(palette[s[0] + n * 2]); }
    else if (photo == 5) { r = clamp(255 * (1 - s[0] / max) * (1 - s[3] / max)); g = clamp(255 * (1 - s[1] / max) * (1 - s[3] / max)); b = clamp(255 * (1 - s[2] / max) * (1 - s[3] / max)); }
    else if (photo == 6) {
      const yy = (s[0] - reference[0]) * 255 / (reference[1] - reference[0]);
      const cb = (s[1] - reference[2]) * 127 / (reference[3] - reference[2]), cr = (s[2] - reference[4]) * 127 / (reference[5] - reference[4]);
      r = clamp(yy + (2 - 2 * coefficients[0]) * cr); b = clamp(yy + (2 - 2 * coefficients[2]) * cb);
      g = clamp((yy - coefficients[0] * (yy + (2 - 2 * coefficients[0]) * cr) - coefficients[2] * (yy + (2 - 2 * coefficients[2]) * cb)) / coefficients[1]);
    } else r = g = b = photo == 0 ? 255 - scale(s[0]) : scale(s[0]);
    if (get(338,2) == 1 && a > 0) { r = clamp(r * 255 / a); g = clamp(g * 255 / a); b = clamp(b * 255 / a); }
    result.data.set([r,g,b,a],i * 4);
  }
  if (sourceProfile) {
    result.source = {
      ...sourceInfo(),
      indices: indexed ? Uint8Array.from(values) : undefined,
      wideSamples: depth===16?values:undefined,
      palette,
    };
    if(cmykSamples){
      result.source.cmykSamples=cmykSamples;
      result.source.fields=cmykProperties.filter(entry=>entry.n).map(({tag,type,n,p})=>{
        const step=type===3?2:1, offset=n*step<=4?p+8:u32(p+8);
        need(bytes,offset,n*step);
        return {tag,type,values:type===3?Array.from({length:n},(_,i)=>u16(offset+i*2)):bytes.subarray(offset,offset+n)};
      });
    }
  }
  return result;
}

async function decodeOldJPEG(bytes, fields, width, height, scanRange) {
  const get = (tag, fallback) => fields.get(tag)?.[0] ?? fallback;
  const offsets = fields.get(273), counts = fields.get(279);
  if (offsets?.length == 1 && counts?.length == 1) {
    need(bytes,offsets[0],counts[0]);
    if (bytes[offsets[0]] == 255 && bytes[offsets[0] + 1] == 216) return decodeJPEG(bytes.subarray(offsets[0],offsets[0] + counts[0]));
  }
  if (fields.has(513)) {
    const offset = get(513), length = get(514,bytes.length - offset); need(bytes,offset,length);
    if (bytes[offset] == 255 && bytes[offset + 1] == 216) return decodeJPEG(bytes.subarray(offset,offset + length));
  }
  if (get(512,1) != 1) invalid();
  const out = [255,216];
  const marker = (id, data) => { out.push(255,id,(data.length + 2) >> 8,(data.length + 2) & 255); for (const n of data) out.push(n); };
  const samples = get(277,1), [sx,sy] = fields.get(530) || [2,2];
  if ([2,5].includes(get(262))) marker(238,[65,100,111,98,101,0,100,0,0,0,0,0]);
  const q = fields.get(519), dc = fields.get(520), ac = fields.get(521);
  if (!q || !dc || !ac || q.length < samples || dc.length < samples || ac.length < samples) invalid();
  for (let c = 0; c < samples; c++) {
    need(bytes,q[c],64); marker(219,[c,...bytes.subarray(q[c],q[c] + 64)]);
    for (const [kind,offset] of [[0,dc[c]],[16,ac[c]]]) {
      need(bytes,offset,16); const counts = bytes.subarray(offset,offset + 16), n = counts.reduce((a,b) => a + b,0);
      need(bytes,offset + 16,n); marker(196,[kind | c,...counts,...bytes.subarray(offset + 16,offset + 16 + n)]);
    }
  }
  marker(192,[8,height >> 8,height & 255,width >> 8,width & 255,samples,...Array.from({length:samples},(_,c) => [c + 1,c == 0 && get(262) == 6 ? sx * 16 + sy : 17,c]).flat()]);
  if (get(515,0)) marker(221,[get(515) >> 8,get(515) & 255]);
  marker(218,[samples,...Array.from({length:samples},(_,c) => [c + 1,c * 17]).flat(),0,63,0]);
  if (!offsets || !counts || offsets.length != counts.length) invalid();
  if (scanRange) {
    // GDI+ reads the bytes adjacent to the TIFF header for single-strip
    // YCbCr with separate tables. A leading directory is skipped. A later
    // directory terminates the scan even when the strip fields say otherwise.
    const scan = bytes.subarray(...scanRange), jpeg = new Uint8Array(out.length + scan.length + 2);
    jpeg.set(out);
    jpeg.set(scan, out.length);
    jpeg.set([255,217], out.length + scan.length);
    const rgb = await decodeJpeg(jpeg);
    const data = new Uint8ClampedArray(rgb.width * rgb.height * 4);
    for (let i=0, j=0; i<data.length; i+=4, j+=3) {
      data[i] = rgb.data[j];
      data[i+1] = rgb.data[j+1];
      data[i+2] = rgb.data[j+2];
      data[i+3] = 255;
    }
    return {width: rgb.width, height: rgb.height, data};
  }
  offsets.forEach((offset,i) => {
    need(bytes,offset,counts[i]); if (i && get(515,0)) out.push(255,208 + ((i - 1) & 7));
    for (const n of bytes.subarray(offset,offset + counts[i])) out.push(n);
  });
  out.push(255,217); return decodeJPEG(new Uint8Array(out));
}
async function decodeJPEG(bytes) {
  const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }), {
    imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none'
  });
  try {
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
    return { width: c.width, height: c.height, data: g.getImageData(0, 0, c.width, c.height).data, indexed: false };
  } finally { bmp.close(); }
}
