import { premultiply, reciprocalAlpha, straight } from './Alpha.js';

// WinForms fits against the panel's outer size, then centers and clips
// inside its one-pixel border. The original does not enlarge the source.
export function fitPreview(width, height, panelWidth, panelHeight) {
  let w = width, h = height;
  if (w > panelWidth) {
    w = panelWidth;
    h = Math.trunc((w / width) * height);
  }
  if (h > panelHeight) {
    h = panelHeight;
    w = Math.trunc((h / height) * width);
  }
  return [Math.max(1, w), Math.max(1, h)];
}

const UNIT = 0x10000;
const PRODUCT_UNIT = UNIT * UNIT;
const AVERAGING_CUTOFF = 420;

function spans(source, dest, averaging) {
  if (!averaging) {
    // The small-image route samples at the leading edge, not the center.
    // The phase has 16 bits, but the two weights use only its top eight.
    const step = Math.round(source * UNIT / dest);
    return Array.from({ length: dest }, (_, i) => {
      const position = i * step;
      const first = Math.floor(position / UNIT);
      const fraction = Math.floor(position % UNIT / 256) * 256;
      return { first, weights: fraction ? [UNIT - fraction, fraction] : [UNIT] };
    });
  }
  // The GDI+ averaging scaler truncates both ratios independently to 16.16.
  // Accumulating its truncated step matters when the pane is several hundred
  // pixels wide. Exact rational edges can drift by a fraction of a pixel.
  const step = Math.floor(source * UNIT / dest);
  return Array.from({ length: dest }, (_, i) => {
    const from = i * step, to = from + step;
    const first = Math.floor(from / UNIT), last = Math.ceil(to / UNIT);
    const weights = new Uint32Array(last - first);
    for (let k = first; k < last; k++)
      weights[k - first] = Math.min(to, (k + 1) * UNIT) - Math.max(from, k * UNIT);
    return { first, weights };
  });
}

function areaByte(weightedSum, reciprocal) {
  return Math.floor((weightedSum * reciprocal + PRODUCT_UNIT / 2) / PRODUCT_UNIT);
}

function blackPixel(target, i, r, g, b, alpha) {
  if (alpha) {
    // The resized ARGB bitmap first converts to straight RGB. WinForms then
    // paints that bitmap over the panel's black background.
    const reciprocal = reciprocalAlpha(alpha);
    const red = premultiply(straight(r, reciprocal), alpha);
    const green = premultiply(straight(g, reciprocal), alpha);
    const blue = premultiply(straight(b, reciprocal), alpha);
    // The WinForms preview surface drops the GDI+ device-context key.
    // Image buffers and downloads must retain it as an ordinary color.
    if (red !== 13 || green !== 11 || blue !== 12) {
      target[i] = red;
      target[i + 1] = green;
      target[i + 2] = blue;
    }
  }
  target[i + 3] = 255;
}

// Both shrink paths round separately on each premultiplied axis.
// Only the preview is flattened over black. Source and export buffers stay straight.
export function previewPixels({ width: sw, height: sh, data }, width, height) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  if (sw === width && sh === height) {
    for (let i = 0; i < rgba.length; i += 4) {
      const alpha = data[i + 3];
      blackPixel(rgba, i, premultiply(data[i], alpha), premultiply(data[i + 1], alpha),
        premultiply(data[i + 2], alpha), alpha);
    }
    return rgba;
  }
  const averaging = Math.max(sw, sh) >= AVERAGING_CUTOFF;
  const xs = spans(sw, width, averaging), ys = spans(sh, height, averaging);
  const xReciprocal = averaging ? Math.floor(width * UNIT / sw) : UNIT;
  const yReciprocal = averaging ? Math.floor(height * UNIT / sh) : UNIT;
  const line = new Uint8Array(width * 4), total = new Float64Array(line.length);
  let cached = -1;
  function horizontal(y) {
    if (cached === y) return;
    cached = y;
    for (let x = 0; x < width; x++) {
      const { first, weights } = xs[x];
      let r = 0, g = 0, b = 0, a = 0;
      for (let k = 0, p = (y * sw + first) * 4; k < weights.length; k++, p += 4) {
        const alpha = data[p + 3], weight = weights[k];
        r += premultiply(data[p], alpha) * weight;
        g += premultiply(data[p + 1], alpha) * weight;
        b += premultiply(data[p + 2], alpha) * weight;
        a += alpha * weight;
      }
      const t = x * 4;
      line[t] = areaByte(r, xReciprocal);
      line[t + 1] = areaByte(g, xReciprocal);
      line[t + 2] = areaByte(b, xReciprocal);
      line[t + 3] = areaByte(a, xReciprocal);
    }
  }
  for (let y = 0; y < height; y++) {
    const { first, weights } = ys[y];
    total.fill(0);
    for (let k = 0; k < weights.length; k++) {
      horizontal(first + k);
      const weight = weights[k];
      for (let i = 0; i < line.length; i++) total[i] += line[i] * weight;
    }
    for (let i = 0; i < line.length; i += 4) {
      blackPixel(rgba, y * line.length + i, areaByte(total[i], yReciprocal),
        areaByte(total[i + 1], yReciprocal), areaByte(total[i + 2], yReciprocal),
        areaByte(total[i + 3], yReciprocal));
    }
  }
  return rgba;
}
