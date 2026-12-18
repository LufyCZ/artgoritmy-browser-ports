// Keep palette RGB under zero alpha and 16-bit PNG samples out of a premultiplied canvas.
import { decodeJpegWithEofRecovery } from '../../../../_runtime/libjpeg/recovery.mjs';
import { jpegFrame, usesVerticalChromaOnly } from '../../../../_runtime/libjpeg/header.mjs';
import { MyImage } from './MyImage.js';
import { inflatePngRows } from '../../../../_runtime/java-imageio-png/InflateRows.mjs';
import { toolkitPngData } from './ToolkitPngData.js';
import { decodeToolkitIndices } from './ToolkitGIFLzw.js';

// Toolkit PNGImageDecoder keeps its first grayscale IndexColorModel per
// effective depth. A 16-bit grayscale file uses the same model as an 8-bit one.
const grayKeys = new Map();

export async function decodeJPEG(bytes) {
  // AWT Toolkit's JPEG producer exposes the raw frame, without applying
  // EXIF orientation, embedded color profiles, or ImageIO's gray gamma.
  // Like ImageIO, the Java 8 Toolkit decoder fills in EOI on early EOF
  // and uses box reconstruction for 4:4:0 rather than fancy vertical sampling.
  const boxUpsampling = usesVerticalChromaOnly(jpegFrame(bytes));
  const decoded = await decodeJpegWithEofRecovery(bytes, { boxUpsampling }).catch(error => {
    // Toolkit publishes dimensions before decoding the first scan. With a
    // missing quantization table, PixelGrabber has an empty raster to return.
    if (!error.missingQuantizationFrame) throw error;
    return error.missingQuantizationFrame;
  });
  const { width, height, mode, data } = decoded;
  const image = new MyImage(width, height);
  if (!data) return image;
  if (mode === 'CMYK') {
    // The Toolkit reports an unsupported color conversion after sending
    // dimensions. PixelGrabber gives Rollage the allocated, empty ARGB buffer.
    return image;
  }
  if (mode !== 'L' && mode !== 'RGB') throw new Error('Unsupported JPEG');
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const r = data[i++], g = mode === 'L' ? r : data[i++], b = mode === 'L' ? r : data[i++];
      image.rgbPixels[x][y] = 0xff000000 | (r << 16) | (g << 8) | b;
    }
  }
  return image;
}

// Toolkit accepts EOF in the image data, including inside the last block.
// Keep the bytes present without inventing a sub-block terminator or LZW EOI.
function toolkitGIFData(bytes,offset) {
  const chunks = [];
  let length = 0;
  for (let size; offset < bytes.length && (size = bytes[offset++]); offset += size) {
    const chunk = bytes.subarray(offset,offset+size);
    length += chunk.length;
    chunks.push(chunk);
  }
  const data = new Uint8Array(length);
  let start = 0;
  for (const chunk of chunks) { data.set(chunk,start); start += chunk.length; }
  return data;
}

export function decodeGIF(bytes) {
  let offset = 6;
  const byte = () => {
    if (offset >= bytes.length) throw new Error('Invalid GIF');
    return bytes[offset++];
  };
  const word = () => byte() | (byte() << 8);
  const palette = size => Array.from({ length: size }, () => (0xff000000 | (byte() << 16) | (byte() << 8) | byte()));
  const skipBlocks = () => {
    for (let n; (n = byte()) !== 0;) {
      if (offset + n > bytes.length) throw new Error('Invalid GIF extension');
      offset += n;
    }
  };
  let width = word(), height = word();
  const packed = byte();
  byte(); byte();
  const global = packed & 128 ? palette(1 << ((packed & 7) + 1)) : [0xff000000,0xffffffff];
  let transparent = -1, disposal = 0;
  while (true) {
    const marker = byte();
    if (marker === 0x21) {
      const type = byte();
      if (type === 0xf9) {
        // AWT accepts exactly one four-byte Graphics Control block.
        if (byte() !== 4) throw new Error('Invalid GIF graphics control length');
        const flags = byte();
        word();
        const key = byte();
        if (byte() !== 0) throw new Error('Invalid GIF graphics control terminator');
        transparent = flags & 1 ? key : -1;
        disposal = (flags >> 2) & 7;
      } else skipBlocks();
    } else if (marker === 0x2c) {
      const left = word(), top = word();
      let w = word(), h = word();
      const flags = byte();
      const colors = flags & 128 ? palette(1 << ((flags & 7) + 1)) : global;
      // The decoder fills missing frame extents from the remaining screen
      // space, then resolves any zero screen extents from the frame size.
      if (!w && width) w = width - left;
      if (!h && height) h = height - top;
      width ||= w;
      height ||= h;
      const minCodeSize = byte();
      // The Toolkit can publish a zero screen extent. Rollage keeps the
      // empty canvas as a source or template with those exact dimensions.
      const mi = new MyImage(width, height);
      // The transparent key may refer past the stored color table.
      // AWT expands through that entry, filling the new colors with black.
      while (colors.length <= transparent) colors.push(0xff000000);
      // AWT primes the rows outside a shorter kept first frame using its
      // transparent palette entry. It does not prime the side gaps; those
      // stay zero. The decoder tests the palette index as a signed byte.
      if (disposal === 1 && h < height && transparent >= 0 && transparent < 128) {
        const transparentRgb = colors[transparent] & 0xffffff;
        for (const column of mi.rgbPixels) {
          column.fill(transparentRgb, 0, top);
          column.fill(transparentRgb, top + h);
        }
      }
      // PixelGrabber already has the screen (and any primed rows) when
      // the frame cannot publish a raster. A missing extent inferred
      // from an offset past the screen can be negative.
      if (minCodeSize >= 11 || w <= 0 || h <= 0) return mi;
      const compressed = toolkitGIFData(bytes,offset);
      const rows = [];
      if (flags & 64) {
        // The native progressive delivery repeats early-pass rows, clipping
        // at the logical screen, not at the frame's bottom. Later passes can
        // leave those repeated pixels below the frame in the grabber output.
        for (const [start, step, repeat] of [[0, 8, 8], [4, 8, 4], [2, 4, 2], [1, 2, 1]])
          for (let y = start; y < h; y += step) rows.push([y, repeat]);
      } else for (let y = 0; y < h; y++) rows.push([y, 1]);
      const scanline = new Uint8Array(w);
      let column = 0, rowIndex = 0;
      const publish = () => {
        const [row, repeat] = rows[rowIndex++];
        for (let x = 0; x < w; x++) {
          const index = scanline[x];
          const color = colors[index] ?? 0;
          const px = index === transparent ? color & 0xffffff : color;
          if (x + left < width) {
            for (let y = row + top; y < height && y < row + top + repeat; y++)
              mi.setPixel(x + left, y, px);
          }
        }
      };
      const stop = decodeToolkitIndices(compressed,minCodeSize,index=>{
        scanline[column++] = index;
        if (column === w) { publish(); column = 0; }
      },w*h);
      // AWT sends the reused scanline on byte exhaustion. Its unwritten
      // tail comes from the previous row. An explicit EOI skips this flush.
      if (stop === 'exhausted' && column) publish();
      return mi;
    } else throw new Error('Invalid GIF');
  }
}

export async function decodePNG(bytes) {
  let header, colors = null, paletteAlpha = null;
  const changes = [];
  const keys = new Map();
  const keyFor = (data, bits, gray) => {
    if (gray) return [8, Array(3).fill(data[bits === 16 ? 0 : 1])];
    return [bits === 16 ? 16 : 8, [0,2,4].map(n =>
      bits === 16 ? (data[n] << 8) | data[n+1] : data[n+1])];
  };
  const read = toolkitPngData(bytes, (name,data,offset) => {
    if (name === 'IHDR') {
      if (data.length !== 13) throw new Error('Invalid PNG header');
      const view = new DataView(data.buffer,data.byteOffset,data.byteLength);
      const width = view.getInt32(0), height = view.getInt32(4);
      if (width <= 0 || height <= 0) throw new Error('Invalid PNG header');
      // Toolkit always uses zlib and the row's filter byte. Any nonzero
      // interlace flag selects Adam7, regardless of the advertised methods.
      header = {width,height,depth:data[8],type:data[9],interlace:data[12]};
      if (offset !== undefined) changes.push({offset,header});
      return;
    }
    const type = header?.type;
    const indexed = type === 3 || type === 7;
    if (name === 'PLTE') {
      colors = data.slice(0, data.length - data.length % 3);
    } else if (name === 'tRNS') {
      if (indexed) {
        if (offset !== undefined) return;
        // Toolkit sizes the alpha array against the palette it has seen
        // so far. If tRNS comes first, its own length becomes the capacity.
        paletteAlpha = new Uint8Array(colors ? colors.length / 3 : data.length);
        paletteAlpha.fill(255);
        paletteAlpha.set(data.subarray(0, paletteAlpha.length));
      } else if (type === 0 || type === 4 || type === 2 || type === 6) {
        const gray = type === 0 || type === 4;
        if (data.length !== (gray ? 2 : 6))
          throw new Error('Invalid PNG transparency');
        const key = keyFor(data,header.depth,gray);
        if (offset === undefined) keys.set(...key);
        else changes.push({offset,key});
      }
    } else if (name === 'bKGD') {
      // Rollage does not use this property, but a broken chunk stops the
      // Toolkit decoder before it publishes image dimensions.
      if ((indexed && (data.length !== 1 || !colors || data[0] * 3 >= colors.length)) ||
          ((type === 0 || type === 4) && data.length !== 2) ||
          ((type === 2 || type === 6) && data.length !== 6))
        throw new Error('Invalid PNG background');
    } else if (name === 'gAMA' && data.length !== 4) {
      throw new Error('Invalid PNG gamma');
    }
  });
  if (!header) throw new Error('Invalid PNG header');
  const {width,height,depth,type,interlace} = header;
  const indexed = type === 3 || type === 7;
  const channels = indexed ? 1 : ({ 0: 1, 2: 3, 4: 2, 6: 4 })[type];
  if (!width || !height || !channels || ![1, 2, 4, 8, 16].includes(depth) || (indexed && !colors?.length))
    throw new Error('Invalid PNG color type');
  if (indexed && paletteAlpha && paletteAlpha.length < colors.length / 3)
    throw new Error('Invalid PNG palette alpha');
  // Toolkit builds the indexed color model before publishing dimensions.
  // A later PLTE can affect chunk validation but cannot change that model.
  const palette = colors;
  const indexedArgb = index => {
    const offset = index * 3;
    if (offset >= palette.length) return 0; // Unassigned IndexColorModel entry.
    return ((paletteAlpha?.[index] ?? 255) << 24) |
      (palette[offset] << 16) | (palette[offset + 1] << 8) | palette[offset + 2];
  };
  const grayDepth = Math.min(depth,8);
  if (type === 0 && !grayKeys.has(grayDepth)) grayKeys.set(grayDepth, keys.get(8)?.[2] ?? -1);
  const grayKey = grayKeys.get(grayDepth);
  const mi = new MyImage(width, height);
  // Packed truecolor and explicit-alpha layouts fail when Toolkit tries to
  // decode their first row. PixelGrabber has already published the dimensions.
  if (!indexed && type !== 0 && depth < 8) return mi;
  let pos = 0, nextChange = 0, live = header;
  const passes = interlace ? [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]] : [[0, 0, 1, 1]];
  const pixelsAcross = (w,x,dx) => Math.max(0,Math.ceil((w-x)/dx));
  const rowBytes = (w,x,dx) => Math.ceil(pixelsAcross(w,x,dx)*channels*depth/8);
  const raw = inflatePngRows(read, passes.reduce((total,[x,y,dx,dy])=>{
    const stride = rowBytes(width,x,dx);
    return total + (stride ? (stride+1)*Math.max(0,Math.ceil((height-y)/dy)) : 0);
  },0));
  const paeth = (a, b, c) => {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  // The published dimensions and palette are fixed by the first data chunk.
  // A later header changes loop bounds and metadata interpretation while the
  // decoder keeps its original allocation, color model and pass schedule.
  const bytePixels = indexed || type === 0;
  const grayLevels = 1 << grayDepth;
  const grayArgb = index => {
    if (index >= grayLevels) return 0;
    const gray = Math.trunc(index*255/(grayLevels-1));
    const alpha = index === grayKey ? 0 : 0xff000000;
    return alpha | (gray << 16) | (gray << 8) | gray;
  };
  const rowStride = interlace ? width : 0;
  const pixels = new Int32Array(interlace ? width*height : width);
  if (bytePixels) pixels.fill(indexed ? indexedArgb(0) : grayArgb(0));
  const publish = (top, widthToCopy, heightToCopy) => {
    const end = Math.min(height,top+heightToCopy), span = Math.min(width,widthToCopy);
    for (let y=top; y<end; y++) {
      const start = (y-top)*widthToCopy;
      if (start+span > pixels.length) return false;
      for (let x=0; x<span; x++) mi.rgbPixels[x][y] = pixels[start+x];
    }
    return true;
  };
  const bpp = Math.max(1,Math.ceil(channels*depth/8));
  for (const [x0,y0,dx,dy] of passes) {
    const stride = rowBytes(live.width,x0,dx);
    if (!stride) continue;
    let previous = new Uint8Array(stride);
    for (let y=y0; y<live.height; y+=dy) {
      const filter = raw[pos++];
      if (filter > 4 || pos + stride > raw.length) return mi;
      const row = raw.slice(pos, pos + stride); pos += stride;
      // The decoder interprets a row only after reading its final byte.
      while (changes[nextChange]?.offset < pos) {
        const change = changes[nextChange++];
        if (change.header) live = change.header;
        else keys.set(...change.key);
      }
      for (let i = 0; i < stride; i++) {
        const a = i >= bpp ? row[i - bpp] : 0, b = previous[i], c = i >= bpp ? previous[i - bpp] : 0;
        row[i] = (row[i] + (filter === 1 ? a : filter === 2 ? b : filter === 3 ? Math.floor((a + b) / 2) : filter === 4 ? paeth(a, b, c) : 0)) & 255;
      }
      const sampleDepth = bytePixels ? live.depth : depth;
      if (![1,2,4,8,16].includes(sampleDepth)) return mi;
      const w = pixelsAcross(live.width,x0,dx);
      const pixelOffset = rowStride*y+x0;
      if (w && (Math.ceil(w*channels*sampleDepth/8)>stride ||
                pixelOffset+(w-1)*dx>=pixels.length)) return mi;
      const sample = n => sampleDepth === 16 ? (row[n * 2] << 8) | row[n * 2 + 1]
        : sampleDepth === 8 ? row[n] : (row[(n * sampleDepth) >> 3] >> (8 - sampleDepth - ((n * sampleDepth) & 7))) & ((1 << sampleDepth) - 1);
      const toByte = n => depth === 16 ? n >> 8 : Math.trunc(n * 255 / ((1 << depth) - 1));
      const rgbKey = keys.get(depth);
      for (let x = 0; x < w; x++) {
        if (bytePixels) {
          const value = sample(x);
          const index = sampleDepth === 16 ? value >> 8 : value;
          pixels[pixelOffset+x*dx] = indexed ? indexedArgb(index) : grayArgb(index);
          continue;
        }
        const s = Array.from({ length: channels }, (_, c) => sample(x * channels + c));
        let r, g, b, a = 255;
        if (type === 0 || type === 4) {
          r = g = b = toByte(s[0]);
          if (type === 4) a = toByte(s[1]);
          else if ((depth === 16 ? r : s[0]) === grayKey) a = 0;
        } else {
          [r, g, b] = s.slice(0, 3).map(toByte);
          if (type === 6) a = toByte(s[3]);
          else if (rgbKey && s[0] === rgbKey[0] && s[1] === rgbKey[1] && s[2] === rgbKey[2]) a = 0;
        }
        pixels[pixelOffset+x*dx] = (a << 24) | (r << 16) | (g << 8) | b;
      }
      if (!live.interlace && !publish(y,live.width,1)) return mi;
      previous = row;
    }
    if (live.interlace && !publish(0,live.width,live.height)) return mi;
  }
  return mi;
}

export function decodeXBM(bytes) {
  // Follow the reference Java 8 Toolkit's sniff and raster limits.
  const maxArea = 16384;
  const text = new TextDecoder('ascii').decode(bytes.subarray(0, 128000));
  if (!text.startsWith('#def')) throw new Error('Invalid XBM signature');
  const tokens = /[a-zA-Z0-9_#]+/g;
  let token, width = 0, height = 0, definition = 0;
  let pendingWidth = false, pendingHeight = false;
  while ((!width || !height) && (token = tokens.exec(text))) {
    const word = token[0];
    if (word.length > 80) throw new Error('Invalid XBM header literal');
    // Toolkit consumes a header token only when it reads its delimiter.
    if (tokens.lastIndex === text.length) break;
    if (definition === 0) {
      if (word === '#define') definition = 1;
    } else if (definition === 1) {
      if (!width && word.endsWith('h')) pendingWidth = true;
      else if (!height && word.endsWith('ht')) pendingHeight = true;
      definition = 2;
    } else {
      definition = 0;
      const size = Number(word);
      if (!/^\d+$/.test(word) || size > maxArea) throw new Error('Invalid XBM dimensions');
      // Zero leaves the outstanding dimension pending for the next definition.
      if (size > 0 && pendingWidth) {
        width ||= size;
        pendingWidth = false;
      } else if (size > 0 && pendingHeight) {
        height ||= size;
        pendingHeight = false;
      }
    }
  }
  if (!width || !height || width * height > maxArea) throw new Error('Invalid XBM dimensions');
  const mi = new MyImage(width, height);
  const start = text.indexOf('{', tokens.lastIndex + 1);
  if (start < 0) return mi;
  const row = new Uint8Array(Math.ceil(width / 8));
  // Java Character.isWhitespace on these bytes excludes NBSP and includes U+001C–001F.
  const raster = /[^,};\x09-\x0d\x1c-\x20]+|;/g;
  raster.lastIndex = start + 1;
  // AWT Toolkit's XBM palette has transparent white at index 0 and
  // opaque black at index 1. PixelGrabber publishes only completed rows.
  // Rollage accepts the buffer once AWT has announced its dimensions,
  // even when a later token stops the decoder. Unpublished pixels stay zero.
  for (let y = 0, i = 0; y < height && (token = raster.exec(text));) {
    if (!/^0x[0-9a-f]{1,2}$/i.test(token[0]) || !/[,}\x09-\x0d\x1c-\x20]/.test(text[raster.lastIndex] ?? '')) break;
    row[i++] = Number(token[0]);
    if (i !== row.length) continue;
    for (let x = 0; x < width; x++)
      mi.setPixel(x, y, (row[x >> 3] & (1 << (x & 7))) ? 0xff000000 : 0x00ffffff);
    y++;
    i = 0;
  }
  return mi;
}
