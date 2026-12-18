import { decodeWindowsPngRaster } from './gdip-png/DecodeAlpha.mjs';

const signature = [137, 80, 78, 71, 13, 10, 26, 10];
const invalid = () => new Error('Invalid ICO');

function readFrameDirectory(bytes) {
  if (bytes.length < 6) throw invalid();
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = header.getUint16(4, true);
  const end = 6 + 16 * count;
  if (header.getUint16(0, true) !== 0 || header.getUint16(2, true) !== 1 || !count || end > bytes.length)
    throw invalid();
  function getFrame(entry) {
    const length = header.getUint32(entry + 8, true), offset = header.getUint32(entry + 12, true);
    if (!length || offset < end || length > bytes.length - offset) throw invalid();
    return bytes.subarray(offset, offset + length);
  }
  return { end, getFrame };
}

// GDI+ Bitmap initially uses the last readable directory frame. Its
// first paint can activate another frame of that size on the same bitmap.
export async function readWindowsIcon(bytes, { unscaledPaint = false, trackPaintFrame = false } = {}) {
  const { end, getFrame } = readFrameDirectory(bytes);
  for (let entry = end - 16; entry >= 6; entry -= 16) {
    try {
      const active = await decodeFrame(getFrame(entry));
      if (!unscaledPaint && !trackPaintFrame) return active;
      // Wordizer uses two Bitmap instances and needs both rasters.
      // TextGesture paints and saves the same Bitmap.
      for (let earlier = 6; earlier < entry; earlier += 16) {
        try {
          const frame = getFrame(earlier);
          const [width, height] = frameDimensions(frame);
          if (width !== active.width || height !== active.height) continue;
          const drawn = await decodeFrame(frame);
          if (drawn.width === active.width && drawn.height === active.height)
            return unscaledPaint ? drawn : { ...active, drawnData: drawn.data };
        } catch { /* try the next same-size frame */ }
      }
      return active;
    } catch {
      // An unreadable final frame does not discard an earlier valid frame.
    }
  }
  throw invalid();
}

// Astrid scales ICO thumbnails and collages independently. Supply the
// readable frames in directory order so either draw can select its own size.
export async function readWindowsIconFrames(bytes) {
  const { end, getFrame } = readFrameDirectory(bytes);
  const frames = [];
  let finalFrameIsPng = false;
  for (let entry = 6; entry < end; entry += 16) {
    let payload, frame;
    try {
      payload = getFrame(entry);
      frame = await decodeFrame(payload);
    } catch { continue; }
    finalFrameIsPng = signature.every((byte, i) => payload[i] === byte);
    frames.push(frame);
  }
  if (!frames.length) throw invalid();
  // Image.FromFile rejects the tested final PNG frames whose width is
  // smaller than an earlier frame. An unsupported PNG can still be skipped.
  if (finalFrameIsPng && frames.some(frame => frame.width > frames.at(-1).width)) throw invalid();
  return frames;
}

function frameDimensions(frame) {
  const view = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
  if (frame.length >= 24 && signature.every((value, i) => frame[i] === value))
    return [view.getUint32(16), view.getUint32(20)];
  if (frame.length >= 40 && view.getUint32(0, true) === 40)
    return [view.getInt32(4, true), Math.abs(view.getInt32(8, true)) / 2];
  return [];
}

async function decodeFrame(frame) {
  if (signature.every((value, i) => frame[i] === value)) {
    if (frame.length < 33 || frame[24] !== 8 || ![4, 6].includes(frame[25])) throw invalid();
    const raster = await decodeWindowsPngRaster(frame.buffer.slice(frame.byteOffset, frame.byteOffset + frame.byteLength));
    if (!raster) throw invalid();
    // ICO's PNG frame is still exposed as Bitmap/Format32bppArgb,
    // with default DPI and no source PNG metadata carried into Save.
    return { width: raster.width, height: raster.height, data: new Uint8Array(raster.data.buffer) };
  }
  return decodeDib(frame);
}

function decodeDib(bytes) {
  if (bytes.length < 40) throw invalid();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerSize = view.getUint32(0, true);
  const width = view.getInt32(4, true), height = Math.abs(view.getInt32(8, true)) / 2;
  const bits = view.getUint16(14, true);
  const compression = view.getUint32(16, true);
  const bitfields = bits === 16 && compression === 3;
  if (headerSize !== 40 || width < 1 || height < 1 || !Number.isInteger(height) ||
      view.getUint16(12, true) !== 1 || (compression !== 0 && !bitfields) ||
      ![1, 4, 8, 16, 24, 32].includes(bits)) throw invalid();
  if (bitfields && (bytes.length < 52 || view.getUint32(40, true) !== 0xf800 ||
      view.getUint32(44, true) !== 0x07e0 || view.getUint32(48, true) !== 0x001f)) throw invalid();

  const paletteCount = bits <= 8 ? view.getUint32(32, true) || 2 ** bits : 0;
  if (paletteCount > 2 ** bits) throw invalid();
  const origin = headerSize + (bitfields ? 12 : 0) + paletteCount * 4;
  const stride = Math.ceil(width * bits / 32) * 4;
  const andStride = Math.ceil(width / 32) * 4;
  const xorEnd = origin + stride * height;
  if (xorEnd > bytes.length) throw invalid();
  const andLength = andStride * height;
  // The mask is read from the frame tail. With a short or missing mask
  // it can overlap the XOR raster. Extra trailing bytes can displace it.
  const andOffset = bytes.length - andLength;
  let useAlpha = false;
  if (bits === 32) {
    for (let y = 0; y < height && !useAlpha; y++) {
      for (let x = 0; x < width && !useAlpha; x++)
        useAlpha = !!bytes[origin + y * stride + x * 4 + 3];
    }
  }
  if (!useAlpha && andOffset < origin) throw invalid();

  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    // The tested negative-height icon is also interpreted bottom-up.
    const row = height - 1 - y;
    const source = origin + stride * row, mask = andOffset + andStride * row;
    for (let x = 0; x < width; x++) {
      // A nonempty 32-bit alpha channel takes precedence over the AND
      // bitmap, even at alpha zero. The mask path clears all four bytes.
      if (!useAlpha && (bytes[mask + (x >> 3)] & (128 >> (x & 7)))) continue;
      const to = (y * width + x) * 4;
      if (bits === 16) {
        const value = view.getUint16(source + x * 2, true);
        const red = (value >> (bitfields ? 11 : 10)) & 31;
        const green = (value >> 5) & (bitfields ? 63 : 31);
        const blue = value & 31;
        data[to] = (red << 3) | (red >> 2);
        data[to + 1] = bitfields ? (green << 2) | (green >> 4) : (green << 3) | (green >> 2);
        data[to + 2] = (blue << 3) | (blue >> 2);
        data[to + 3] = 255;
        continue;
      }
      let from;
      if (paletteCount) {
        const bit = x * bits;
        const index = (bytes[source + (bit >> 3)] >> (8 - bits - (bit & 7))) & ((1 << bits) - 1);
        if (index >= paletteCount) throw invalid();
        from = headerSize + index * 4;
      } else {
        from = source + x * (bits >> 3);
      }
      data[to] = bytes[from + 2];
      data[to + 1] = bytes[from + 1];
      data[to + 2] = bytes[from];
      data[to + 3] = useAlpha ? bytes[from + 3] : 255;
    }
  }
  return { width, height, data };
}
