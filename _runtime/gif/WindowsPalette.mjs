const side = 32;
const countLimit = 0x1fffff;

function colorBox(counts, min, max) {
  let count = 0, red = 0, green = 0, blue = 0;
  for (let r = min[0]; r <= max[0]; r++) {
    for (let g = min[1]; g <= max[1]; g++) {
      const base = (r << 10) | (g << 5);
      for (let b = min[2]; b <= max[2]; b++) {
        const n = counts[base | b];
        count += n; red += r * n; green += g * n; blue += b * n;
      }
    }
  }
  const span = max.map((value, i) => value - min[i]);
  let axis = 0;
  if (span[1] > span[axis]) axis = 1;
  if (span[2] > span[axis]) axis = 2;
  return { min, max, count, sum: [red, green, blue], axis, score: count * span[axis] };
}

// WIC's adaptive GIF palette. Each 5-bit RGB bin starts with one vote,
// including bins not present in the image. Straight RGB beneath zero alpha
// participates in the histogram. Alpha is handled in the indexed conversion.
export function adaptiveGifPalette(rgba, limit = 255) {
  const counts = new Uint32Array(side ** 3).fill(1);
  for (let p = 0; p < rgba.length; p += 4) {
    const key = ((rgba[p] >> 3) << 10) | ((rgba[p + 1] >> 3) << 5) | (rgba[p + 2] >> 3);
    if (counts[key] < countLimit) counts[key]++;
  }

  const boxes = [colorBox(counts, [0, 0, 0], [31, 31, 31])];
  while (boxes.length < limit) {
    let best = 0;
    for (let i = 1; i < boxes.length; i++) if (boxes[i].score > boxes[best].score) best = i;
    const { min, max, count, sum, axis, score } = boxes[best];
    if (!score) break;
    const cut = Math.floor(sum[axis] / count);
    const upperMin = min.slice(), lowerMax = max.slice();
    upperMin[axis] = cut + 1;
    lowerMax[axis] = cut;
    // Keep the high half in place and append the low half. Insertion order
    // breaks ties both when splitting and when sorting the final palette.
    boxes[best] = colorBox(counts, upperMin, max);
    boxes.push(colorBox(counts, min, lowerMax));
  }

  boxes.sort((a, b) => b.count - a.count);
  const palette = new Uint8Array(3 * boxes.length);
  for (const [i, {sum, count}] of boxes.entries()) {
    for (let c = 0; c < 3; c++) palette[3 * i + c] = Math.floor((255 * Math.floor(sum[c] / count) + 15) / 31);
  }
  return palette;
}
