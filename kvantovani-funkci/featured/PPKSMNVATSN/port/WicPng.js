import { deflate } from './3rdparty/pako/deflate.mjs';

const signature = new Uint8Array([137,80,78,71,13,10,26,10]);
const text = new TextEncoder();
const crcTable = Uint32Array.from({ length: 256 }, (_, byte) => {
  for (let bit = 0; bit < 8; bit++) byte = (byte >>> 1) ^ ((byte & 1) ? 0xedb88320 : 0);
  return byte;
});

function chunk(name, data = new Uint8Array()) {
  const bytes = new Uint8Array(data.length + 12), view = new DataView(bytes.buffer);
  view.setUint32(0, data.length);
  bytes.set(text.encode(name), 4);
  bytes.set(data, 8);
  let crc = ~0;
  for (let i = 4; i < bytes.length - 4; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
  view.setUint32(bytes.length - 4, ~crc);
  return bytes;
}

function paeth(left, above, diagonal) {
  const a = Math.abs(above - diagonal), b = Math.abs(left - diagonal);
  const c = Math.abs(left + above - 2 * diagonal);
  return a <= b && a <= c ? left : b <= c ? above : diagonal;
}

export function filterRows({ Width: width, Height: height, data }) {
  const stride = width * 3, rowSize = stride + 1;
  const result = new Uint8Array(rowSize * height);
  const filters = Array.from({ length: 5 }, () => new Uint8Array(stride));
  const colorSwap = (i) => i + 2 - 2 * (i % 3);
  for (let y = 0; y < height; y++) {
    const source = y * stride, output = y * rowSize;
    const row = filters[0];
    let best = 0, least = 0;
    for (let i = 0; i < stride; i++) {
      const sample = row[i] = data[source + colorSwap(i)];
      least += sample < 128 ? sample : 256 - sample;
    }

    const consider = (type, penalty = 0) => {
      let sum = penalty;
      const target = filters[type];
      for (let i = 0; i < stride; i++) {
        const left = i >= 3 ? row[i - 3] : 0;
        const above = y ? data[source - stride + colorSwap(i)] : 0;
        const diagonal = y && i >= 3 ? data[source - stride + colorSwap(i - 3)] : 0;
        const prediction = type === 1 ? left : type === 2 ? above
          : type === 3 ? (left + above) >>> 1 : paeth(left, above, diagonal);
        const residual = target[i] = (row[i] - prediction) & 255;
        sum += residual < 128 ? residual : 256 - residual;
      }
      if (sum < least) { best = type; least = sum; }
    };

    // WIC ranks signed residuals, keeping the lowest filter number on a tie.
    // Paeth is the expensive fallback, considered only above a residual cost floor.
    if (least && width > 1) consider(1);
    if (least && y) consider(2);
    if (least && (y || width > 1)) consider(3);
    if (y && width > 1 && least > 16 * stride) {
      if (stride <= 4096) consider(4, 4 * stride);
      else best = 0;
    }
    result[output] = best;
    result.set(filters[best], output + 1);
  }
  return result;
}

export function encodeWicPng(bitmap) {
  const rows = filterRows(bitmap), header = new Uint8Array(13), view = new DataView(header.buffer);
  view.setUint32(0, bitmap.Width);
  view.setUint32(4, bitmap.Height);
  header.set([8, 2], 8);
  const parts = [signature, chunk('IHDR', header), chunk('sRGB', new Uint8Array([0])),
    chunk('gAMA', new Uint8Array([0, 0, 0xb1, 0x8f])),
    chunk('pHYs', new Uint8Array([0, 0, 0x0e, 0xc3, 0, 0, 0x0e, 0xc3, 1]))];
  const compressed = deflate(rows, { level: 4, memLevel: 9, strategy: 1,
    windowBits: Math.min(15, Math.ceil(Math.log2(rows.length + 256))) });

  // The first IDAT fills the remainder of WIC's 64 KiB output buffer.
  let block = 65536 - 8 - parts.reduce((size, part) => size + part.length, 0);
  for (let offset = 0; offset < compressed.length;) {
    const data = compressed.subarray(offset, offset + block);
    parts.push(chunk('IDAT', data));
    offset += data.length;
    block = 65536 - 12;
  }
  return parts.concat(chunk('IEND'));
}
