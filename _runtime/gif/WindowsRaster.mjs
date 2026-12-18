import {decodeIndices} from './Lzw.mjs';

function parseGif(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 14 || !['GIF87a', 'GIF89a'].includes(String.fromCharCode(...bytes.subarray(0, 6)))) return null;
  const width = view.getUint16(6, true), height = view.getUint16(8, true);
  if (!width || !height || width * height > 0x4000000) return null;
  let p = 13;
  const slice = n => {
    if (p + n > bytes.length) throw new Error('Invalid GIF container');
    const part = bytes.subarray(p, p + n);
    p += n;
    return part;
  };
  const byte = () => slice(1)[0];
  const blocks = collect => {
    const parts = [];
    let length = 0;
    // At a packet boundary, EOF can terminate image data. A packet with
    // fewer bytes than its length claims still uses the strict container path.
    while (p < bytes.length || !collect) {
      const n = byte();
      if (!n) break;
      const part = slice(n);
      if (collect) { parts.push(part); length += n; }
    }
    if (!collect) return null;
    const result = new Uint8Array(length);
    let offset = 0;
    for (const part of parts) { result.set(part, offset); offset += part.length; }
    return result;
  };
  const global = (bytes[10] & 128) ? slice(3 * (2 << (bytes[10] & 7))) : null;
  const comments = [], frames = [];
  let control, timed = false, loopCount = null, otherExtensions = false;
  const finish = () => frames.length ? {width,height,global,background:bytes[11],first:frames[0],frames,timed,
    looping:loopCount!==null,loopCount,comments,otherExtensions} : null;
  while (p < bytes.length) {
    const start = p, type = byte();
    if (type === 0x3b) return finish();
    if (type === 0x21) {
      const ext = byte();
      if (ext === 0xf9) {
        if (byte() !== 4) return null;
        control = slice(4);
        if (byte()) return null;
      } else {
        if (ext === 0xff && bytes[p] === 11) {
          const label = String.fromCharCode(...bytes.subarray(p + 1, p + 12));
          if(loopCount===null && (label==='NETSCAPE2.0'||label==='ANIMEXTS1.0') &&
              p+15<bytes.length && bytes[p+12]===3 && bytes[p+13]===1) loopCount=bytes[p+14]+256*bytes[p+15];
        }
        blocks(false);
        if (ext === 0xfe) comments.push(bytes.subarray(start, p));
        else otherExtensions = true;
      }
      continue;
    }
    if (type !== 0x2c || p + 9 > bytes.length) return null;
    const x = view.getUint16(p, true), y = view.getUint16(p + 2, true);
    const frameWidth = view.getUint16(p + 4, true), frameHeight = view.getUint16(p + 6, true);
    const flags = slice(9)[8];
    const local = (flags & 128) ? slice(3 * (2 << (flags & 7))) : null;
    const minSize = byte(), compressed = blocks(true);
    if (!frameWidth || !frameHeight || x + frameWidth > width || y + frameHeight > height) return null;
    frames.push({ x, y, width: frameWidth, height: frameHeight, flags, local, minSize, compressed, control });
    timed ||= Boolean(control?.[1] || control?.[2]);
    control = undefined;
  }
  return finish();
}

function readFrameIndices(first) {
  const rows = [], indices = new Uint8Array(first.width * first.height);
  const passes = (first.flags & 64) ? [[0, 8], [4, 8], [2, 4], [1, 2]] : [[0, 1]];
  for (const [start, step] of passes) for (let y = start; y < first.height; y += step) rows.push(y);
  let row = 0, x = 0;
  // WIC accepts a short raster ending at a packet boundary or explicit EOI
  // and uses palette index zero for unread samples, including interlaced rows.
  decodeIndices(first.compressed, first.minSize, index => {
    indices[rows[row] * first.width + x++] = index;
    if (x === first.width) { x = 0; row++; }
  }, indices.length, undefined, {allowShort:true});
  return indices;
}

export function nearestIndex(palette, transparent, r, g, b, a) {
  // The GDI+ indexed re-conversion uses a 16^3 lookup grid with nibble
  // replication. Distance includes alpha, and equal distances keep the
  // first palette entry. Evaluate only colors actually used by this GIF.
  r = (r >> 4) * 17; g = (g >> 4) * 17; b = (b >> 4) * 17;
  let index = 0, distance = Infinity;
  for (let c = 0, i = 0; c < palette.length; c += 3, i++) {
    const d = (r - palette[c]) ** 2 + (g - palette[c + 1]) ** 2 + (b - palette[c + 2]) ** 2
      + (a - (i === transparent ? 0 : 255)) ** 2;
    if (d < distance) { index = i; distance = d; }
  }
  return index;
}

function placeFrame(bytes, gif, palette, indices, transparent) {
  const {width, height, first, global, frames} = gif;
  const indexed = frames.length === 1;
  const bkg = bytes[11] * 3, hasBackground = transparent < 0 && global && bkg + 2 < palette.length;
  const fill = indexed ? (hasBackground
    ? nearestIndex(palette, transparent, palette[bkg], palette[bkg + 1], palette[bkg + 2], 255)
    : nearestIndex(palette, transparent, 0, 0, 0, 0))
    : transparent >= 0 ? transparent : hasBackground ? bytes[11] : -1;
  const remap = indexed ? Uint8Array.from({ length: palette.length / 3 }, (_, i) => i === transparent ? fill
    : nearestIndex(palette, transparent, palette[3 * i], palette[3 * i + 1], palette[3 * i + 2], 255)) : null;
  const full = new Int16Array(width * height).fill(fill);
  for (let y = 0; y < first.height; y++) {
    const to = (first.y + y) * width + first.x;
    for (let x = 0; x < first.width; x++) {
      const sample = indices[y * first.width + x];
      full[to + x] = remap ? remap[sample] : sample;
    }
  }
  return full;
}

const transparentIndex = control => control?.[0] & 1 ? control[3] : -1;

function frameBackground({first, global, background: backgroundIndex}) {
  const main = first.local ?? global, t = transparentIndex(first.control);
  const background = t >= 0 ? t : global ? backgroundIndex : -1;
  return main && background >= 0 && background * 3 + 2 < main.length
    ? [...main.subarray(background * 3, background * 3 + 3), t >= 0 ? 0 : 255]
    : [0, 0, 0, 0];
}

function paintFrame(data, width, frame, table, transparent, fill, clear = false) {
  const indices = clear ? null : readFrameIndices(frame);
  for (let y = 0; y < frame.height; y++) {
    let p = ((frame.y + y) * width + frame.x) * 4;
    for (let x = 0; x < frame.width; x++, p += 4) {
      if (!indices) { data.set(fill, p); continue; }
      const index = indices[y * frame.width + x], c = index * 3;
      if (index === transparent || c + 2 >= table.length) continue;
      data[p] = table[c]; data[p + 1] = table[c + 1]; data[p + 2] = table[c + 2]; data[p + 3] = 255;
    }
  }
}

function compositeFrames(gif) {
  const {width, height, frames, global} = gif;
  const data = new Uint8Array(width * height * 4), fill = frameBackground(gif);
  if (fill.some(Boolean)) for (let i = 0; i < data.length; i += 4) data.set(fill, i);
  let control;
  for (let f = 0; f < frames.length; f++) {
    const frame = frames[f], table = frame.local ?? global;
    if (!table) return null;
    control = frame.control ?? control;
    const transparent = transparentIndex(control), disposal = (control?.[0] ?? 0) >> 2 & 7;
    // Restore-to-previous contributes no pixels to the final composition
    // unless it is the last frame. Restore-to-background clears its bounds.
    if (f + 1 < frames.length && disposal === 3) continue;
    paintFrame(data, width, frame, table, transparent, fill, f + 1 < frames.length && disposal === 2);
  }
  return data;
}

function rgbaForIndices(width, height, indices, palette, transparent) {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0, d = 0; i < indices.length; i++, d += 4) {
    const index = indices[i], c = 3 * index;
    if (index < 0) continue;
    data[d] = palette[c];
    data[d + 1] = palette[c + 1];
    data[d + 2] = palette[c + 2];
    data[d + 3] = index === transparent ? 0 : 255;
  }
  return data;
}

// Decode the bitmap exposed by Windows GDI+ independently of how the
// application subsequently saves it.
export function readWindowsGif(bytes) {
  const gif = parseGif(bytes);
  if (!gif) return null;
  const {width, height, global, first, frames} = gif;
  const frameCount = frames.length, palette = first.local ?? global;
  if (!palette) return null;
  const transparent = transparentIndex(first.control);
  const indexed = frameCount === 1;
  if (!indexed && !gif.timed && !gif.looping) {
    const data = compositeFrames(gif);
    return data ? {gif,width,height,data,indexed,transparent,flattened:true} : null;
  }
  const partial = first.x || first.y || first.width !== width || first.height !== height;
  const decoded = readFrameIndices(first);
  const indices = partial ? placeFrame(bytes,gif,palette,decoded,transparent) : decoded;
  const data = rgbaForIndices(width,height,indices,palette,transparent);
  return {gif,width,height,data,indexed,indices,transparent,flattened:false};
}

// GDI+ selects animated GIF frames on the same logical screen. The caller
// controls the clock and copies the returned pixels before advancing.
export function windowsGifPlayback(raster) {
  if (!raster || raster.indexed || raster.flattened) return null;
  const {gif, width, height} = raster, {frames, global} = gif;
  if (frames.some(frame => !frame.local && !global)) return null;
  const fill = frameBackground(gif);
  let base, beforeFrame, control, index = 0;
  const disposal = () => (control?.[0] ?? 0) >> 2 & 7;
  return {
    get delay() {
      const value = frames[index].control;
      return value ? value[1] + 256 * value[2] : 0;
    },
    advance() {
      const prior = index;
      index = (index + 1) % frames.length;
      if (!index) {
        base = beforeFrame = control = undefined;
        return raster.data;
      }
      if (!prior) {
        control = frames[0].control;
        base = new Uint8Array(width * height * 4);
        if (disposal() === 3) {
          if (fill.some(Boolean)) for (let i = 0; i < base.length; i += 4) base.set(fill,i);
        } else {
          base.set(raster.data);
        }
      } else if (disposal() === 3) {
        base = beforeFrame;
      }
      if (disposal() === 2) paintFrame(base,width,frames[prior],null,-1,fill,true);
      const frame = frames[index];
      control = frame.control ?? control;
      beforeFrame = disposal() === 3 ? base.slice() : undefined;
      paintFrame(base,width,frame,frame.local ?? global,transparentIndex(control),fill);
      return base;
    }
  };
}
