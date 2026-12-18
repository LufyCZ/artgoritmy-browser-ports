// The Java 8 BMPImageReader recognizes these four DIB header sizes.
// Other encodings inside the accepted headers are handled separately.
export function javaBmpHeader(bytes) {
  if (bytes.length < 18 || bytes[0] !== 66 || bytes[1] !== 77)
    throw Error('Invalid BMP header');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const size = view.getUint32(14, true);
  if (![12, 40, 108, 124].includes(size)) throw Error('New BMP version not implemented yet.');
  if (bytes.length < 14 + size) throw Error('Incomplete BMP header');
  const core = size === 12;
  const compression = core ? 0 : view.getUint32(30, true);
  if (size === 40 && compression === 3) {
    // ImageIO reads the masks and declared palette before seeking back
    // to bfOffBits. The Java palette byte count uses signed int arithmetic.
    const paletteBytes = view.getUint32(46, true) << 2;
    if (view.byteLength < 66) throw Error('Incomplete BMP masks');
    if (paletteBytes < 0) throw Object.assign(new Error(), {name:'NegativeArraySizeException'});
    if (66 + paletteBytes > view.byteLength) throw Error('Incomplete BMP palette');
  }
  if (compression === 0) {
    const width = core ? view.getUint16(18, true) : view.getInt32(18, true);
    const height = core ? view.getUint16(20, true) : Math.abs(view.getInt32(22, true));
    const pixelBytes = view.getUint16(core ? 24 : 28, true) >> 3;
    const declared = view.getUint32(2, true) - view.getUint32(10, true);
    // ImageIO compares bfSize to whole bytes per pixel without row padding.
    // The raster reader separately checks the actual sample bytes.
    if (width * height * pixelBytes > declared) throw Error('Invalid width/height for BI_RGB image data.');
  }
  return view;
}

export function bmpUsesRawRows(header, bits, compression) {
  if (![1, 4, 8, 16, 24, 32].includes(bits) || compression === 4 || compression === 5) return false;
  if (header === 12) return [1, 4, 8, 24].includes(bits);
  if (compression === 0) return true;
  if (bits === 4 || bits === 8) return false;
  return header !== 40 || compression <= 2 || compression === 3 && (bits === 16 || bits === 32);
}

export function bmpRgbMasks(view, header, bits, compression) {
  if (header === 40 ? compression === 3 : compression !== 0)
    return [54, 58, 62].map(offset => view.getUint32(offset, true));
  return bits === 16 ? [0x7c00, 0x03e0, 0x001f] : [0x00ff0000, 0x0000ff00, 0x000000ff];
}

export const bmpUsesMonoRowsForBitfields = (header, bits, compression) =>
  header === 40 && compression === 3 && [1, 4, 8, 24].includes(bits);

export function bmpUncompressedRows(width, height, bits, start) {
  const rowBytes = Math.ceil(width * bits / 8);
  const stride = Math.ceil(rowBytes / 4) * 4;
  // ImageIO reads the samples and skips the row padding. Padding
  // separates rows but does not have to be present after the final row.
  return {stride, end: start + (height - 1) * stride + rowBytes};
}

export function bmpIndexedPalette(view, header, bits, start, monoRows = false) {
  const offset = 14 + header + (monoRows ? 12 : 0);
  const entryBytes = header === 12 || monoRows ? 3 : 4;
  // The BITFIELDS branch reads biClrUsed quads, but the default
  // one-bit reader interprets that buffer as core BMP triplets.
  const used = monoRows ? view.getUint32(46, true) : 0;
  if (monoRows && !used) throw Object.assign(new Error(), {name:'NullPointerException'});
  const tableBytes = monoRows ? used << 2 : Math.floor((start - offset) / entryBytes) * entryBytes;
  if (offset + tableBytes > view.byteLength) throw Error('Incomplete BMP palette');
  const count = Math.min(256, Math.floor(tableBytes / entryBytes));
  if (!count) throw Error('Missing BMP palette');
  const palette = Array.from({length:count}, (_, index) => {
    const pos = offset + index * entryBytes;
    return (0xff000000 | view.getUint8(pos + 2) << 16 | view.getUint8(pos + 1) << 8 | view.getUint8(pos)) >>> 0;
  });
  if (count <= (1 << bits)) return palette;
  // ImageIO recognizes a full grayscale ramp before it constructs the
  // indexed model. Packed rasters then use their default grayscale map.
  if (count === 256 && palette.every((color,index) => (color & 0xffffff) === index * 0x010101)) {
    const entries = 1 << bits;
    return Array.from({length:entries}, (_,i) => (0xff000000 | i * (255 / (entries - 1)) * 0x010101) >>> 0);
  }
  const width = header === 12 ? view.getUint16(18,true) : view.getInt32(18,true);
  const height = header === 12 ? view.getUint16(20,true) : Math.abs(view.getInt32(22,true));
  const raster = `Raster BytePackedRaster: width = ${width} height = ${height} #channels 1 xOff = 0 yOff = 0`;
  const model = `ColorModel IndexColorModel: #pixelBits = ${bits}`;
  throw Object.assign(new Error(`${raster} is incompatible with ${model}`), {name:'IllegalArgumentException'});
}

export function bmpRawRaster(bytes, width, signedHeight, bits, start, monoRows = false) {
  const height = Math.abs(signedHeight);
  const sourceBits = monoRows ? 1 : bits;
  const {stride,end} = bmpUncompressedRows(width,height,sourceBits,start);
  if (end > bytes.length) throw Error('Incomplete BMP raster');
  const row = y => start + (signedHeight < 0 ? y : height - 1 - y) * stride;
  if (!monoRows) return {data:bytes,row};

  const rowBytes = Math.ceil(width / 8);
  const targetStride = Math.ceil(width * bits / 8);
  const data = new Uint8Array(targetStride * height);
  // The one-bit reader writes tightly packed rows into the start of
  // the wider destination buffer. The rest of that buffer stays zero.
  for (let y = 0; y < height; ++y) {
    const source = row(y);
    data.set(bytes.subarray(source,source + rowBytes),y * rowBytes);
  }
  return {data,row:y => y * targetStride};
}

export function bmpPaletteBlack(palette) {
  let closest, distance = Infinity;
  for (const argb of palette) {
    const r = (argb >>> 16) & 255, g = (argb >>> 8) & 255, b = argb & 255;
    const squared = r*r + g*g + b*b;
    if (squared < distance) {
      closest = argb | 0;
      distance = squared;
    }
  }
  return closest;
}

// Decode the uncompressed core and information header paths when the
// consumer is Java2D's opaque RGB drawing surface rather than getRGB().
export function decodeBaselineBmp(bytes, view = javaBmpHeader(bytes)) {
  const size = view.getUint32(14, true), core = size === 12;
  const bits = view.getUint16(core ? 24 : 28, true);
  const compression = core ? 0 : view.getUint32(30, true);
  const monoRows = bmpUsesMonoRowsForBitfields(size, bits, compression);
  if (![1, 4, 8, 24].includes(bits) || (!monoRows && !bmpUsesRawRows(size, bits, compression))) return null;
  const width = core ? view.getUint16(18, true) : view.getInt32(18, true);
  const signedHeight = core ? view.getUint16(20, true) : view.getInt32(22, true);
  const height = Math.abs(signedHeight), start = view.getUint32(10, true);
  if (width <= 0 || !height || (!monoRows && start < 14 + size)) throw Error('Invalid BMP dimensions or offset');
  const palette = bits < 24 ? bmpIndexedPalette(view,size,bits,start,monoRows) : null;
  const raster = bmpRawRaster(bytes,width,signedHeight,bits,start,monoRows);

  const data = new Uint8Array(width * height * 3);
  let opacity;
  for (let y = 0, i = 0; y < height; ++y) {
    const row = raster.row(y);
    for (let x = 0; x < width; ++x) {
      if (bits === 24) {
        data[i++] = raster.data[row + 3*x + 2];
        data[i++] = raster.data[row + 3*x + 1];
        data[i++] = raster.data[row + 3*x];
      } else {
        const bit = x * bits;
        const sample = (raster.data[row + Math.floor(bit / 8)] >>> (8 - bits - (bit & 7))) & ((1 << bits) - 1);
        const argb = palette[sample] ?? 0;
        if (bits < 8 && !argb) {
          opacity ??= new Uint8Array(width * height).fill(255);
          opacity[y * width + x] = 0;
        }
        data[i++] = argb >>> 16;
        data[i++] = argb >>> 8;
        data[i++] = argb;
      }
    }
  }
  return {width, height, data, opacity, mirrorBlack:opacity ? bmpPaletteBlack(palette) : undefined};
}
