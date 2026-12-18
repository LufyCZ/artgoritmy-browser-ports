// RGB(A) color-tree classification and reduction adapted from ImageMagick 7.0.6-7.
// Copyright 1999-2017 ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
const LIMIT = 256;
const MAX_DEPTH = 8;
const id = (r, g, b, bit) => ((r >> bit) & 1) | (((g >> bit) & 1) << 1) | (((b >> bit) & 1) << 2);
const byte = n => Math.max(0, Math.min(255, Math.round(n)));

export function gifQuantize(data, width, height, transparent = false) {
  function node(parent, index) {
    return {parent, index, children: [], error: 0, count: 0, rgb: [0, 0, 0], alpha: 0, color: -1};
  }
  const root = node(null, 0);
  root.parent = root;
  let depth = MAX_DEPTH, colors = 0, nodes = 1;
  function postorder(n, visit) {
    for (const child of n.children) if (child) postorder(child, visit);
    visit(n);
  }
  function remove(n) {
    const parent = n.parent;
    parent.count += n.count;
    parent.alpha += n.alpha;
    for (let c = 0; c < 3; c++) parent.rgb[c] += n.rgb[c];
    parent.children[n.index] = undefined;
    nodes--;
  }
  function truncate(n, level, target) {
    for (const child of n.children) if (child) truncate(child, level + 1, target);
    if (level > target) remove(n);
  }
  function countColors() {
    colors = 0;
    postorder(root, n => { if (n.count) colors++; });
  }
  for (let y = 0; y < height; y++) {
    if (nodes > 266817 && depth > 1) {
      truncate(root, 0, --depth);
      countColors();
    }
    const end = (y + 1) * width * 4;
    for (let i = y * width * 4; i < end;) {
      // ImageMagick associates alpha before classification, making all
      // fully transparent pixels equivalent regardless of their hidden RGB.
      const opaque = !transparent || data[i + 3] >= 128;
      const r = opaque ? data[i] : 0, g = opaque ? data[i + 1] : 0, b = opaque ? data[i + 2] : 0;
      let stop = i + 4;
      while (stop < end) {
        if (transparent && (data[stop + 3] >= 128) !== opaque) break;
        if (opaque && (data[stop] !== r || data[stop + 1] !== g || data[stop + 2] !== b)) break;
        stop += 4;
      }
      const count = (stop - i) / 4;
      let n = root, mr = 32767.5, mg = mr, mb = mr, ma = mr, half = 32768;
      for (let bit = 7; bit >= 8 - depth; bit--) {
        half /= 2;
        const octant = id(r, g, b, bit) | (transparent && opaque ? 8 : 0);
        mr += octant & 1 ? half : -half;
        mg += octant & 2 ? half : -half;
        mb += octant & 4 ? half : -half;
        ma += opaque ? half : -half;
        if (!n.children[octant]) {
          n.children[octant] = node(n, octant);
          nodes++;
          if (bit === 8 - depth) colors++;
        }
        n = n.children[octant];
        const er = (r * 257 - mr) / 65535, eg = (g * 257 - mg) / 65535, eb = (b * 257 - mb) / 65535;
        n.error += count * Math.sqrt(er * er + eg * eg + eb * eb + (((opaque ? 65535 : 0) - ma) / 65535) ** 2);
        root.error += n.error;
      }
      n.count += count;
      if (opaque) n.alpha += count;
      n.rgb[0] += count * (1 / 65535) * (r * 257);
      n.rgb[1] += count * (1 / 65535) * (g * 257);
      n.rgb[2] += count * (1 / 65535) * (b * 257);
      i = stop;
    }
    if (depth > 5 && colors > LIMIT) {
      depth = 5;
      truncate(root, 0, depth);
      countColors();
    }
  }
  if (colors > LIMIT) {
    const errors = [];
    postorder(root, n => errors.push(n.error));
    errors.sort((a, b) => a - b);
    const reductionWindow = Math.floor(1.1 * (LIMIT + 1));
    let cutoff = errors[Math.max(0, errors.length - reductionWindow)] ?? 0;
    function merge(n) {
      for (const child of n.children) if (child) merge(child);
      remove(n);
    }
    while (colors > LIMIT) {
      let next = Infinity;
      function reduce(n) {
        for (const child of n.children) if (child) reduce(child);
        if (n !== root && n.error <= cutoff) {
          merge(n);
        } else if (n !== root) {
          next = Math.min(next, n.error);
        }
      }
      reduce(root);
      countColors();
      cutoff = next;
    }
  }

  const means = [];
  postorder(root, n => {
    if (!n.count) return;
    n.color = means.length;
    const reciprocal = 1 / n.count;
    const alpha = Math.fround(65535 * reciprocal * n.alpha);
    const unassociate = alpha === 0 || !transparent ? 1 : 65535 / alpha;
    const rgb = n.rgb.map(channel => Math.fround(reciprocal * unassociate * 65535 * channel));
    means.push({rgb, alpha});
  });
  const pixels = new Uint8Array(data.length / 4);
  // The shipped GIF coder assigns these palette colors directly, without
  // error diffusion. Search the deepest occupied cube's sibling subtree.
  const lookup = new Map();
  for (let i = 0; i < pixels.length; i++) {
    const opaque = !transparent || data[4 * i + 3] >= 128;
    const r = opaque ? data[4 * i] : 0, g = opaque ? data[4 * i + 1] : 0, b = opaque ? data[4 * i + 2] : 0;
    const key = opaque ? (r << 16) | (g << 8) | b : -1;
    let best = lookup.get(key);
    if (best === undefined) {
      let n = root;
      for (let bit = 7; bit > 0; bit--) {
        const child = n.children[id(r, g, b, bit) | (transparent && opaque ? 8 : 0)];
        if (!child) break;
        n = child;
      }
      best = 0;
      let distance = Infinity;
      postorder(n.parent, candidate => {
        if (candidate.color < 0) return;
        const {rgb, alpha} = means[candidate.color];
        const associate = transparent ? alpha / 65535 : 1;
        const dr = associate * rgb[0] - r * 257;
        const dg = associate * rgb[1] - g * 257;
        const db = associate * rgb[2] - b * 257;
        const da = transparent ? alpha - (opaque ? 65535 : 0) : 0;
        const squared = dr * dr + dg * dg + db * db + da * da;
        if (squared <= distance) { best = candidate.color; distance = squared; }
      });
      // Bound the cache size when exporting large, very colorful frames.
      if (lookup.size < 262144) lookup.set(key, best);
    }
    pixels[i] = best;
  }
  const palette = means.map(({rgb}) => rgb.map(channel => byte(channel / 257)));
  let transparentIndex;
  if (transparent) {
    let alpha = 65535;
    for (const [index, color] of means.entries()) {
      if (color.alpha < alpha) {
        transparentIndex = index;
        alpha = color.alpha;
      }
    }
    if (transparentIndex !== undefined) palette[transparentIndex] = [0, 0, 0];
  }
  return {palette, pixels, transparent: transparentIndex !== undefined, transparentIndex, means};
}
