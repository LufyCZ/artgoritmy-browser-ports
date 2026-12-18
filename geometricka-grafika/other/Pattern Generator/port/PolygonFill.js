const SUBPIXELS = 8;
const f = Math.fround;
const mul255 = (component, alpha) => Math.floor((component * alpha + 127) / 255);

// Scan-convert Processing's straight, closed path with Java 8's 8×8 mask.
// Edge stepping uses binary32, and span widths count integer subpixel samples.
export function paintPolygon(pixels, width, height, vertices, color) {
  if (vertices.length < 3) return;
  paintContours(pixels,width,height,[vertices],color);
}

export function paintContours(pixels,width,height,contours,color) {
  const edges = [];
  let left = width, right = 0, top = height * SUBPIXELS, bottom = 0;
  for (const vertices of contours) for (let i = 0; i < vertices.length; i++) {
    let [x0, y0] = vertices[i], [x1, y1] = vertices[(i + 1) % vertices.length];
    const winding = y0 < y1 ? 1 : -1;
    if (winding < 0) { [x0, x1] = [x1, x0]; [y0, y1] = [y1, y0]; }
    x0 *= SUBPIXELS; x1 *= SUBPIXELS; y0 *= SUBPIXELS; y1 *= SUBPIXELS;
    const start = Math.max(0, Math.ceil(y0)), end = Math.min(height * SUBPIXELS, Math.ceil(y1));
    if (start >= end) continue;
    const slope = f(f(x1 - x0) / f(y1 - y0));
    edges.push({ start, end, slope, winding, x: f(x0 + f(f(start - y0) * slope)) });
    left = Math.min(left, Math.floor(Math.ceil(Math.min(x0, x1)) / SUBPIXELS));
    right = Math.max(right, Math.ceil(Math.max(x0, x1) / SUBPIXELS));
    top = Math.min(top, start);
    bottom = Math.max(bottom, end);
  }
  left = Math.max(left, 0); right = Math.min(right, width);
  if (left >= right || top >= bottom) return;
  const row = new Uint8Array(right - left), hits = [];
  for (let y = top; y < bottom; y++) {
    hits.length = 0;
    for (const edge of edges) {
      if (edge.start > y || edge.end <= y) continue;
      hits.push(2 * Math.trunc(edge.x) + (edge.winding > 0 ? 1 : 0));
      edge.x = f(edge.x + edge.slope);
    }
    hits.sort((a,b) => a - b);
    let winding = 0, last = left * SUBPIXELS;
    for (const hit of hits) {
      const current = hit >> 1;
      if (winding) {
        const a = Math.max(last, left * SUBPIXELS), b = Math.min(current, right * SUBPIXELS);
        for (let x = Math.floor(a / SUBPIXELS); x < Math.ceil(b / SUBPIXELS); x++) {
          const covered = Math.min(b, (x + 1) * SUBPIXELS) - Math.max(a, x * SUBPIXELS);
          if (covered > 0) row[x - left] += covered;
        }
      }
      winding += (hit & 1) ? 1 : -1;
      last = current;
    }
    if (y % SUBPIXELS === SUBPIXELS - 1 || y + 1 === bottom) {
      const start = 4 * (Math.floor(y / SUBPIXELS) * width + left);
      for (let x = 0; x < row.length; x++) {
        const count = row[x];
        if (!count) continue;
        const alpha = Math.floor((255 * count + 16) / 64), i = start + x * 4;
        for (let c = 0; c < 3; c++) pixels[i + c] = mul255(color[c], alpha) + mul255(pixels[i + c], 255 - alpha);
      }
      row.fill(0);
    }
  }
}
