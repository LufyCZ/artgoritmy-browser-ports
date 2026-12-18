// Read Windows BMP RLE commands in on-disk row order.
const invalid = () => new Error('Invalid BMP');

export function readBmpRle(bytes, start, end, width, height, bits, store) {
  let p = start, x = 0, y = 0;
  const read = () => {
    if (p >= end) throw invalid();
    return bytes[p++];
  };
  const emit = index => {
    if (x >= width || y >= height) throw invalid();
    store(x++, y, index);
  };
  while (p < end) {
    const count = read(), op = read();
    if (count) {
      for (let i = 0; i < count; i++) emit(bits === 8 ? op : i % 2 ? op & 15 : op >> 4);
    } else if (op === 0) {
      x = 0;
      y++;
    } else if (op === 1) {
      return;
    } else if (op === 2) {
      x += read();
      y += read();
      if (x > width || y >= height) throw invalid();
    } else {
      const length = bits === 8 ? op : Math.ceil(op / 2);
      if (p + length + (length & 1) > end) throw invalid();
      for (let i = 0; i < op; i++) {
        const sample = bytes[p + (bits === 8 ? i : i >> 1)];
        emit(bits === 8 ? sample : i % 2 ? sample & 15 : sample >> 4);
      }
      p += length + (length & 1);
    }
  }
  throw invalid();
}
