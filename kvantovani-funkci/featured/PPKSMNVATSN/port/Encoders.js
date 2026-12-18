import { rgbaPixels } from './Renderer.js';
import { encodeJpeg } from '../../../../_runtime/ijg/Jpeg.mjs';
import { encodeWicPng } from './WicPng.js';

export function drawBitmap(canvas, bitmap) {
  canvas.width = bitmap.Width; canvas.height = bitmap.Height;
  canvas.getContext('2d').putImageData(new ImageData(rgbaPixels(bitmap), bitmap.Width, bitmap.Height), 0, 0);
}

export function encodeLzw(data) {
  const output = [];
  let dictionary = new Map(), next = 258, width = 9, pending = 0, bits = 0;
  const write = code => {
    pending = (pending << width) | code; bits += width;
    while (bits >= 8) { bits -= 8; output.push((pending >>> bits) & 255); }
    pending &= (1 << bits) - 1;
  };
  write(256);
  if (data.length) {
    let prefix = data[0];
    for (let i = 1; i < data.length; i++) {
      const key = (prefix << 8) | data[i], found = dictionary.get(key);
      if (found !== undefined) prefix = found;
      else {
        write(prefix);
        // The WIC writer clears with three dictionary slots still unused.
        if (next < 4093) {
          dictionary.set(key, next++);
          if (next === 1 << width && width < 12) width++;
        } else {
          write(256); dictionary = new Map(); next = 258; width = 9;
        }
        prefix = data[i];
      }
    }
    write(prefix);
    // TIFF's early code-width change also applies before the final EOI code.
    if (next === (1 << width) - 1 && width < 12) width++;
  }
  write(257);
  if (bits) output.push((pending << (8 - bits)) & 255);
  return new Uint8Array(output);
}

export function encodeTiff(bitmap) {
  const { Width: width, Height: height, data } = bitmap;
  const stride = width * 3, rows = Math.min(height, Math.max(1, Math.floor(12288 / stride)));
  const strips = [];
  let end = 8;
  for (let top = 0; top < height; top += rows) {
    const predicted = new Uint8Array(stride * Math.min(rows, height - top));
    for (let offset = 0; offset < predicted.length; offset += 3) {
      const source = top * stride + offset;
      for (let c = 0; c < 3; c++) {
        const index = source + 2 - c;
        predicted[offset + c] = (data[index] - (offset % stride ? data[index - 3] : 0)) & 255;
      }
    }
    const bytes = encodeLzw(predicted);
    strips.push({ offset: end, bytes });
    end += bytes.length;
  }
  const entries = 15, ifd = end + end % 2, bitsOffset = ifd + 2 + entries * 12 + 4;
  const tableBytes = strips.length > 1 ? strips.length * 4 : 0;
  const offsets = bitsOffset + 6, lengths = offsets + tableBytes;
  const xRes = lengths + tableBytes, yRes = xRes + 8;
  const bytes = new Uint8Array(yRes + 8), view = new DataView(bytes.buffer);
  view.setUint16(0, 0x4949, true); view.setUint16(2, 42, true); view.setUint32(4, ifd, true);
  view.setUint16(ifd, entries, true);
  let pos = ifd + 2;
  function tag(id, type, count, value) {
    view.setUint16(pos, id, true); view.setUint16(pos + 2, type, true);
    view.setUint32(pos + 4, count, true); view.setUint32(pos + 8, value, true); pos += 12;
  }
  tag(254, 4, 1, 0);
  tag(256, 4, 1, width); tag(257, 4, 1, height); tag(258, 3, 3, bitsOffset);
  tag(259, 3, 1, 5); tag(262, 3, 1, 2); tag(273, 4, strips.length, tableBytes ? offsets : 8);
  tag(277, 3, 1, 3); tag(278, 4, 1, rows);
  tag(279, 4, strips.length, tableBytes ? lengths : strips[0].bytes.length);
  tag(282, 5, 1, xRes); tag(283, 5, 1, yRes);
  tag(284, 3, 1, 1); tag(296, 3, 1, 2); tag(317, 3, 1, 2);
  for (let i = 0; i < 3; i++) view.setUint16(bitsOffset + i * 2, 8, true);
  for (const p of [xRes, yRes]) { view.setUint32(p, 96000, true); view.setUint32(p + 4, 1000, true); }
  strips.forEach((strip, i) => {
    bytes.set(strip.bytes, strip.offset);
    if (tableBytes) {
      view.setUint32(offsets + i * 4, strip.offset, true);
      view.setUint32(lengths + i * 4, strip.bytes.length, true);
    }
  });
  return bytes;
}

export function encodeWpfJpeg(bitmap) {
  return encodeJpeg({ width: bitmap.Width, height: bitmap.Height, data: rgbaPixels(bitmap) }, 90, { dpi: 96 });
}

export async function encodeImage(bitmap, filterIndex) {
  // AppModel.Export's encoder/filter mismatch is intentional.
  if (filterIndex === 3) return new Blob([encodeTiff(bitmap)], { type: 'image/tiff' });
  if (filterIndex === 1) return new Blob([encodeWpfJpeg(bitmap)], { type: 'image/jpeg' });
  return new Blob(encodeWicPng(bitmap), { type: 'image/png' });
}

export function download(blob, name) {
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
