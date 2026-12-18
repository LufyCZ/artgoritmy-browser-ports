// The app passes a direct RGBA framebuffer to the ImageMagick PCX delegate.
// Even fully opaque frames keep all four planes. RLE stops at each plane's
// scanline, and a single value at or above 192 still needs a run marker.
export function encodePcx(data, width, height, dcx = false) {
  const header = new Uint8Array(128);
  const fields = new DataView(header.buffer);
  header.set([10, 5, 1, 8]);
  fields.setUint16(8, width - 1, true);
  fields.setUint16(10, height - 1, true);
  header[65] = 4;
  fields.setUint16(66, width, true);
  fields.setUint16(68, 1, true);

  const parts = [];
  if (dcx) {
    const directory = new Uint8Array(4100);
    const entries = new DataView(directory.buffer);
    entries.setUint32(0, 0x3ade68b1, true);
    entries.setUint32(4, directory.length, true);
    parts.push(directory);
  }
  parts.push(header);

  const block = new Uint8Array(width * 8 * Math.min(height, 32));
  let used = 0;
  for (let y = 0; y < height; y++) {
    for (let channel = 0; channel < 4; channel++) {
      const first = y * width * 4 + channel;
      for (let x = 0; x < width;) {
        const value = data[first + x * 4];
        let count = 1;
        while (count < 63 && x + count < width && data[first + (x + count) * 4] === value)
          count++;
        if (count > 1 || value >= 192) block[used++] = 192 | count;
        block[used++] = value;
        x += count;
      }
    }
    if ((y + 1) % 32 === 0 || y + 1 === height) {
      parts.push(block.slice(0, used));
      used = 0;
    }
  }
  return new Blob(parts, {type: dcx ? 'image/x-dcx' : 'image/x-pcx'});
}
