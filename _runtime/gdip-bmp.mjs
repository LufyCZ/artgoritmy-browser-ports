import { readBmpRle } from './gdip-bmp-rle.mjs';

const invalid = () => new Error('Invalid BMP');

export class BmpZeroMaskError extends Error {
  constructor() { super('A generic error occurred in GDI+.'); }
}

function expand5(n) { return (n << 3) | (n >> 2); }

const trailingZeros = n => 32 - Math.clz32((n & -n) - 1);
function bitfieldSample(mask) {
  const start = trailingZeros(mask);
  const width = trailingZeros(~(mask >>> start));
  if (width >= 8) return pixel => (pixel & mask) >>> (start + width - 8);
  const repeat = 8 - 2 * width;
  return pixel => {
    const value = (pixel & mask) >>> start;
    // GDI+ inserts one repeat of the field into the low bits.
    return (value << (8 - width)) | (repeat < 0 ? value >>> -repeat : value << repeat);
  };
}

export function readWindowsBmp(bytes, {rejectZeroMasks = false} = {}) {
  if (bytes.length < 26 || bytes[0] !== 66 || bytes[1] !== 77) return null;
  const source = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u32 = offset => source.getUint32(offset, true);
  const headerSize = u32(14), core = headerSize === 12;
  if ((!core && headerSize < 40) || headerSize > bytes.length - 14) return null;
  const bits = source.getUint16(core ? 24 : 28, true), compression = core ? 0 : u32(30);
  const extended = headerSize === 108 || headerSize === 124;
  const rle = bits === 4 && compression === 2 || bits === 8 && compression === 1;
  const rleLayout = rle && (headerSize === 40 || headerSize === 56 || extended);
  if (rle && (headerSize === 52 || headerSize === 64)) throw invalid();
  const regular = (core || headerSize === 40 || extended) && compression === 0 &&
    (core ? [1, 4, 8, 24] : [1, 4, 8, 16, 24, 32]).includes(bits);
  const packed = bits === 16 || bits === 32;
  const knownHeader = headerSize === 40 || headerSize === 52 || headerSize === 56 || extended;
  if (packed && knownHeader && (compression === 6 || (compression === 3 && headerSize === 52))) throw invalid();
  const bitfields = packed && knownHeader && compression === 3;
  if (!regular && !bitfields && !rleLayout) return null;
  const externalMasks = bitfields && headerSize === 40 ? 12 : 0;
  let unpack, alpha32 = false, opaque16 = bits === 16;
  if (bitfields) {
    if (bytes.length < 14 + headerSize + externalMasks) throw invalid();
    const red = u32(54), green = u32(58), blue = u32(62);
    if (!red || !green || !blue) {
      if (rejectZeroMasks) throw new BmpZeroMaskError();
      return null;
    }
    const bgr = bits === 32 && red === 0xff0000 && green === 0xff00 && blue === 0xff;
    // The native BGR path copies the fourth byte even when it opens as opaque.
    alpha32 = extended && bgr && u32(66) === 0xff000000;
    opaque16 = bits === 16 && blue === 0x1f &&
      ((red === 0x7c00 && green === 0x3e0) || (red === 0xf800 && green === 0x7e0));
    if (!bgr) {
      const r = bitfieldSample(red), g = bitfieldSample(green), b = bitfieldSample(blue);
      // Combine widened RGB components before taking the three saved bytes.
      unpack = pixel => r(pixel) | (g(pixel) << 8) | (b(pixel) << 16);
    }
  }

  const width = core ? source.getUint16(18, true) : source.getInt32(18, true);
  const signedHeight = core ? source.getUint16(20, true) : source.getInt32(22, true);
  const height = Math.abs(signedHeight), offset = u32(10);
  if (width <= 0 || !height || width * height > 0x4000000 ||
      source.getUint16(core ? 22 : 26, true) !== 1) throw invalid();
  const indexed = bits <= 8, minimum = 14 + headerSize + externalMasks;
  const paletteEntrySize = core ? 3 : 4;
  const paletteSlots = indexed ? 1 << bits : 0;
  const colors = indexed ? (!core && u32(46)) || paletteSlots : 0;
  if (colors > paletteSlots) throw invalid();
  if (offset < minimum + colors * paletteEntrySize || offset > bytes.length) throw invalid();

  const stride = Math.ceil(width * bits / 32) * 4;
  if (!rle && stride * height > bytes.length - offset) throw invalid();
  const end = rle && u32(34) ? offset + u32(34) : bytes.length;
  if (end > bytes.length) throw invalid();

  // GDI+ writes ordinary indexed BMPs with an opaque palette. Both RLE and
  // 16-bit formats are expanded to uncompressed 32-bit on write.
  const outBits = rle || bits === 16 ? 32 : bits;
  const outColors = outBits <= 8 ? colors : 0;
  const outStride = Math.ceil(width * outBits / 32) * 4, outOffset = 54 + outColors * 4;
  const out = new Uint8Array(outOffset + outStride * height), header = new DataView(out.buffer);
  out.set([66, 77]);
  header.setUint32(2, out.length, true);
  header.setUint32(10, outOffset, true);
  header.setUint32(14, 40, true);
  header.setInt32(18, width, true);
  header.setInt32(22, height, true);
  header.setUint16(26, 1, true);
  header.setUint16(28, outBits, true);
  header.setInt32(38, core ? 0 : source.getInt32(38, true), true);
  header.setInt32(42, core ? 0 : source.getInt32(42, true), true);
  header.setUint32(46, outColors, true);
  header.setUint32(50, outColors, true);
  for (let i = 0; i < outColors; i++) {
    const from = minimum + i * paletteEntrySize, to = 54 + i * 4;
    out.set(bytes.subarray(from, from + 3), to);
    out[to + 3] = 255;
  }

  const data = new Uint8Array(width * height * 4);
  const indices = outColors ? new Uint8Array(width*height) : null;
  function setPixel(x, row, r, g, b, alpha = 255) {
    const dest = ((height - 1 - row) * width + x) * 4;
    data[dest] = r;
    data[dest + 1] = g;
    data[dest + 2] = b;
    data[dest + 3] = alpha;
  }
  function indexedPixel(x, row, index) {
    if (index >= colors) throw invalid();
    const from = minimum + index * paletteEntrySize;
    const b = bytes[from], g = bytes[from + 1], r = bytes[from + 2];
    setPixel(x, row, r, g, b);
    if(indices)indices[(height-1-row)*width+x]=index;
    if (rle) {
      const to = outOffset + row * outStride + x * 4;
      out[to] = b;
      out[to + 1] = g;
      out[to + 2] = r;
    }
  }
  if (rle) {
    for (let i = 3; i < data.length; i += 4) data[i] = 255;
    // RLE commands advance in file order. The saver still writes bottom-up.
    const store = signedHeight > 0 ? indexedPixel : (x, row, index) => indexedPixel(x, height - 1 - row, index);
    readBmpRle(bytes, offset, end, width, height, bits, store);
  } else {
    const sourceRowBytes = Math.ceil(width * bits / 8);
    for (let row = 0; row < height; row++) {
      const from = offset + (signedHeight > 0 ? row : height - 1 - row) * stride;
      const to = outOffset + row * outStride;
      if (bits !== 16 && !unpack) out.set(bytes.subarray(from, from + sourceRowBytes), to);
      for (let x = 0; x < width; x++) {
        const p = from + (x * bits >> 3);
        if (indexed) {
          const shift = 8 - bits - (x * bits % 8);
          indexedPixel(x, row, (bytes[p] >> shift) & (paletteSlots - 1));
        } else if (unpack || bits === 16) {
          const pixel = bits === 16 ? source.getUint16(p, true) : u32(p);
          const rgb = unpack ? unpack(pixel) :
            expand5((pixel >> 10) & 31) | (expand5((pixel >> 5) & 31) << 8) | (expand5(pixel & 31) << 16);
          const r = rgb & 255, g = (rgb >>> 8) & 255, b = (rgb >>> 16) & 255;
          setPixel(x, row, r, g, b);
          const dst = to + 4 * x;
          out[dst] = b; out[dst + 1] = g; out[dst + 2] = r; out[dst + 3] = opaque16 ? 255 : 0;
        } else {
          setPixel(x, row, bytes[p + 2], bytes[p + 1], bytes[p], alpha32 ? bytes[p + 3] : 255);
        }
      }
    }
  }
  const palette=outColors?out.subarray(54,outOffset):null;
  return { width, height, data, rgb:outBits===24, indexed:palette?{bits:outBits,palette,indices}:null,
    originalFormat: new Blob([out], { type: 'image/bmp' }) };
}
