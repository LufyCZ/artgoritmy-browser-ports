// Collage draws the source into an opaque Java2D surface. Before drawing,
// the BMP reader still checks numeric Java ICC tags (not Windows LINK/MBED).
function unchecked(name, message = '') {
  return Object.assign(new Error(message), {name});
}

function profileColorSpace(view) {
  const invalid = () => new Error('Invalid ICC Profile Data');
  if (view.byteLength < 132 || view.getUint32(36) !== 0x61637370) throw invalid();
  const declared = view.getUint32(0), count = view.getUint32(128);
  if (count > 100 || declared < 132 + count * 12 || declared > view.byteLength) throw invalid();
  for (let i = 0, at = 136; i < count; ++i, at += 12) {
    const start = view.getUint32(at), size = view.getUint32(at + 4);
    if (start < 132 || start + size > declared) throw invalid();
  }
  return view.getUint32(16);
}

export function checkBmpDrawingProfile(view) {
  const header = view.getUint32(14, true);
  if (header < 108) return;
  const type = view.getUint32(70, true);
  if (type !== 3 && type !== 4) return;

  // The reader seeks relative to its position *after* reading the palette.
  // V4 has no profile fields, so their values remain zero.
  const length = header === 124 ? view.getInt32(130, true) : 0;
  const offset = header === 124 ? view.getInt32(126, true) : 0;
  const paletteSize = Math.trunc((view.getUint32(10, true) - 14 - header) / 4) * 4;
  const start = 14 + paletteSize + offset;
  if (start < 0) throw unchecked('IndexOutOfBoundsException', 'pos < flushedPos!');
  if (length < 0) throw unchecked('NegativeArraySizeException');
  if (length && start + length > view.byteLength) throw new Error('Incomplete BMP profile');

  // Java drew the stored samples for the tested missing-profile references.
  // The browser cannot resolve a profile filename from an uploaded BMP.
  if (type === 3) return;
  if (!length) throw new Error('Invalid ICC Profile Data');
  const profile = new DataView(view.buffer, view.byteOffset + start, length);
  const colorSpace = profileColorSpace(profile);

  const bits = view.getUint16(28, true), compression = view.getUint32(30, true);
  if (compression === 4 || compression === 5 || bits <= 8) return;
  if ((bits === 16 || bits === 32) && colorSpace !== 0x52474220)
    throw new Error('ColorSpace must be TYPE_RGB.');
  // A gray component model can be built for BGR24, but Java only throws
  // when the incompatible 3-channel raster is attached to it.
  if (bits === 24 && colorSpace === 0x47524159)
    throw unchecked('IllegalArgumentException', 'Raster is incompatible with ColorModel');
  if (colorSpace === 0x52474220) return new Uint8Array(profile.buffer,profile.byteOffset,profile.byteLength);
}
