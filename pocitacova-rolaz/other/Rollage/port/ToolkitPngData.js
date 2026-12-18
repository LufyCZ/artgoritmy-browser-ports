const signature = [137,80,78,71,13,10,26,10];
const crcTable = Uint32Array.from({length:256}, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});
function crc(buffer, from, to) {
  let value = 0xffffffff;
  for (let i=from; i<to; i++) value = (value >>> 8) ^ crcTable[(value ^ buffer[i]) & 255];
  return (value ^ 0xffffffff) >>> 0;
}

// AWT verifies each whole PNG chunk before exposing it to InflaterInputStream.
// Its 4 KiB input buffer is reused. On a truncated chunk the new length can
// survive while the read position is still the previous chunk's data pointer.
export function toolkitPngData(bytes, headerChunk) {
  if (!signature.every((byte,i)=>bytes[i]===byte)) throw new Error('Invalid PNG signature');
  let buffer = new Uint8Array(4096), pos = 0, limit = 0, source = 8, eof = false;
  let length = 0, start = 0, type;

  function fill() {
    if (eof) return;
    if (pos) {
      buffer.copyWithin(0,pos,limit);
      limit = Math.max(0,limit-pos);
      pos = 0;
    }
    const n = Math.min(buffer.length-limit,bytes.length-source);
    buffer.set(bytes.subarray(source,source+n),limit);
    source += n;
    limit += n;
    eof = limit < buffer.length;
  }

  function need(n) {
    if (limit-pos >= n) return true;
    fill();
    if (limit-pos >= n) return true;
    if (eof || n > bytes.length-source+limit-pos) return false;
    const grown = new Uint8Array(n+100);
    grown.set(buffer.subarray(pos,limit));
    buffer = grown;
    limit -= pos;
    pos = 0;
    fill();
    return limit >= n;
  }

  function next() {
    length = 0;
    if (!need(8)) return false;
    length = new DataView(buffer.buffer).getInt32(pos);
    if (length < 0) throw new Error('Invalid PNG chunk length');
    type = String.fromCharCode(...buffer.subarray(pos+4,pos+8));
    if (!need(length+12)) return false;
    const end = pos+8+length;
    if (new DataView(buffer.buffer).getUint32(end) !== crc(buffer,pos+4,end))
      throw new Error('PNG chunk CRC mismatch');
    start = pos+8;
    pos = end+4;
    return true;
  }

  function advance(onChunk, offset) {
    while (!length && next()) {
      if (type !== 'IDAT') {
        onChunk(type,buffer.subarray(start,start+length),offset);
        length = 0;
      }
    }
    return length > 0;
  }

  // This call is before the decoder publishes the dimensions. A failure
  // here rejects the image instead of opening a retained raster.
  advance(headerChunk);
  return offset => {
    if (!length && !advance(headerChunk,offset)) return null;
    const n = Math.min(512,length);
    if (start+n > buffer.length) throw new Error('Incomplete PNG chunk');
    const data = buffer.subarray(start,start+n);
    start += n;
    length -= n;
    return data;
  };
}
