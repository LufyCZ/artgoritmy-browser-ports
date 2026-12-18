import { deflate } from './3rdparty/pako/deflate.mjs';

const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const empty = new Uint8Array();
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
 for (let bit = 0; bit < 8; bit++) n = n >>> 1 ^ (n & 1 ? 0xedb88320 : 0);
 return n;
});

function chunk(parts, name, data) {
 const header = new Uint8Array(8), checksum = new Uint8Array(4);
 new DataView(header.buffer).setUint32(0, data.length);
 let crc = -1;
 for (let i = 0; i < 4; i++) {
  const c = name.charCodeAt(i);
  header[4 + i] = c;
  crc = crc >>> 8 ^ crcTable[(crc ^ c) & 255];
 }
 for (const byte of data) crc = crc >>> 8 ^ crcTable[(crc ^ byte) & 255];
 new DataView(checksum.buffer).setUint32(0, ~crc);
 parts.push(header, data, checksum);
}

// MainFrame always passes a TYPE_INT_RGB result to ImageIO.write. The PNG writer
// emits RGB with a None filter on every non-indexed row, one level-9 zlib
// stream, 32 KiB IDAT chunks, and no metadata besides IHDR.
export function writeTextCollagePNG({ width: w, height: h, data }) {
 const header = new Uint8Array(13), shape = new DataView(header.buffer);
 shape.setUint32(0, w);
 shape.setUint32(4, h);
 header.set([8, 2], 8);
 const stride = 1 + 3 * w, rows = new Uint8Array(stride * h);
 for (let y = 0, i = 0; y < h; y++) {
  let j = y * stride + 1;
  for (let x = 0; x < w; x++, i += 4) {
   rows[j++] = data[i];
   rows[j++] = data[i + 1];
   rows[j++] = data[i + 2];
  }
 }
 const compressed = deflate(rows, { level: 9 });
 const parts = [signature];
 chunk(parts, 'IHDR', header);
 for (let offset = 0; offset < compressed.length; offset += 32768) {
  chunk(parts, 'IDAT', compressed.subarray(offset, offset + 32768));
 }
 chunk(parts, 'IEND', empty);
 const bytes = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
 let at = 0;
 for (const part of parts) { bytes.set(part, at); at += part.length; }
 return bytes;
}
