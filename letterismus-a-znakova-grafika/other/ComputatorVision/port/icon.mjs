import { rgb } from './runtime.js';

const iconSize = 32; // Large system-icon metrics on the native reference.
const panel = 240; // COLOR_BTNFACE on the reference Windows desktop.
const invalid = () => new Error('Icon image is not valid.');
const stride = (width, bits) => Math.ceil(width * bits / 32) * 4;

function chooseFrame(directory, count) {
  let best, bestDistance = Infinity, bestOversize = true;
  for (let i = 0; i < count; i++) {
    const entry = 6 + i * 16;
    const width = directory.getUint8(entry) || 256, height = directory.getUint8(entry + 1) || 256;
    const distance = Math.abs(width - iconSize) + Math.abs(height - iconSize);
    const oversize = width > iconSize || height > iconSize;
    // Scan in file order. Once a frame fits, a later oversized frame
    // cannot replace it, even when it would be closer to the target.
    if ((bestOversize || !oversize) && distance <= bestDistance) {
      best = entry; bestDistance = distance; bestOversize = oversize;
    }
  }
  return best;
}

export function decodeVclIcon(buffer) {
  const directory = new DataView(buffer);
  if (directory.byteLength < 6 || directory.getUint16(0, true) || directory.getUint16(2, true) !== 1) throw invalid();
  const count = directory.getUint16(4, true), end = 6 + 16 * count;
  if (!count || end > directory.byteLength) throw invalid();
  const entry = chooseFrame(directory, count);
  const offset = directory.getUint32(entry + 12, true), length = directory.getUint32(entry + 8, true);
  if (offset < end || length < 4 || offset + length > directory.byteLength) throw invalid();
  const frame = new DataView(buffer, offset, length);
  const pixels = new Uint32Array(iconSize ** 2).fill(rgb(panel, panel, panel));
  const picture = { width: iconSize, height: iconSize, pixels, nonBitmap: true };
  if (frame.getUint32(0) === 0x89504e47) {
    picture.drawError = 'Out of system resources.';
    return picture;
  }
  if (length < 40) throw invalid();
  const header = frame.getUint32(0, true), width = frame.getInt32(4, true), doubledHeight = frame.getInt32(8, true);
  const height = doubledHeight / 2, depth = frame.getUint16(14, true);
  if (header !== 40 || width < 1 || height < 1 || width > 256 || height > 256 || doubledHeight % 2 ||
    frame.getUint16(12, true) !== 1 || frame.getUint32(16, true) || ![1, 4, 8, 16, 24, 32].includes(depth)) throw invalid();
  const colors = depth <= 8 ? frame.getUint32(32, true) || (1 << depth) : 0;
  const row = stride(width, depth), maskRow = stride(width, 1);
  const start = header + colors * 4, maskStart = start + row * height;
  if ((depth <= 8 && colors > (1 << depth)) || maskStart > length) throw invalid();
  let alpha = false;
  if (depth === 32) {
    for (let i = start + 3; i < maskStart; i += 4) {
      if (frame.getUint8(i)) { alpha = true; break; }
    }
  }
  if (!alpha && maskStart + maskRow * height > length) throw invalid();

  // TIcon paints the chosen HICON at its original size within a system-icon
  // sized TImage, rather than stretching a small raster to fit.
  for (let y = 0; y < Math.min(height, iconSize); y++) {
    const storedY = height - 1 - y;
    for (let x = 0; x < Math.min(width, iconSize); x++) {
      const bit = x * depth;
      let position = start + row * storedY + (bit >> 3), r, g, b;
      if (colors) {
        const index = (frame.getUint8(position) >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
        if (index >= colors) throw invalid();
        position = header + 4 * index;
      }
      if (depth === 16) {
        const packed = frame.getUint16(position, true);
        const expand = value => (value << 3) | (value >> 2);
        r = expand((packed >> 10) & 31); g = expand((packed >> 5) & 31); b = expand(packed & 31);
      } else {
        r = frame.getUint8(position + 2); g = frame.getUint8(position + 1); b = frame.getUint8(position);
      }
      if (alpha) {
        const a = frame.getUint8(position + 3), base = Math.round(panel * (255 - a) / 255);
        const blend = c => base + Math.floor(c * a / 255);
        r = blend(r); g = blend(g); b = blend(b);
      } else if (frame.getUint8(maskStart + maskRow * storedY + (x >> 3)) & (128 >> (x & 7))) {
        r ^= panel; g ^= panel; b ^= panel;
      }
      pixels[y * iconSize + x] = rgb(r, g, b);
    }
  }
  return picture;
}
