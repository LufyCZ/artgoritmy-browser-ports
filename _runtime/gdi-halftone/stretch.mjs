// emf-converter 5.0.14 (Apache-2.0). See README.md and LICENSE.
// src/emf-gdi-halftone-branch.ts
function halftoneColorKey(r, g, b) {
  return b === r ? 16777216 | b >> 2 << 8 | g >> 2 : b | g << 8 | r << 16;
}
function halftoneBranch(rgb, w, h) {
  if (w <= 0 || h <= 0) return "replicate";
  const n = w * h;
  if (n <= 2304) return "replicate";
  const keyAt = (i) => halftoneColorKey(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]);
  const seen = /* @__PURE__ */ new Set();
  if (n > 16384) {
    for (let y = 0; y < h; y += 6) {
      for (let x = 0; x < w; x++) seen.add(keyAt(y * w + x));
      if (seen.size >= 20) return "filter";
    }
    return "replicate";
  }
  const rows = Math.floor(2304 / w) + 1;
  if (h < rows) return "replicate";
  const exact = h === rows;
  const limit = exact ? 289 + Math.floor((rows * w - 2304) / 8) : 145 + Math.floor((rows * w - 2304) / 16);
  let colors = 0;
  let duplicateRows = 0;
  let coloredPixels = 0;
  let gaveUp = false;
  for (let y = 0; y < h; y++) {
    let added = 0;
    for (let x = 0; x < w; x++) {
      const key = keyAt(y * w + x);
      if (!seen.has(key)) {
        seen.add(key);
        added++;
      }
    }
    colors += added;
    if (!gaveUp && colors >= limit) return "filter";
    if (added === 0) duplicateRows++;
    else coloredPixels += w;
    if (colors >= 20 && coloredPixels > 2304 && !(exact && gaveUp)) return "filter";
    if (exact ? colors + duplicateRows * w >= limit - 1 : colors + (duplicateRows + 1) * w >= n - 2305 + limit) gaveUp = true;
  }
  return "replicate";
}

// src/emf-gdi-halftone-dither.ts
var THRESHOLDS = [
  [238, 110, 198, 70, 229, 102, 204, 76, 236, 108, 195, 69, 228, 100, 205, 78],
  [46, 174, 7, 134, 39, 166, 12, 140, 45, 171, 5, 132, 36, 164, 15, 142],
  [209, 83, 249, 122, 218, 90, 239, 112, 208, 80, 247, 120, 215, 88, 242, 114],
  [18, 146, 59, 185, 26, 154, 49, 176, 16, 144, 56, 184, 25, 152, 50, 178],
  [226, 98, 202, 74, 233, 107, 192, 64, 224, 96, 200, 73, 232, 104, 194, 66],
  [35, 162, 11, 138, 42, 170, 1, 128, 32, 160, 8, 136, 40, 168, 2, 130],
  [219, 91, 243, 115, 211, 83, 253, 125, 221, 93, 245, 117, 212, 85, 250, 123],
  [28, 154, 52, 178, 19, 147, 61, 188, 29, 157, 53, 181, 22, 149, 59, 187],
  [235, 107, 195, 67, 226, 100, 205, 77, 236, 109, 197, 69, 229, 101, 202, 76],
  [43, 171, 4, 131, 35, 163, 14, 141, 45, 173, 5, 133, 38, 164, 11, 139],
  [207, 79, 246, 119, 215, 87, 240, 113, 209, 81, 249, 121, 216, 90, 239, 111],
  [15, 143, 56, 183, 23, 151, 49, 177, 18, 145, 57, 185, 25, 153, 47, 175],
  [222, 95, 198, 71, 231, 103, 193, 66, 225, 97, 201, 73, 232, 105, 191, 63],
  [32, 159, 8, 135, 39, 167, 1, 129, 33, 161, 9, 137, 42, 169, 1, 127],
  [222, 94, 246, 118, 214, 86, 252, 124, 219, 92, 243, 116, 212, 84, 253, 126],
  [30, 158, 54, 181, 22, 150, 60, 188, 28, 156, 52, 180, 21, 147, 62, 190]
];
var PERIOD_X = 66;
var PERIOD_Y = 65;
function column(j) {
  return j < 63 ? j % 16 : j <= 64 ? 14 : 15;
}
function row(i) {
  return i < 63 ? i % 16 : i === 63 ? 14 : 15;
}
var mod = (a, m) => (a % m + m) % m;
function ditherThreshold(startX, startY, dx, dy) {
  return THRESHOLDS[row(mod(startY + dy, PERIOD_Y))][column(mod(startX + dx, PERIOD_X))];
}
function paletteLevel(n) {
  return Math.round(n * 255 / 31);
}
function ditherQuantize(v, threshold) {
  const n = Math.floor((31 * v + threshold) / 255);
  return paletteLevel(n < 0 ? 0 : n > 31 ? 31 : n);
}

// src/abort-budget.ts
var BUDGET = Symbol("emf-converter.budget");
var active = null;
function checkBudget() {
  if (active) {
    active.check();
  }
}

// src/emf-gdi-stretch.ts
var FIX = 65536;
function halftoneNearest(i, srcLen, dstLen) {
  const num = (2 * i + 1) * srcLen;
  const den = 2 * dstLen;
  let k = Math.floor(num / den);
  if (k * den === num) {
    k--;
  }
  return Math.max(0, Math.min(srcLen - 1, k));
}
function halftoneAxis(start, srcLen, dstLen, reverse) {
  const taps = [];
  if (dstLen <= 0 || srcLen <= 0) {
    return taps;
  }
  const at = (k) => start + k;
  if (dstLen >= srcLen) {
    for (let i = 0; i < dstLen; i++) {
      taps.push([[at(halftoneNearest(i, srcLen, dstLen)), 1]]);
    }
    if (reverse) taps.reverse();
    return taps;
  }
  const step = Math.ceil(srcLen * FIX / dstLen);
  for (let i = 0; i < dstLen; i++) {
    const a = i * step;
    const b = (i + 1) * step;
    const run = [];
    for (let k = Math.floor(a / FIX); k * FIX < b && k < srcLen; k++) {
      const overlap = Math.min(b, (k + 1) * FIX) - Math.max(a, k * FIX);
      if (overlap > 0) {
        run.push([at(k), overlap]);
      }
    }
    taps.push(run);
  }
  if (reverse) taps.reverse();
  return taps;
}
var REDUCE_BITS = 13;
function halftoneReduceTaps(srcLen, dstLen, reverse) {
  if (dstLen >= srcLen) return halftoneAxis(0, srcLen, dstLen, reverse);
  const shares = 2 ** REDUCE_BITS;
  const scale = FIX / shares;
  const taps = [];
  for (let i = 0; i < dstLen; i++) {
    const from = i * srcLen;
    const to = (i + 1) * srcLen;
    const run = [];
    for (let k = Math.floor(from / dstLen); k * dstLen < to; k++) {
      const lo = Math.max(from, k * dstLen) - from;
      const hi = Math.min(to, (k + 1) * dstLen) - from;
      if (hi <= lo) continue;
      run.push([k, (Math.floor(hi * shares / srcLen) - Math.floor(lo * shares / srcLen)) * scale]);
    }
    taps.push(run);
  }
  if (reverse) taps.reverse();
  return taps;
}
function enlargeKernel(u) {
  if (u >= 1) return 0;
  const x = 1 - u;
  if (Math.abs(u - 0.5) < 1e-9) return x;
  return Math.pow(x, u < 0.5 ? Math.SQRT1_2 : Math.SQRT2);
}
function halftoneEnlargeTaps(src, dst) {
  return halftoneEnlargeCumulative(src, dst).map((row2) => {
    let prev = 0;
    return row2.map(([j, cum], i) => {
      const c = i === row2.length - 1 ? 8192 : Math.ceil(cum - 1e-7);
      const share = c - prev;
      prev = c;
      return [j, share / 8192];
    });
  });
}
function halftoneEnlargeCumulative(src, dst) {
  const ratio = dst / src;
  const reach = Math.ceil(ratio) - 1;
  const fir = [];
  let total = 0;
  for (let k = 0; k <= reach; k++) {
    const w = enlargeKernel(k / ratio);
    fir.push(w);
    total += k === 0 ? w : 2 * w;
  }
  const cover = [];
  for (let x = 0; x < dst; x++) {
    const lo = x / ratio;
    const hi = (x + 1) / ratio;
    const run = [];
    for (let j = Math.max(0, Math.floor(lo)); j < Math.min(src, hi); j++) {
      const overlap = Math.min(hi, j + 1) - Math.max(lo, j);
      if (overlap > 0) run.push([j, overlap * ratio]);
    }
    cover.push(run);
  }
  const rows = [];
  for (let x = 0; x < dst; x++) {
    const weights = /* @__PURE__ */ new Map();
    for (let k = -reach; k <= reach; k++) {
      const w = fir[Math.abs(k)] / total;
      if (w === 0) continue;
      for (const [j, v] of cover[Math.max(0, Math.min(dst - 1, x + k))]) {
        weights.set(j, (weights.get(j) ?? 0) + w * v);
      }
    }
    const sorted = [...weights.entries()].sort((a, b) => a[0] - b[0]);
    let cum = 0;
    rows.push(sorted.map(([j, v]) => {
      cum += v * 8192;
      return [j, cum];
    }));
  }
  return rows;
}
function ditherPixels(px, w, h, dither, flipX, flipY, phaseX, phaseY) {
  for (let y = 0; y < h; y++) {
    const yy = phaseY ? phaseY[y] : flipY ? h - 1 - y : y;
    for (let x = 0; x < w; x++) {
      const xx = phaseX ? phaseX[x] : flipX ? w - 1 - x : x;
      const threshold = ditherThreshold(dither.startX, dither.startY, xx, yy);
      const o = (y * w + x) * 3;
      px[o] = ditherQuantize(px[o], threshold);
      px[o + 1] = ditherQuantize(px[o + 1], threshold);
      px[o + 2] = ditherQuantize(px[o + 2], threshold);
    }
  }
}
function halftoneDespeckle(px, w, h) {
  if (w < 2 || h < 2) {
    return;
  }
  const src = px.slice();
  const index = (x, y) => {
    const mx = x < 0 ? -x : x >= w ? 2 * (w - 1) - x : x;
    const my = y < 0 ? -y : y >= h ? 2 * (h - 1) - y : y;
    return (Math.max(0, Math.min(h - 1, my)) * w + Math.max(0, Math.min(w - 1, mx))) * 3;
  };
  const same = (i, j) => src[i] === src[j] && src[i + 1] === src[j + 1] && src[i + 2] === src[j + 2];
  const stride = w + 1;
  const flags = new Uint8Array(stride * (h + 1));
  for (let y = -1; y < h; y++) {
    for (let x = -1; x < w; x++) {
      const a = index(x, y);
      const b = index(x + 1, y);
      const c = index(x, y + 1);
      const d = index(x + 1, y + 1);
      flags[(y + 1) * stride + x + 1] = same(a, d) && same(b, c) && !same(a, b) ? 1 : 0;
    }
  }
  const checker = (x, y) => flags[(y + 1) * stride + x + 1] === 1;
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      if (!checker(x, y)) {
        continue;
      }
      const ia = index(x, y);
      const ib = index(x + 1, y);
      const members = [
        [x, y, 1, 1, true],
        [x + 1, y + 1, -1, -1, true],
        [x + 1, y, -1, 1, false],
        [x, y + 1, 1, -1, false]
      ];
      if (checker(x - 1, y) && checker(x + 1, y) || checker(x, y - 1) && checker(x, y + 1)) {
        for (const [mx, my] of members) {
          const o = (my * w + mx) * 3;
          for (let c = 0; c < 3; c++) {
            px[o + c] = src[ia + c] + src[ib + c] + 1 >> 1;
          }
        }
        continue;
      }
      const brighter = 4 * (src[ia] - src[ib]) + 8 * (src[ia + 1] - src[ib + 1]) + (src[ia + 2] - src[ib + 2]);
      for (const [mx, my, sx, sy, isA] of members) {
        if (isA ? brighter < 0 : brighter >= 0) {
          continue;
        }
        const o = (my * w + mx) * 3;
        const t1 = index(mx + sx, my);
        const t2 = index(mx, my + sy);
        const t3 = index(mx + 2 * sx, my);
        const t4 = index(mx, my + 2 * sy);
        for (let c = 0; c < 3; c++) {
          px[o + c] = 12 * px[o + c] + src[t1 + c] + src[t2 + c] + src[t3 + c] + src[t4 + c] + 8 >> 4;
        }
      }
    }
  }
}
function halftoneSharpen(px, w, h) {
  const src = px.slice();
  const at = (x, y, c) => src[(Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))) * 3 + c];
  for (let y = 0; y < h; y++) {
    checkBudget();
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 3; c++) {
        const v = at(x, y, c);
        const sum = at(x - 1, y, c) + at(x + 1, y, c) + at(x, y - 1, c) + at(x, y + 1, c);
        const out = v + Math.floor((4 * v - sum) / 8);
        px[(y * w + x) * 3 + c] = out < 0 ? 0 : out > 255 ? 255 : out;
      }
    }
  }
}
function halftonePairDespeckle(px, w, h, rows) {
  const n = rows ? w : h;
  const at = (k, side) => (rows ? side * w + k : k * w + side) * 3;
  const same = (i, j) => px[i] === px[j] && px[i + 1] === px[j + 1] && px[i + 2] === px[j + 2];
  const checker = (k) => k >= 0 && k + 1 < n && same(at(k, 0), at(k + 1, 1)) && same(at(k, 1), at(k + 1, 0)) && !same(at(k, 0), at(k, 1));
  const mean = Array.from({ length: n }, (_, k) => checker(k - 1) || checker(k));
  for (let k = 0; k < n; k++) {
    if (!mean[k]) continue;
    const first = at(k, 0);
    const last = at(k, 1);
    for (let c = 0; c < 3; c++) px[first + c] = px[last + c] = px[first + c] + px[last + c] + 1 >> 1;
  }
}
function halftoneKeepLast(px, w, h, rows) {
  const n = rows ? w : h;
  const out = new Int32Array(n * 3);
  for (let k = 0; k < n; k++) {
    const last = (rows ? w + k : k * w + 1) * 3;
    for (let c = 0; c < 3; c++) out[k * 3 + c] = px[last + c];
  }
  return out;
}
function halftoneReduceBoth(rect, sw, sh, dw, dh, flipX, flipY) {
  const cols = halftoneReduceTaps(sw, dw, flipX);
  const rows = halftoneReduceTaps(sh, dh, flipY);
  const wide = new Int32Array(dw * sh * 3);
  for (let y = 0; y < sh; y++) {
    checkBudget();
    for (let x = 0; x < dw; x++) {
      let total = 0;
      for (const [, w] of cols[x]) total += w;
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (const [xx, w] of cols[x]) sum += rect[(y * sw + xx) * 3 + c] * w;
        wide[(y * dw + x) * 3 + c] = Math.floor((2 * sum + total) / (2 * total));
      }
    }
  }
  const avg = new Float64Array(dw * dh * 3);
  for (let y = 0; y < dh; y++) {
    let total = 0;
    for (const [, w] of rows[y]) total += w;
    for (let x = 0; x < dw; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (const [yy, w] of rows[y]) sum += wide[(yy * dw + x) * 3 + c] * w;
        avg[(y * dw + x) * 3 + c] = sum / total;
      }
    }
  }
  const at = (x, y, c) => avg[(Math.max(0, Math.min(dh - 1, y)) * dw + Math.max(0, Math.min(dw - 1, x))) * 3 + c];
  const out = new Int32Array(dw * dh * 3);
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      for (let c = 0; c < 3; c++) {
        const v = at(x, y, c);
        const sum = at(x - 1, y, c) + at(x + 1, y, c) + at(x, y - 1, c) + at(x, y + 1, c);
        out[(y * dw + x) * 3 + c] = Math.max(0, Math.min(255, Math.floor(v + (4 * v - sum) / 8)));
      }
    }
  }
  return out;
}
function halftoneReduceOneAxis(rect, sw, sh, dw, dh, flipX, flipY) {
  const vertical = dh < sh;
  const taps = vertical ? halftoneReduceTaps(sh, dh, flipY) : halftoneReduceTaps(sw, dw, flipX);
  const reduced = new Float64Array(dw * dh * 3);
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      const run = vertical ? taps[y] : taps[x];
      const keep = vertical ? flipX ? dw - 1 - x : x : flipY ? dh - 1 - y : y;
      let total = 0;
      for (const [, w] of run) total += w;
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (const [k, w] of run) sum += rect[((vertical ? k : keep) * sw + (vertical ? keep : k)) * 3 + c] * w;
        reduced[(y * dw + x) * 3 + c] = sum / total;
      }
    }
  }
  const out = new Int32Array(dw * dh * 3);
  const at = (x, y, c) => reduced[(Math.max(0, Math.min(dh - 1, y)) * dw + Math.max(0, Math.min(dw - 1, x))) * 3 + c];
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      for (let c = 0; c < 3; c++) {
        const v = at(x, y, c);
        const sum = vertical ? at(x, y - 1, c) + at(x, y + 1, c) : at(x - 1, y, c) + at(x + 1, y, c);
        out[(y * dw + x) * 3 + c] = Math.max(0, Math.min(255, Math.floor(v + (2 * v - sum) / 4)));
      }
    }
  }
  return out;
}
var FILTER_WEIGHTS = {
  1: [[5, 22, 5, 32]],
  2: [[4, 12, 0, 16], [0, 12, 4, 16]],
  3: [[6, 10, 0, 16], [1, 14, 1, 16], [0, 10, 6, 16]],
  4: [[6, 10, 0, 16], [3, 12, 1, 16], [1, 12, 3, 16], [0, 10, 6, 16]],
  5: [[13, 19, 0, 32], [6, 25, 1, 32], [3, 26, 3, 32], [1, 25, 6, 32], [0, 19, 13, 32]]
};
function filterAxisTaps(src, dst) {
  const factor = dst / src;
  if (factor === 2) {
    const rows = FILTER_WEIGHTS[2].map(([a, b, c]) => [a * 512, b * 512, c * 512]);
    return Array.from({ length: dst }, (_, i) => {
      const k = Math.floor(i / 2);
      const [a, b, c] = rows[i % 2];
      return [[Math.max(0, k - 1), a], [k, b], [Math.min(src - 1, k + 1), c]];
    });
  }
  return halftoneEnlargeTaps(src, dst).map((row2) => row2.map(([j, v]) => [j, Math.round(v * 8192)]));
}
function halftoneFilterOneAxis(rgb, w, h, W, H, below) {
  const horizontal = W > w;
  const n = horizontal ? w : h;
  const sharp = new Int32Array(rgb.length);
  const at = (x, y, c) => y >= h && below ? below[Math.max(0, Math.min(w - 1, x)) * 3 + c] : rgb[(Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))) * 3 + c];
  for (let y = 0; y < h; y++) {
    checkBudget();
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 3; c++) {
        const v = at(x, y, c);
        const sum = horizontal ? at(x - 1, y, c) + at(x + 1, y, c) : at(x, y - 1, c) + at(x, y + 1, c);
        const out2 = v + Math.floor((2 * v - sum) / 4);
        sharp[(y * w + x) * 3 + c] = out2 < 0 ? 0 : out2 > 255 ? 255 : out2;
      }
    }
  }
  const taps = filterAxisTaps(n, horizontal ? W : H);
  const out = new Int32Array(W * H * 3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        if (horizontal) for (const [j, weight] of taps[x]) sum += weight * sharp[(y * w + j) * 3 + c];
        else for (const [j, weight] of taps[y]) sum += weight * sharp[(j * w + x) * 3 + c];
        out[(y * W + x) * 3 + c] = Math.floor((sum + 4096) / 8192);
      }
    }
  }
  return out;
}
function filterRuns(src, dst) {
  const k = Array.from({ length: dst }, (_, i) => halftoneNearest(i, src, dst));
  const length = /* @__PURE__ */ new Map();
  for (const v of k) length.set(v, (length.get(v) ?? 0) + 1);
  const placed = /* @__PURE__ */ new Map();
  return k.map((v) => {
    const p = placed.get(v) ?? 0;
    placed.set(v, p + 1);
    return { k: v, weights: FILTER_WEIGHTS[length.get(v)][p] };
  });
}
function halftoneFilterSupported(w, h, W, H) {
  return w > 0 && h > 0 && W >= w && H >= h && (W > w || H > h);
}
function ditherFilteredSource(rect, SW, SH, W, H, dither, flipY) {
  if (W > 5 * SW || H > 5 * SH) {
    const further = new Int32Array((SH + 1) * SW * 3);
    further.set(rect);
    further.set(rect.subarray((SH - 1) * SW * 3), SH * SW * 3);
    ditherPixels(
      further,
      SW,
      SH + 1,
      dither,
      false,
      false,
      void 0,
      Int32Array.from({ length: SH + 1 }, (_, j) => flipY ? H - 1 - j : j)
    );
    return further;
  }
  const extended = new Int32Array((SH + 4) * SW * 3);
  extended.set(rect.subarray(0, SW * 3), 0);
  extended.set(rect.subarray(0, SW * 3), SW * 3);
  extended.set(rect, 2 * SW * 3);
  extended.set(rect.subarray((SH - 1) * SW * 3), (SH + 2) * SW * 3);
  extended.set(rect.subarray((SH - 1) * SW * 3), (SH + 3) * SW * 3);
  ditherPixels(
    extended,
    SW,
    SH + 4,
    { startX: dither.startX, startY: (dither.startY + (flipY ? 63 : 2)) % 65 },
    false,
    false,
    void 0,
    Int32Array.from({ length: SH + 4 }, (_, e) => flipY ? H - e + 1 : e - 2)
  );
  return extended;
}
function halftoneFilterEnlarge(rgb, w, h, W, H, extended) {
  if (W === w || H === h) return halftoneFilterOneAxis(rgb, w, h, W, H, extended && extended.length === (h + 1) * w * 3 ? extended.subarray(h * w * 3) : void 0);
  const clamp = (v) => v < 0 ? 0 : v > 255 ? 255 : v;
  const general = W > 5 * w || H > 5 * h;
  const out = new Int32Array(W * H * 3);
  if (general) {
    const sharp2 = rgb.slice();
    if (extended) {
      const at2 = (x, y, c) => extended[(Math.max(0, Math.min(h, y)) * w + Math.max(0, Math.min(w - 1, x))) * 3 + c];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          for (let c = 0; c < 3; c++) {
            const v = at2(x, y, c);
            const sum = at2(x - 1, y, c) + at2(x + 1, y, c) + at2(x, y - 1, c) + at2(x, y + 1, c);
            sharp2[(y * w + x) * 3 + c] = clamp(v + Math.floor((4 * v - sum) / 8));
          }
        }
      }
    } else {
      halftoneSharpen(sharp2, w, h);
    }
    const xt = filterAxisTaps(w, W);
    const yt = filterAxisTaps(h, H);
    const middle2 = new Int32Array(W * h * 3);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < W; x++) {
        for (let c = 0; c < 3; c++) {
          let sum = 0;
          for (const [j, weight] of xt[x]) sum += weight * sharp2[(y * w + j) * 3 + c];
          middle2[(y * W + x) * 3 + c] = Math.floor((sum + 4096) / 8192);
        }
      }
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        for (let c = 0; c < 3; c++) {
          let sum = 0;
          for (const [j, weight] of yt[y]) sum += weight * middle2[(j * W + x) * 3 + c];
          out[(y * W + x) * 3 + c] = clamp(Math.floor((sum + 4096) / 8192));
        }
      }
    }
    return out;
  }
  const rows = h + 2;
  const sharp = new Int32Array(w * rows * 3);
  let padded;
  if (extended && extended.length === (h + 4) * w * 3) padded = extended;
  else {
    padded = new Int32Array(w * (h + 4) * 3);
    if (extended && extended.length === rows * w * 3) {
      padded.set(extended.subarray(w * 3, 2 * w * 3), 0);
      padded.set(extended, w * 3);
      padded.set(extended.subarray(h * w * 3, (h + 1) * w * 3), (h + 3) * w * 3);
    } else {
      padded.set(rgb.subarray(0, w * 3), 0);
      padded.set(rgb.subarray(0, w * 3), w * 3);
      padded.set(rgb, 2 * w * 3);
      padded.set(rgb.subarray((h - 1) * w * 3), (h + 2) * w * 3);
      padded.set(rgb.subarray((h - 1) * w * 3), (h + 3) * w * 3);
    }
  }
  const source = padded;
  const at = (x, y, c) => source[((y + 1) * w + Math.max(0, Math.min(w - 1, x))) * 3 + c];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 3; c++) {
        const v = at(x, y, c);
        const sum = at(x - 1, y, c) + at(x + 1, y, c) + at(x, y - 1, c) + at(x, y + 1, c);
        sharp[(y * w + x) * 3 + c] = clamp(v + Math.floor((4 * v - sum) / 8));
      }
    }
  }
  const xr = filterRuns(w, W);
  const yr = filterRuns(h, H);
  const middle = new Int32Array(w * 3);
  for (let y = 0; y < H; y++) {
    const near = yr[y].k + 1;
    const [a, b, c, total] = yr[y].weights;
    const before = (near - 1) * w * 3;
    const here = near * w * 3;
    const after = (near + 1) * w * 3;
    for (let i = 0; i < w * 3; i++) {
      middle[i] = Math.floor((a * sharp[before + i] + b * sharp[here + i] + c * sharp[after + i] + total / 2) / total);
    }
    for (let x = 0; x < W; x++) {
      const k = xr[x].k;
      const [a2, b2, c2, total2] = xr[x].weights;
      const left = Math.max(0, k - 1);
      const right = Math.min(w - 1, k + 1);
      for (let c3 = 0; c3 < 3; c3++) {
        out[(y * W + x) * 3 + c3] = Math.floor((a2 * middle[left * 3 + c3] + b2 * middle[k * 3 + c3] + c2 * middle[right * 3 + c3] + total2 / 2) / total2);
      }
    }
  }
  return out;
}
function halftoneMixedEngine(rect, SW, SH, W, H) {
  const halved = W > SW && H * 2 <= SH || H > SH && W * 2 <= SW;
  const cap = H < SH && 3 * H + 2 <= 2 * SH || W < SW && 3 * W + 2 <= 2 * SW;
  if (halved || cap) return "reduced";
  const small = SW * SH <= 2304;
  if (!small && halftoneBranch(rect, SW, SH) === "filter") return "reduced";
  if (W * H < SW * SH) return small ? "despeckled" : "reduced";
  return "nearest";
}
function stretchHalftone(src, sx, sy, sw, sh, dw, dh, adjust, adjustAfterSampling = false, directDib = false, dither, curves) {
  const W = Math.max(0, Math.round(Math.abs(dw)));
  const H = Math.max(0, Math.round(Math.abs(dh)));
  let SW = Math.round(Math.abs(sw));
  let SH = Math.round(Math.abs(sh));
  const x0 = Math.round(Math.min(sx, sx + sw));
  const y0 = Math.round(Math.min(sy, sy + sh));
  const flipX = dw < 0 !== sw < 0;
  const flipY = dh < 0 !== sh < 0;
  const data = new Uint8ClampedArray(W * H * 4);
  if (W === 0 || H === 0 || SW === 0 || SH === 0) {
    return { width: W, height: H, data };
  }
  let rect = new Int32Array(SW * SH * 3);
  for (let y = 0; y < SH; y++) {
    const yy = y0 + y;
    for (let x = 0; x < SW; x++) {
      const xx = x0 + x;
      if (yy < 0 || yy >= src.height || xx < 0 || xx >= src.width) {
        continue;
      }
      const i = (yy * src.width + xx) * 4;
      const o = (y * SW + x) * 3;
      rect[o] = src.data[i];
      rect[o + 1] = src.data[i + 1];
      rect[o + 2] = src.data[i + 2];
    }
  }
  const pairRows = SH === 2 && H === 1 && W > SW && (!adjust || adjustAfterSampling || !!dither);
  const pairColumns = SW === 2 && W === 1 && H > SH && (!adjust || adjustAfterSampling || !!dither);
  if (pairRows || pairColumns) {
    if (!directDib) halftonePairDespeckle(rect, SW, SH, pairRows);
    if (pairRows && W >= 2 * SW) {
      rect = halftoneKeepLast(rect, SW, SH, true);
      SH = 1;
    } else if (pairColumns && H >= 2 * SH) {
      rect = halftoneKeepLast(rect, SW, SH, false);
      SW = 1;
    }
  }
  const enlarging = W >= SW && H >= SH && (W > SW || H > SH);
  const reducing = W < SW && H < SH;
  const mixed = W > SW && H < SH || W < SW && H > SH;
  const dithered = !!dither && !!adjust && !adjustAfterSampling;
  const mixedPlain = mixed && (!adjust || adjustAfterSampling || dithered);
  const engine = mixedPlain ? halftoneMixedEngine(rect, SW, SH, W, H) : "nearest";
  const nearestMixed = mixedPlain && engine === "nearest" && (W < SW && W * 2 > SW || H < SH && H * 2 > SH);
  const nativeMixed = mixedPlain && engine !== "nearest";
  const despeckles = SW * SH <= 2304 || SW * SH > 16384;
  const oneAxisReduce = W < SW && H === SH || H < SH && W === SW;
  const reduceDespeckle = (reducing || oneAxisReduce) && despeckles && !directDib && !(W < SW && 3 * W + 2 <= 2 * SW) && !(H < SH && 3 * H + 2 <= 2 * SH) && (SW * SH <= 2304 || halftoneBranch(rect, SW, SH) === "replicate");
  if (oneAxisReduce && (!adjust || adjustAfterSampling || dithered)) {
    if (reduceDespeckle) halftoneDespeckle(rect, SW, SH);
    const reduced = halftoneReduceOneAxis(rect, SW, SH, W, H, flipX, flipY);
    if (dithered) {
      ditherPixels(reduced, W, H, dither, false, false);
      adjust(reduced);
      if (curves) curves(reduced);
    } else if (adjust) adjust(reduced);
    for (let i = 0, o = 0; i < W * H; i++, o += 3) {
      data[i * 4] = reduced[o];
      data[i * 4 + 1] = reduced[o + 1];
      data[i * 4 + 2] = reduced[o + 2];
      data[i * 4 + 3] = 255;
    }
    return { width: W, height: H, data };
  }
  if (enlarging && halftoneFilterSupported(SW, SH, W, H) && (!adjust || adjustAfterSampling || dithered) && halftoneBranch(rect, SW, SH) === "filter") {
    let extended;
    let source = rect;
    if (dithered) {
      if (W === SW || H === SH) {
        if (H > SH) {
          extended = new Int32Array((SH + 1) * SW * 3);
          extended.set(rect);
          extended.set(rect.subarray((SH - 1) * SW * 3), SH * SW * 3);
          ditherPixels(extended, SW, SH + 1, dither, false, false, void 0, Int32Array.from({ length: SH + 1 }, (_, j) => flipY ? H - 1 - j : j));
          adjust(extended);
          source = extended.subarray(0, SW * SH * 3);
        } else {
          source = rect.slice();
          ditherPixels(source, SW, SH, dither, false, false, void 0, Int32Array.from({ length: SH }, (_, j) => flipY ? H - 1 - j : j));
          adjust(source);
        }
      } else {
        extended = ditherFilteredSource(rect, SW, SH, W, H, dither, flipY);
        adjust(extended);
      }
    }
    const filtered = halftoneFilterEnlarge(source, SW, SH, W, H, extended);
    if (flipX || flipY) {
      const mirror = filtered.slice();
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const from = ((flipY ? H - 1 - y : y) * W + (flipX ? W - 1 - x : x)) * 3;
          filtered.set(mirror.subarray(from, from + 3), (y * W + x) * 3);
        }
      }
    }
    if (adjust && adjustAfterSampling) adjust(filtered);
    if (curves && dithered) curves(filtered);
    for (let i = 0, o = 0; i < W * H; i++, o += 3) {
      data[i * 4] = filtered[o];
      data[i * 4 + 1] = filtered[o + 1];
      data[i * 4 + 2] = filtered[o + 2];
      data[i * 4 + 3] = 255;
    }
    return { width: W, height: H, data };
  }
  if (((enlarging || nearestMixed || engine === "despeckled") && despeckles || reducing && reduceDespeckle) && !directDib && !pairRows && !pairColumns) {
    halftoneDespeckle(rect, SW, SH);
  }
  const ditherAtSource = dithered && (W >= SW && H >= SH || nativeMixed && W * H >= SW * SH);
  const extendRow = ditherAtSource && nativeMixed && W < SW && H > SH;
  if (extendRow) {
    const bigger = new Int32Array((SH + 1) * SW * 3);
    bigger.set(rect);
    bigger.copyWithin(SH * SW * 3, (SH - 1) * SW * 3, SH * SW * 3);
    rect = bigger;
  }
  if (ditherAtSource) {
    ditherPixels(
      rect,
      SW,
      extendRow ? SH + 1 : SH,
      dither,
      false,
      false,
      void 0,
      flipY ? Int32Array.from({ length: extendRow ? SH + 1 : SH }, (_, j) => H - 1 - j) : void 0
    );
  }
  if (adjust && !adjustAfterSampling && (!dithered || ditherAtSource)) {
    adjust(rect);
  }
  const sampleW = nativeMixed ? Math.min(SW, W) : W;
  const sampleH = nativeMixed ? Math.min(SH, H) : H;
  const axis = nativeMixed ? (n, d, r) => halftoneReduceTaps(n, d, r) : (n, d, r) => halftoneAxis(0, n, d, r);
  const enlargeX = nativeMixed && W > SW;
  const enlargeY = nativeMixed && H > SH;
  const cols = axis(SW, sampleW, flipX && !enlargeX);
  const rows = axis(SH, sampleH, flipY && !enlargeY);
  if (nearestMixed) {
    const nearest = (taps, src2, dst, reverse) => {
      for (let i = 0; i < dst; i++) {
        const index = reverse ? dst - 1 - i : i;
        const k = dst < src2 ? Math.floor(((index + 1) * 2 * src2 - dst) / (2 * dst)) : halftoneNearest(index, src2, dst);
        taps[i] = [[Math.max(0, Math.min(src2 - 1, k)), 1]];
      }
    };
    nearest(cols, SW, W, flipX);
    nearest(rows, SH, H, flipY);
  } else if (mixed && !nativeMixed) {
    const linear = (taps, src2, dst, reverse) => {
      if (dst <= src2) return;
      for (let i = 0; i < dst; i++) {
        const position = Math.max(0, Math.min(src2 - 1, (i + 0.5) * src2 / dst - 0.5));
        const left = Math.floor(position), fraction = position - left;
        const at = (k) => reverse ? src2 - 1 - k : k;
        taps[i] = [[at(left), 1 - fraction], [at(Math.min(src2 - 1, left + 1)), fraction]];
      }
    };
    linear(cols, SW, W, flipX);
    linear(rows, SH, H, flipY);
  }
  let out = nativeMixed ? new Float64Array(sampleW * sampleH * 3) : new Int32Array(W * H * 3);
  if (reducing) {
    out = halftoneReduceBoth(rect, SW, SH, W, H, flipX, flipY);
  }
  for (let y = 0; !reducing && y < sampleH; y++) {
    const ys = rows[y];
    for (let x = 0; x < sampleW; x++) {
      const xs = cols[x];
      let r = 0;
      let g = 0;
      let b = 0;
      let total = 0;
      for (const [yy, wy] of ys) {
        for (const [xx, wx] of xs) {
          const w = wx * wy;
          total += w;
          const i = (yy * SW + xx) * 3;
          r += rect[i] * w;
          g += rect[i + 1] * w;
          b += rect[i + 2] * w;
        }
      }
      const o = (y * sampleW + x) * 3;
      const round = (value) => nativeMixed ? value / total : mixed ? Math.ceil(value / total - 0.5) : Math.floor((2 * value + total) / (2 * total));
      out[o] = round(r);
      out[o + 1] = round(g);
      out[o + 2] = round(b);
    }
  }
  if (nativeMixed) {
    const reduceHorizontal = W < SW;
    let extension;
    if (extendRow) {
      const reduced = new Float64Array(sampleW * 3);
      for (let x = 0; x < sampleW; x++) {
        let total = 0;
        const sums = [0, 0, 0];
        for (const [xx, wx] of cols[x]) {
          total += wx;
          for (let c = 0; c < 3; c++) sums[c] += rect[(SH * SW + xx) * 3 + c] * wx;
        }
        for (let c = 0; c < 3; c++) reduced[x * 3 + c] = sums[c] / total;
      }
      extension = reduced;
    }
    for (const horizontal of [reduceHorizontal, !reduceHorizontal]) {
      const source2 = out;
      out = new Int32Array(source2.length);
      const ext = extension;
      const at = (x, y, c) => y >= sampleH && ext ? ext[Math.max(0, Math.min(sampleW - 1, x)) * 3 + c] : source2[(Math.max(0, Math.min(sampleH - 1, y)) * sampleW + Math.max(0, Math.min(sampleW - 1, x))) * 3 + c];
      if (horizontal && ext) {
        const next = new Int32Array(sampleW * 3);
        for (let x = 0; x < sampleW; x++) {
          for (let c = 0; c < 3; c++) {
            const v = ext[x * 3 + c];
            const sum = at(x - 1, sampleH, c) + at(x + 1, sampleH, c);
            next[x * 3 + c] = Math.max(0, Math.min(255, Math.floor(v + (2 * v - sum) / 4)));
          }
        }
        extension = next;
      }
      for (let y = 0; y < sampleH; y++) {
        for (let x = 0; x < sampleW; x++) {
          for (let c = 0; c < 3; c++) {
            const v = at(x, y, c);
            const sum = horizontal ? at(x - 1, y, c) + at(x + 1, y, c) : at(x, y - 1, c) + at(x, y + 1, c);
            out[(y * sampleW + x) * 3 + c] = Math.max(0, Math.min(255, Math.floor(v + (2 * v - sum) / 4)));
          }
        }
      }
    }
    const source = out;
    out = new Int32Array(W * H * 3);
    const axisTaps = (src2, dst) => {
      if (src2 === dst) return Array.from({ length: dst }, (_, i) => [[i, 1]]);
      if (dst === 2 * src2) {
        return Array.from({ length: dst }, (_, i) => {
          const pos = Math.max(0, Math.min(src2 - 1, (i + 0.5) * src2 / dst - 0.5));
          const i0 = Math.floor(pos);
          return [[i0, 1 - (pos - i0)], [Math.min(src2 - 1, i0 + 1), pos - i0]];
        });
      }
      return halftoneEnlargeTaps(src2, dst);
    };
    const xt = axisTaps(sampleW, W), yt = axisTaps(sampleH, H);
    if (enlargeX && flipX) xt.reverse();
    if (enlargeY && flipY) yt.reverse();
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        for (let c = 0; c < 3; c++) {
          let v = 0;
          for (const [yy, wy] of yt[y]) for (const [xx, wx] of xt[x]) v += source[(yy * sampleW + xx) * 3 + c] * wy * wx;
          out[(y * W + x) * 3 + c] = Math.max(0, Math.min(255, Math.floor(v + 0.5 + 1e-7)));
        }
      }
    }
  }
  if (mixed && !nativeMixed && !nearestMixed) {
    const source = out.slice();
    const at = (x, y, c) => source[(Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))) * 3 + c];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        for (let c = 0; c < 3; c++) {
          const v = at(x, y, c);
          const sum = W < SW ? at(x - 1, y, c) + at(x + 1, y, c) : at(x, y - 1, c) + at(x, y + 1, c);
          out[(y * W + x) * 3 + c] = Math.max(0, Math.min(255, v + Math.floor((2 * v - sum) / 4)));
        }
      }
    }
  }
  if (dithered && !ditherAtSource) {
    const phase = (n, src2, dst, selectSource) => Int32Array.from({ length: n }, (_, i) => dst > src2 ? Math.max(0, Math.ceil((2 * i + 1) * src2 / (2 * dst)) - 1) : selectSource ? Math.max(0, Math.min(src2 - 1, Math.floor(((i + 1) * 2 * src2 - dst) / (2 * dst)))) : i);
    const sourcePhase = nearestMixed && W * H > SW * SH;
    let phaseX = sourcePhase ? phase(W, SW, W, true) : void 0;
    let phaseY = sourcePhase ? phase(H, SH, H, false) : void 0;
    if (phaseX && flipX) phaseX = phaseX.slice().reverse();
    if (phaseY && flipY && H > SH) phaseY = phaseY.slice().reverse().map((v) => H - 1 - v);
    ditherPixels(out, W, H, dither, false, false, phaseX, phaseY);
    adjust(out);
  }
  if (adjust && adjustAfterSampling) adjust(out);
  if (curves && dithered) curves(out);
  for (let i = 0, o = 0; i < W * H; i++, o += 3) {
    data[i * 4] = out[o];
    data[i * 4 + 1] = out[o + 1];
    data[i * 4 + 2] = out[o + 2];
    data[i * 4 + 3] = 255;
  }
  return { width: W, height: H, data };
}
export {
  stretchHalftone
};
