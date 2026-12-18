import {linearZoomTransform} from '../../../../_runtime/gdip-linear-transform.mjs';

const FIXED_ONE = 65536;
const FIXED_SQUARED = FIXED_ONE * FIXED_ONE;

function axis(start, length, step, phase) {
  const weights = new Int32Array(length), indices = new Int32Array(length);
  for (let i = 0; i < length; ++i) {
    const position = Math.floor(((start + i) * step + phase) / 256);
    indices[i] = position >> 8;
    weights[i] = position & 255;
  }
  return {indices, weights};
}

function linear(a, b, weight) {
  return (a * (256 - weight) + b * weight + 128) >> 8;
}

// GDI+ truncates the step and reciprocal separately to 16.16 fixed
// point. Keep the same phase when painting a scrolled rectangle.
function coverage(start, count, source, dest, anchor = 0) {
  const scale = source * FIXED_ONE / dest;
  const step = Math.floor(scale);
  // Seed the vertical filter before the clip and advance by the truncated
  // step. The reducer primes two rows at 2:1 or stronger and three otherwise.
  const leadingRows = Math.min(anchor, scale >= 2 * FIXED_ONE ? 2 : 3);
  const origin = Math.round((anchor - leadingRows) * scale) + leadingRows * step;
  return Array.from({length: count}, (_, i) => {
    const from = origin + (start + i - anchor) * step, to = from + step;
    const first = Math.floor(from / FIXED_ONE), last = Math.ceil(to / FIXED_ONE);
    const weights = new Int32Array(last - first);
    for (let k = first; k < last; ++k)
      weights[k - first] = Math.min(to, (k + 1) * FIXED_ONE) - Math.max(from, k * FIXED_ONE);
    return {first, weights};
  });
}

function areaByte(sum, reciprocal) {
  // The product is wider than a JS bitwise operation. The original adds
  // a half-unit before shifting after each pass, not after both axes.
  return Math.floor((sum * reciprocal + FIXED_SQUARED / 2) / FIXED_SQUARED);
}

function shrinkRender(image, width, height, left, top, rect, anchorY) {
  const xs = coverage(left, rect.width, image.width, width);
  const ys = coverage(top, rect.height, image.height, height, anchorY);
  const xReciprocal = Math.floor(width * FIXED_ONE / image.width);
  const yReciprocal = Math.floor(height * FIXED_ONE / image.height);
  const firstRow = ys[0].first, tail = ys.at(-1);
  const rows = tail.first + tail.weights.length - firstRow;
  const stride = rect.width * 3;
  const horizontal = new Uint8Array(rows * stride);
  for (let row = 0; row < rows; ++row) {
    const src = (row + firstRow) * image.widthStep;
    const dst = row * stride;
    for (let x = 0; x < xs.length; ++x) {
      const {first, weights} = xs[x];
      let r = 0, g = 0, b = 0;
      for (let k = 0, p = src + first * 3; k < weights.length; ++k, p += 3) {
        const weight = weights[k];
        b += image.imageData[p] * weight;
        g += image.imageData[p + 1] * weight;
        r += image.imageData[p + 2] * weight;
      }
      const p = dst + x * 3;
      horizontal[p] = areaByte(r, xReciprocal);
      horizontal[p + 1] = areaByte(g, xReciprocal);
      horizontal[p + 2] = areaByte(b, xReciprocal);
    }
  }
  for (let y = 0; y < ys.length; ++y) {
    const {first, weights} = ys[y];
    for (let x = 0; x < xs.length; ++x) {
      const dst = (y * rect.width + x) * 4;
      for (let c = 0; c < 3; ++c) {
        let sum = 0;
        for (let k = 0, p = (first - firstRow) * stride + x * 3 + c;
          k < weights.length; ++k, p += stride) sum += horizontal[p] * weights[k];
        rect.data[dst + c] = areaByte(sum, yReciprocal);
      }
      rect.data[dst + 3] = 255;
    }
  }
}

function copyRows(dest, dx, dy, src, sx, sy, width, height) {
  for (let row = 0; row < height; ++row) {
    const from = ((sy + row) * src.width + sx) * 4;
    dest.data.set(src.data.subarray(from, from + width * 4), ((dy + row) * dest.width + dx) * 4);
  }
}

function scrollViewport(left, top, rect, previous, render) {
  const right = left + rect.width, bottom = top + rect.height;
  const y0 = previous ? Math.max(top, previous.top) : top;
  const y1 = previous ? Math.min(bottom, previous.top + previous.rect.height) : top;
  if (y0 >= y1) {
    render(left, top, rect, top);
    return;
  }
  const paint = (x, y, w, h, anchorY) => {
    if (w <= 0 || h <= 0) return;
    const strip = {width: w, height: h, data: new Uint8ClampedArray(w * h * 4)};
    render(x, y, strip, anchorY);
    copyRows(rect, x - left, y - top, strip, 0, 0, w, h);
  };
  // WinForms scrolls already painted pixels and paints only newly exposed
  // strips. Either interpolation path can change pixels on a fresh repaint.
  paint(left, top, rect.width, y0 - top, top);
  paint(left, y1, rect.width, bottom - y1, y1);
  const x0 = Math.max(left, previous.left);
  const x1 = Math.min(right, previous.left + previous.rect.width);
  if (x0 >= x1) {
    paint(left, y0, rect.width, y1 - y0, previous.top);
    return;
  }
  copyRows(rect, x0 - left, y0 - top, previous.rect, x0 - previous.left,
    y0 - previous.top, x1 - x0, y1 - y0);
  paint(left, y0, x0 - left, y1 - y0, previous.top);
  paint(x1, y0, right - x1, y1 - y0, previous.top);
}

function linearRender(image, x, y, rect, {xStep, yStep, xPhase, yPhase}) {
  const xs = axis(x, rect.width, xStep, xPhase);
  const ys = axis(y, rect.height, yStep, yPhase);
  const {imageData: bgr, widthStep} = image;
  const paper = 240;
  for (let y = 0; y < rect.height; ++y) {
    const iy = ys.indices[y], fy = ys.weights[y];
    const upper = iy * widthStep, lower = upper + widthStep;
    const hasAbove = iy >= 0, hasBelow = iy + 1 < image.height;
    for (let x = 0; x < rect.width; ++x) {
      const ix = xs.indices[x], fx = xs.weights[x];
      const a = upper + ix * 3, b = lower + ix * 3;
      const hasLeft = ix >= 0, hasRight = ix + 1 < image.width;
      const p = (y * rect.width + x) * 4;
      if (ix < -1 || iy < -1 || ix >= image.width || iy >= image.height) {
        rect.data.fill(paper, p, p + 3);
        rect.data[p + 3] = 255;
        continue;
      }
      // Out-of-image samples contribute transparent black, not paper
      // color. Composite the rounded premultiplied result over the panel.
      const rowAlpha = linear(hasLeft ? 255 : 0, hasRight ? 255 : 0, fx);
      const alpha = linear(hasAbove ? rowAlpha : 0, hasBelow ? rowAlpha : 0, fy);
      const background = Math.floor(((255 - alpha) * paper + 127) / 255);
      for (let c = 0; c < 3; ++c) {
        const k = 2 - c;
        const high = hasAbove ? linear(hasLeft ? bgr[a + k] : 0, hasRight ? bgr[a + 3 + k] : 0, fx) : 0;
        const low = hasBelow ? linear(hasLeft ? bgr[b + k] : 0, hasRight ? bgr[b + 3 + k] : 0, fx) : 0;
        rect.data[p + c] = linear(high, low, fy) + background;
      }
      rect.data[p + 3] = 255;
    }
  }
}

// Sample only the visible rectangle, not a second potentially 6000×6000 bitmap.
export function zoomViewport(image, width, height, left, top, rect, previous = null) {
  if (image.width === 1200 && width < image.width && height < image.height) {
    scrollViewport(left, top, rect, previous,
      (x, y, target, anchorY) => shrinkRender(image, width, height, x, y, target, anchorY));
    return;
  }
  scrollViewport(left, top, rect, previous, (x, y, target) => {
    const clipTop = y - top, clipBottom = clipTop + target.height;
    const transform = linearZoomTransform(image.width, image.height, width, height, left, top, clipTop, clipBottom);
    linearRender(image, x - left, y - top, target, transform);
  });
}
