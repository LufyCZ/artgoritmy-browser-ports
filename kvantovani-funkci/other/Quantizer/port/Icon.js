// Icon export behavior adapted from ImageMagick 7.0.6-7.
// Copyright 1999-2017 ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
export function encodeIcon(rgba, width, height, filename) {
  // 200×200 is the only supported export preset that fits the archived
  // icon writer. Its 256×256 PNG branch is not reachable in Quantizer.
  if (width > 256 || height > 256) {
    throw new Error(`Quantizer.exe: WidthOrHeightExceedsLimit \`${filename}' @ error/icon.c/WriteICONImage/935`);
  }
  const header = new Uint8Array(22 + 40);
  const fields = new DataView(header.buffer);
  const word = (offset, value) => fields.setUint16(offset, value, true);
  const dword = (offset, value) => fields.setUint32(offset, value, true);
  const maskStride = Math.ceil(width / 32) * 4;
  const pixels = new Uint8Array(width * height * 4), mask = new Uint8Array(maskStride * height);

  // The CUR and ICON aliases use the very same type-1 icon container.
  word(2, 1);
  word(4, 1);
  header[6] = width;
  header[7] = height;
  word(10, 1);
  word(12, 32);
  dword(14, 40 + pixels.length + mask.length);
  dword(18, 22);
  dword(22, 40);
  dword(26, width);
  dword(30, height * 2);
  word(34, 1);
  word(36, 32);
  dword(42, pixels.length);

  // The XOR plane retains straight BGRA. Only alpha zero sets an AND bit.
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const from = ((height - 1 - y) * width + x) * 4, to = (y * width + x) * 4;
    pixels[to] = rgba[from + 2];
    pixels[to + 1] = rgba[from + 1];
    pixels[to + 2] = rgba[from];
    const alpha = rgba[from + 3];
    pixels[to + 3] = alpha;
    if (alpha === 0) mask[y * maskStride + (x >> 3)] |= 128 >> (x & 7);
  }
  return new Blob([header, pixels, mask], {type: 'image/x-icon'});
}
