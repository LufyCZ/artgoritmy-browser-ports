// TJPEGImage uses the stored raster, not the EXIF slideshow orientation.
// Remove only EXIF APP1 markers from the temporary browser decode stream;
// preserve other APP markers (including ICC profiles), tables and scan data.
export function jpegRasterParts(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return [bytes];
  const parts = [], exif = [0x45, 0x78, 0x69, 0x66, 0, 0];
  let cursor = 2, start = 0;
  while (cursor + 3 < bytes.length && bytes[cursor] === 0xff) {
    const markerStart = cursor;
    while (bytes[cursor] === 0xff) cursor++;
    const marker = bytes[cursor++];
    if (marker === 0xda || marker === 0xd9 || marker === undefined) break;
    if (marker === 1 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (cursor + 1 >= bytes.length) break;
    const size = bytes[cursor] * 256 + bytes[cursor + 1];
    const end = cursor + size;
    if (size < 2 || end > bytes.length) break;
    if (marker === 0xe1 && size >= 2 + exif.length &&
        exif.every((value, i) => bytes[cursor + 2 + i] === value)) {
      parts.push(bytes.subarray(start, markerStart));
      start = end;
    }
    cursor = end;
  }
  parts.push(bytes.subarray(start));
  return parts;
}
