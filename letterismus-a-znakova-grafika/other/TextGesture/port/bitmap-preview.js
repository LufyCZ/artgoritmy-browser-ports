import { linearDrawTransform } from '../../../../_runtime/gdip-linear-transform.mjs';

const f = Math.fround;
const div255 = n => Math.floor((n + 127) / 255);
const lerp = (a, b, weight) => (a * (256 - weight) + b * weight + 128) >> 8;

export function readPreviewPixels(bitmap) {
  const {width, height, straightPixels, initialCanvasPixels} = bitmap;
  const {data} = bitmap.getContext('2d').getImageData(0, 0, width, height);
  for (let i = 0; i < data.length; i += 4) {
    // Canvas can lose straight RGB at low alpha. Use the decoder's values
    // where the project bitmap still matches the originally uploaded pixel.
    const src = straightPixels && data[i] === initialCanvasPixels[i] &&
      data[i+1] === initialCanvasPixels[i+1] && data[i+2] === initialCanvasPixels[i+2] &&
      data[i+3] === initialCanvasPixels[i+3] ? straightPixels : data;
    for (let c = 0; c < 3; ++c) data[i+c] = div255(src[i+c] * data[i+3]);
  }
  return data;
}

export function drawDpiPreview(g, source, sw, sh, x, y, dpiX, dpiY) {
  // DrawImageUnscaled uses 96 DPI on the window and the raster's own
  // resolution to build the destination points. Pan remains in pixels.
  const right = f(x + f(sw * 96 / f(dpiX))), bottom = f(y + f(sh * 96 / f(dpiY)));
  const l = Math.max(0, x), t = Math.max(0, y);
  const w = Math.min(g.canvas.width, Math.ceil(right)) - l;
  const h = Math.min(g.canvas.height, Math.ceil(bottom)) - t;
  if (w <= 0 || h <= 0) return;
  const {xStep,yStep,xPhase,yPhase} = linearDrawTransform(sw, sh, x, y, right, bottom, 0, g.canvas.height);
  const out = g.createImageData(w,h);
  const xs = new Int32Array(w);
  for (let u = 0; u < w; ++u) xs[u] = ((l + u) * xStep + xPhase) >> 8;
  for (let v = 0; v < h; ++v) {
    const sy = ((t + v) * yStep + yPhase) >> 8;
    const iy = sy >> 8, fy = sy & 255;
    const above = iy >= 0 && iy < sh, below = iy + 1 >= 0 && iy + 1 < sh;
    for (let u = 0; u < w; ++u) {
      const sx = xs[u], ix = sx >> 8, fx = sx & 255;
      const left = ix >= 0 && ix < sw, right = ix + 1 >= 0 && ix + 1 < sw;
      const a = (iy * sw + ix) * 4, b = a + 4 * sw;
      const mix = c => lerp(
        above ? lerp(left ? source[a+c] : 0, right ? source[a+4+c] : 0, fx) : 0,
        below ? lerp(left ? source[b+c] : 0, right ? source[b+4+c] : 0, fx) : 0, fy);
      const p = (v * w + u) * 4;
      const gray = div255((255 - mix(3)) * 128);
      for (let c = 0; c < 3; ++c) out.data[p+c] = mix(c) + gray;
      out.data[p+3] = 255;
    }
  }
  g.putImageData(out,l,t);
}
