import { encodeMemoryBmpPNG } from '../../../../_runtime/gdip-png/MemoryBmp.mjs';
import { decodeWindowsPngRaster } from '../../../../_runtime/gdip-png/DecodeAlpha.mjs';
import { collectPngColorChunk, windowsPngColor } from '../../../../_runtime/gdip-png/ColorMetadata.mjs';

// Straight-alpha PNG input/output. Canvas can lose RGB precision when alpha is below 255.
const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const defaultDensity = Uint8Array.of(0, 0, 14, 195, 0, 0, 14, 195, 1);

export async function decodeStraightPNG(file) {
  const header = new Uint8Array(await file.slice(0, 29).arrayBuffer());
  if (!signature.every((byte, i) => byte === header[i])) return null;
  if (header.length < 29) throw new Error('Invalid PNG header');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  if (bytes.length < 33 || view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452 ||
      bytes[26] !== 0 || bytes[27] !== 0) throw new Error('Invalid PNG header');

  let ended = false, compressed = false, density = defaultDensity, hasDensity = false;
  const colorChunks = {};
  const text = new Map();
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = view.getUint32(offset), type = view.getUint32(offset + 4);
    const end = offset + 8 + length;
    // The original uses the chunk payload even when the stored CRC is wrong.
    // The Save encoder writes new CRCs from the actual output payloads.
    if (end + 4 > bytes.length) throw new Error('Invalid PNG chunk');
    if (type === 0x49444154) compressed = true; // IDAT
    const payload = bytes.subarray(offset + 8, end);
    collectPngColorChunk(colorChunks, type, payload);
    if (type === 0x74455874) { // tEXt
      const separator = payload.indexOf(0);
      if (separator > 0 && separator <= 79) {
        // A later value replaces the text without moving its keyword.
        text.set(String.fromCharCode(...payload.subarray(0, separator)), payload.slice());
      }
    }
    if (type === 0x70485973 && length === 9) { // pHYs
      hasDensity = true;
      if (bytes[end - 1] === 1 && view.getUint32(offset + 8) && view.getUint32(offset + 12))
        density = bytes.slice(offset + 8, end);
    }
    if (type === 0x49454e44) { ended = true; break; } // IEND
    offset = end + 4;
  }
  if (!ended || !compressed) throw new Error('Incomplete PNG');
  const raster = await decodeWindowsPngRaster(bytes.buffer);
  if (!raster) throw new Error('Invalid PNG raster');
  const { width, height, data, indices, palette, opacity, depth, type, key } = raster;
  const indexed = indices && !opacity?.length ? { indices, palette, depth: depth === 2 ? 4 : depth } : undefined;
  // An unreadable embedded profile suppresses the default sRGB annotation.
  const color = windowsPngColor(colorChunks) ?? (colorChunks.profileChunk ? {} : undefined);
  return {
    width, height, data: new Uint8Array(data.buffer), indexed,
    rgb: type === 2 && depth === 8 && !key,
    color, text: [...text.values()], density, omitDensity: !hasDensity,
  };
}

export function encodePNG(width, height, data, {
  rgb = false, color, text, density = defaultDensity, indexed, omitDensity,
} = {}) {
  const view = new DataView(density.buffer, density.byteOffset, density.byteLength);
  return encodeMemoryBmpPNG({width, height, data}, {
    rgb, color, text, reduceWindow: true, indexed, omitDensity,
    pixelsPerMeterX: view.getUint32(0), pixelsPerMeterY: view.getUint32(4),
  });
}
