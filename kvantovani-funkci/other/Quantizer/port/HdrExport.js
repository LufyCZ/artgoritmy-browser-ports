// The bundled Q16 HDRI writer stores linear RGB in float32 Quantum samples.
const quantumScale = 1 / 65535;
const linear = Float64Array.from({length: 256}, (_, byte) => {
  const c = byte / 255;
  const decoded = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return Math.fround(decoded * 65535);
});

function writePlane(plane, output, at) {
  let start = 0;
  while (start < plane.length) {
    let end = start, run = 0, lastShort = 0;
    // Find the next run of at least four, leaving earlier bytes as literals.
    while (run < 4 && end < plane.length) {
      end += run;
      lastShort = run;
      if (end === plane.length) { run = 0; break; }
      run = 1;
      while (run < 127 && end + run < plane.length && plane[end + run] === plane[end]) run++;
    }
    if (lastShort > 1 && end - start === lastShort) {
      output[at++] = 128 + lastShort;
      output[at++] = plane[start];
      start = end;
    }
    while (start < end) {
      const count = Math.min(end - start, 128);
      output[at++] = count;
      output.set(plane.subarray(start, start + count), at);
      at += count;
      start += count;
    }
    if (run >= 4) {
      output[at++] = 128 + run;
      output[at++] = plane[end];
      start += run;
    }
  }
  return at;
}

export function encodeHdr(data, width, height) {
  const header = '#?RGBE\nGAMMA=1\nPRIMARIES=0 0 0 0 0 0 0 0\nFORMAT=32-bit_rle_rgbe\n\n'
    + `-Y ${height} +X ${width}\n`;
  const parts = [header];
  const useRle = width >= 8 && width <= 32767;
  const row = new Uint8Array(4 * width);
  const packet = useRle ? new Uint8Array(4 + 4 * (width + Math.ceil(width / 128))) : null;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x);
      const r = linear[data[i]], g = linear[data[i + 1]], b = linear[data[i + 2]];
      const max = Math.max(r, g, b) * quantumScale;
      const exponent = max > 0 ? Math.floor(Math.log2(max)) + 1 : 0;
      const scale = max > 0 ? 2 ** (8 - exponent) : 0;
      const base = useRle ? x : x * 4, step = useRle ? width : 1;
      // The input is straight RGBA. RGBE has no alpha, but it does not
      // composite transparent pixels against a background.
      row[base] = (scale * quantumScale) * r;
      row[base + step] = (scale * quantumScale) * g;
      row[base + 2 * step] = (scale * quantumScale) * b;
      row[base + 3 * step] = max > 0 ? exponent + 128 : 0;
    }
    if (!useRle) {
      parts.push(row.slice());
      continue;
    }
    packet.set([2, 2, width >> 8, width & 255]);
    let at = 4;
    for (let channel = 0; channel < 4; channel++)
      at = writePlane(row.subarray(channel * width, (channel + 1) * width), packet, at);
    parts.push(packet.slice(0, at));
  }
  return new Blob(parts, {type: 'image/vnd.radiance'});
}
