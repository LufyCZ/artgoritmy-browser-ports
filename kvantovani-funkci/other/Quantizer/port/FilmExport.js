const textEncoder = new TextEncoder();

function textField(dest, offset, size, value) {
  // Keep the terminating zero even when a UTF-8 name fills the field.
  textEncoder.encodeInto(value, dest.subarray(offset, offset + size - 1));
}

// DPX preserves the straight RGBA framebuffer in big-endian Q16.
export function encodeDpx(data, width, height, now = new Date()) {
  const header = new Uint8Array(8192);
  const fields = new DataView(header.buffer);
  textField(header, 0, 5, 'SDPX');
  fields.setUint32(4, header.length);
  textField(header, 8, 8, 'V2.0');
  // The shipped delegate advertises a four-byte stride even though its
  // uncompressed 16-bit RGBA payload takes eight bytes per pixel.
  fields.setUint32(16, 8192 + width * height * 4);
  fields.setUint32(20, 1);
  fields.setUint32(24, 1664);
  fields.setUint32(28, 384);
  textField(header, 136, 24, now.toISOString().slice(0, 19) + '+00:');
  textField(header, 160, 100, 'file:///mingw64/share/doc/ImageMagick-7/index.html');
  fields.setUint32(660, 0xffffffff); // Encryption key not present.
  fields.setUint16(770, 1);
  fields.setUint32(772, width);
  fields.setUint32(776, height);
  header[800] = 51; // RGBA descriptor.
  header[803] = 16;
  fields.setUint32(808, header.length); // First image element.
  const pixels = new Uint8Array(data.length * 2);
  for (let i = 0; i < data.length; i++) {
    pixels[2 * i] = data[i];
    pixels[2 * i + 1] = data[i];
  }
  return new Blob([header, pixels], {type:'image/x-dpx'});
}

// Quantize linear sRGB to a Q16 map index before the printing-density
// transform. Cineon's 10-bit log reference codes are scaled to 16 bits.
const referenceBlack = 95, referenceWhite = 685, densityStep = 0.002 / 0.6;
const black = 10 ** ((referenceBlack - referenceWhite) * densityStep);
const cineon = Uint16Array.from({length: 256}, (_, byte) => {
  const c = byte / 255;
  const linear = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  const quantum = Math.round(linear * 65535) / 65535;
  const code = referenceWhite + Math.log10(black + quantum * (1 - black)) / densityStep;
  return Math.round(code * 65535 / 1024);
});

export function encodeCineon(data, width, height, filename, now = new Date()) {
  const header = new Uint8Array(2048);
  const fields = new DataView(header.buffer);
  fields.setUint32(0, 0x802a5fd7);
  fields.setUint32(4, header.length);
  fields.setUint32(8, 1024);
  fields.setUint32(12, 1024);
  fields.setUint32(20, 8192 + width * height * 4);
  textField(header, 24, 8, 'V4.5');
  const utc = now.toISOString();
  for (const offset of [32, 720]) {
    textField(header, offset, 100, filename);
    textField(header, offset + 100, 12, utc.slice(0, 10).replaceAll('-', ':'));
    textField(header, offset + 112, 12, utc.slice(11, 19));
  }
  header[193] = 3;
  // The original fills all eight descriptor slots even though only RGB
  // is present. The nominal quantity and density ranges are unchanged.
  for (let at = 196; at < 420; at += 28) {
    header[at + 2] = 16;
    fields.setUint32(at + 4, width);
    fields.setUint32(at + 8, height);
    fields.setFloat32(at + 20, 65535);
    fields.setFloat32(at + 24, 2.048);
  }
  [0.3127,0.329,0.64,0.33,0.3,0.6,0.15,0.06].forEach((value,i) =>
    fields.setFloat32(420 + i * 4, value));
  header[681] = 5; // Word-aligned data packing.
  fields.setFloat32(980, 1 / 2.2);
  const pixels = new Uint8Array(width * height * 6);
  const payload = new DataView(pixels.buffer);
  for (let src = 0, dst = 0; src < data.length; src += 4, dst += 6)
    for (let channel = 0; channel < 3; channel++)
      payload.setUint16(dst + 2 * channel, cineon[data[src + channel]]);
  return new Blob([header, pixels], {type:'image/x-cineon'});
}
