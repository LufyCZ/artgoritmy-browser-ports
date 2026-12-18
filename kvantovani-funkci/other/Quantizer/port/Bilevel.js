// Monochrome palette reduction adapted from ImageMagick 7.0.6-7.
// Copyright 1999-2017 ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
const Q = 65535;
const f = Math.fround;

function normalizedGrayAndAlpha(data) {
  const count = data.length / 4;
  const hist = new Uint32Array(Q + 1), gray = new Float32Array(count);
  const alpha = new Float32Array(count);
  for (let i = 0, j = 0; i < count; i++, j += 4) {
    // GRAYColorspace uses the double-precision intensity formula, unlike
    // GetPixelLuma (used directly by PGM).
    const intensity = f(0.212656 * (data[j] * 257) + 0.715158 * (data[j + 1] * 257) +
      0.072186 * (data[j + 2] * 257));
    gray[i] = intensity;
    hist[Math.round(intensity)]++;
  }
  let low = 0, high = Q, total = 0;
  for (; low < Q; low++) if ((total += hist[low]) > count * 0.0015) break;
  total = 0;
  for (; high > 0; high--) if ((total += hist[high]) > count - count * 0.9995) break;
  const scale = low === high ? 0 : Q * (1 / (high - low));
  const stretch = value => low === high ? value : value < low ? 0 : value > high ? Q : scale * (value - low);
  for (let i = 0; i < count; i++) {
    gray[i] = stretch(Math.round(gray[i]));
    alpha[i] = stretch(data[i * 4 + 3] * 257);
  }
  return {gray, alpha};
}

function* rowRuns(gray, alpha, width) {
  for (let start = 0; start < gray.length; start += width) {
    const end = start + width;
    for (let i = start; i < end;) {
      let j = i + 1;
      // The tree is grayscale, but the framebuffer is straight RGBA.
      // ImageMagick coalesces consecutive fully transparent pixels even
      // when their hidden grayscale values differ.
      while (j < end && alpha[j] === alpha[i] && (alpha[i] === 0 || gray[j] === gray[i])) j++;
      yield [i, j];
      i = j;
    }
  }
}

function node(parent, bit) {
  return {parent, bit, children: [], count: 0, sum: 0, error: 0, mean: 0};
}
function postorder(tree, fn) {
  for (const child of tree.children) if (child) postorder(child, fn);
  fn(tree);
}
function palette(root) {
  const colors = [];
  postorder(root, n => { if (n.count) colors.push(n); });
  return colors;
}

export function assignBilevel(data,width,linearizeAssignment=false) {
  return assign(data,width,linearizeAssignment,false).mask;
}

export function assignBilevelPalette(data,width) {
  return assign(data,width,false,true);
}

function assign(data,width,linearizeAssignment,keepIndices) {
  const {gray, alpha} = normalizedGrayAndAlpha(data);
  const root = node(null, -1);
  root.parent = root;
  for (const [i, j] of rowRuns(gray, alpha, width)) {
    const count = j - i, value = gray[i], byte = Math.round(value / 257);
    let branch = root, mid = Q / 2, step = (Q + 1) / 2;
    for (let bit = 7; bit >= 0; bit--) {
      const side = (byte >> bit) & 1;
      step *= 0.5;
      mid += side ? step : -step;
      branch.children[side] ??= node(branch, side);
      branch = branch.children[side];
      const e = (1 / Q) * (value - mid);
      branch.error += count * Math.sqrt(e * e + e * e + e * e);
      root.error += branch.error;
    }
    branch.count += count;
    branch.sum += count * (1 / Q) * value;
  }

  let colors = palette(root);
  if (colors.length > 2) {
    const errors = [];
    postorder(root, n => errors.push(n.error));
    errors.sort((a, b) => a - b);
    function merge(branch) {
      for (const child of branch.children) if (child) merge(child);
      branch.parent.count += branch.count;
      branch.parent.sum += branch.sum;
      branch.parent.children[branch.bit] = undefined;
    }
    let cut = errors[Math.max(0, errors.length - 3)];
    while (colors.length > 2) {
      let next = Infinity;
      postorder(root, n => {
        if (n === root) return;
        if (n.error <= cut) merge(n);
        else next = Math.min(next, n.error);
      });
      colors = palette(root);
      cut = next;
    }
  }

  for (const n of colors) n.mean = f((1 / n.count) * Q * n.sum);
  const out = new Uint8Array(gray.length);
  const indices=keepIndices ? new Uint8Array(gray.length) : null;
  if (colors.length < 2) return {mask:out,indices,blackIndex:0};
  // The writer maps the darker of the two assigned means to black only
  // after quantizing. It doesn't compare the original RGB to middle gray.
  const white = colors[0].mean > colors[1].mean ? colors[0] : colors[1];
  for (const [i, j] of rowRuns(gray, alpha, width)) {
    // Level 3 PostScript's grayscale-source mask uses the same palette tree,
    // but compares against the linearized normalized alpha during assignment.
    const r = gray[i]/Q;
    const value = linearizeAssignment
      ? f(Q*(r <= 0.04045 ? r/12.92 : ((r+0.055)/1.055)**2.4))
      : gray[i];
    const byte = Math.round(value/257);
    let branch = root;
    for (let bit = 7; bit > 0; bit--) {
      const child = branch.children[(byte >> bit) & 1];
      if (!child) break;
      branch = child;
    }
    let best = null, distance = Infinity;
    postorder(branch.parent, n => {
      if (!n.count) return;
      const delta = value - n.mean, squared = delta * delta;
      if (squared <= distance) { best = n; distance = squared; }
    });
    if (best === white) out.fill(255, i, j);
    if (indices) indices.fill(best===colors[0]?0:1,i,j);
  }
  return {mask:out,indices,blackIndex:white===colors[0]?1:0};
}
