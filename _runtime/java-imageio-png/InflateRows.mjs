import { Inflate } from '../pako/inflate.mjs';

export function inflatePngRows(read, size) {
  // Java fills compressed input in 512-byte reads and buffers up to 8192
  // decompressed bytes per read. An inflater error discards bytes from that
  // read only, not the previously delivered bytes or completed rows.
  const inflate = new Inflate({windowBits:15,chunkSize:8192});
  const chunks = [];
  let count = 0, pending = null;
  inflate.onData = chunk => {
    chunks.push(chunk);
    count += chunk.length;
    pending = null;
  };
  while (count + (pending?.length ?? 0) < size && !inflate.ended) {
    let input;
    // Toolkit readers may encounter metadata between compressed chunks.
    // Pass the inflated position so they can relate it to completed rows.
    try { input = read(count + (pending?.length ?? 0)); } catch { break; }
    if (!input || !inflate.push(input)) break;
    if (!inflate.ended) pending = inflate.strm.output.subarray(0,inflate.strm.next_out);
  }
  if (pending?.length) { chunks.push(pending); count += pending.length; }
  const raw = new Uint8Array(Math.min(size,count));
  for (let offset=0,i=0; offset<raw.length; i++) {
    const chunk=chunks[i].subarray(0,raw.length-offset);
    raw.set(chunk,offset);
    offset+=chunk.length;
  }
  return raw;
}
