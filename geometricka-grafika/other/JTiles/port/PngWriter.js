import { Deflate } from './3rdparty/pako/deflate.mjs';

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

// ImageIO writes TYPE_INT_RGB with a None filter on every row, one level-9
// zlib stream, 32 KiB IDAT chunks, and no metadata besides IHDR.
export function writeJTilesPNG({ width: w, height: h, rows }) {
 const header = new Uint8Array(13), shape = new DataView(header.buffer);
 shape.setUint32(0, w);
 shape.setUint32(4, h);
 header.set([8, 2], 8);
 const parts = [signature];
 chunk(parts, 'IHDR', header);
 const compressor = new Deflate({ level: 9, chunkSize: 32768 });
 compressor.onData = data => chunk(parts, 'IDAT', data);
 const stride = 1 + 3 * w;
 const block = new Uint8Array(stride * Math.min(h, Math.max(1, Math.floor(262144 / stride))));
 let offset = 0;
 for (const row of rows) {
  let j = offset + 1;
  for (let i = 0; i < row.length; i += 4) {
   block[j++] = row[i];
   block[j++] = row[i + 1];
   block[j++] = row[i + 2];
  }
  offset += stride;
  if (offset === block.length) {
   if (!compressor.push(block)) throw new Error(compressor.msg);
   offset = 0;
  }
 }
 if (!compressor.push(block.subarray(0, offset), true)) throw new Error(compressor.msg);
 chunk(parts, 'IEND', empty);
 return new Blob(parts, { type: 'image/png' });
}
