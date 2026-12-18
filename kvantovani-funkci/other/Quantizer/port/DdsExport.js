// Range-fit DDS encoder for Quantizer's single-frame ImageMagick exports.
// The original DDS coder is attributed in ImageMagick-LICENSE.txt.
const f = Math.fround;
const dot = (a, b) => f(f(f(a[0] * b[0]) + f(a[1] * b[1])) + f(a[2] * b[2]));
const grid = [31, 63, 31];
const oneThird = f(1 / 3), twoThirds = f(2 / 3);

function makeSingleColorLookup(bits) {
  const limit = 1 << bits;
  const expanded = n => (n << (8 - bits)) | (n >> (2 * bits - 8));
  const direct = new Array(256), blended = new Array(256);
  for (let a = 0; a < limit; a++) {
    direct[expanded(a)] = [a, 0];
    for (let b = 0; b < limit; b++) {
      const sample = Math.floor((2 * expanded(a) + expanded(b)) / 3);
      blended[sample] ??= [a, b];
    }
  }
  function closest(samples, value, highFirst) {
    for (let error = 0; error < 256; error++) {
      for (const sign of highFirst ? [1, -1] : [-1, 1]) {
        const endpoints = samples[value + sign * error];
        if (endpoints) return [...endpoints, error];
      }
    }
  }
  return Array.from({length: 256}, (_, value) =>
    [closest(direct, value, false), closest(blended, value, true)]);
}

const lookup5 = makeSingleColorLookup(5), lookup6 = makeSingleColorLookup(6);
const lookups = [lookup5, lookup6, lookup5];
const unit = Float32Array.from({length: 256}, (_, value) => value / 255);
const reciprocalGrid = grid.map(value => f(1 / value));

function principalAxis(points) {
  const center = [0, 0, 0];
  let total = 0;
  for (const p of points) {
    p[3] = f(Math.sqrt(p[3]));
    total = f(total + p[3]);
    for (let c = 0; c < 3; c++) center[c] = f(center[c] + f(p[c] * p[3]));
  }
  for (let c = 0; c < 3; c++) center[c] = f(center[c] / total);

  const covariance = [[0,0,0], [0,0,0], [0,0,0]];
  for (const p of points) {
    const delta = center.map((v, c) => f(p[c] - v));
    const weighted = delta.map(v => f(v * p[3]));
    for (let a = 0; a < 3; a++) {
      for (let b = a; b < 3; b++) {
        covariance[a][b] = f(covariance[a][b] + f(delta[a] * weighted[b]));
        covariance[b][a] = covariance[a][b];
      }
    }
  }
  let axis = [1, 1, 1];
  for (let i = 0; i < 8; i++) {
    const next = covariance.map(row => dot(row, axis));
    const max = Math.max(...next);
    const reciprocal = f(Math.abs(max) >= 1e-12 ? 1 / max : (max < 0 ? -1e12 : 1e12));
    axis = next.map(v => f(v * reciprocal));
  }
  return axis;
}

function fitColors(points) {
  let start, end, indices;
  if (points.length === 1) {
    const channels = lookups.map((lookup, c) => lookup[Math.floor(f(f(points[0][c] * 255) + 0.5))]);
    const error = mode => channels.reduce((sum, candidates) => sum + candidates[mode][2] ** 2, 0);
    // The delegate tries the interpolated color last and keeps it on ties.
    const mode = error(1) <= error(0) ? 1 : 0;
    start = channels.map(candidates => candidates[mode][0]);
    end = channels.map(candidates => candidates[mode][1]);
    indices = [2 * mode];
  } else {
    const axis = principalAxis(points);
    let low = points[0], high = low, min = dot(low, axis), max = min;
    for (let i = 1; i < points.length; i++) {
      const distance = dot(points[i], axis);
      if (distance < min) { min = distance; low = points[i]; }
      else if (distance > max) { max = distance; high = points[i]; }
    }
    const round = point => grid.map((size,c) => Math.floor(f(f(point[c] * size) + 0.5)));
    start = round(low);
    end = round(high);
    const a = start.map((v,c) => f(v * reciprocalGrid[c]));
    const b = end.map((v,c) => f(v * reciprocalGrid[c]));
    const mix = (x, y) => x.map((v,c) => f(f(v * twoThirds) + f(y[c] * oneThird)));
    const codes = [a, b, mix(a,b), mix(b,a)];
    indices = points.map(point => {
      let chosen = 0, best = Infinity;
      for (let i = 0; i < 4; i++) {
        const delta = codes[i].map((v,c) => f(point[c] - v));
        const error = dot(delta, delta);
        if (error < best) { best = error; chosen = i; }
      }
      return chosen;
    });
  }
  const pack = rgb => (rgb[0] << 11) | (rgb[1] << 5) | rgb[2];
  return {a:pack(start), b:pack(end), indices};
}

function alphaFit(alphas, steps) {
  let min = 255, max = 0;
  for (const alpha of alphas) {
    if (alpha < 0) continue;
    if (steps === 7 || alpha !== 0) min = Math.min(min, alpha);
    if (steps === 7 || alpha !== 255) max = Math.max(max, alpha);
  }
  min = Math.min(min,max);
  if (max - min < steps) max = Math.min(min + steps,255);
  if (max - min < steps) min = max - steps;
  const codes = [min,max];
  for (let i = 1; i < steps; i++) codes.push(Math.floor(((steps - i) * min + i * max) / steps));
  if (steps === 5) codes.push(0,255);
  let error = 0;
  const indices = alphas.map(alpha => {
    if (alpha < 0) return 0;
    let chosen = 0, best = Infinity;
    for (let i = 0; i < 8; i++) {
      const distance = (alpha - codes[i]) ** 2;
      if (distance < best) { best = distance; chosen = i; }
    }
    error += best;
    return chosen;
  });
  return {min, max, error, indices};
}

function writeAlpha(bytes, at, alphas) {
  const short = alphaFit(alphas,5), long = alphaFit(alphas,7);
  const useLong = long.error < short.error;
  const indices = useLong ? long.indices.map(index => index < 2 ? index ^ 1 : 9 - index) : short.indices;
  bytes[at] = useLong ? long.max : short.min;
  bytes[at + 1] = useLong ? long.min : short.max;
  for (let half = 0; half < 2; half++) {
    let packed = 0;
    for (let i = 0; i < 8; i++) packed |= indices[half * 8 + i] << (3 * i);
    for (let i = 0; i < 3; i++) bytes[at + 2 + half * 3 + i] = packed >>> (8 * i);
  }
}

export function encodeDds(data, width, height, dxt1 = false) {
  const blockBytes = dxt1 ? 8 : 16;
  const imageBytes = Math.ceil(width / 4) * Math.ceil(height / 4) * blockBytes;
  const output = new Uint8Array(128 + imageBytes);
  const fields = new DataView(output.buffer);
  const text = new TextEncoder();
  output.set(text.encode('DDS '));
  fields.setUint32(4,124,true);
  fields.setUint32(8,0x81007,true); // Flags, including linear size.
  fields.setUint32(12,height,true);
  fields.setUint32(16,width,true);
  fields.setUint32(20,imageBytes,true);
  fields.setUint32(28,1,true);
  output.set(text.encode('IMAGEMAGICK'),32);
  fields.setUint32(76,32,true);
  fields.setUint32(80,4,true);
  output.set(text.encode(dxt1 ? 'DXT1' : 'DXT5'),84);
  fields.setUint32(108,0x1000,true);

  let at = 128;
  for (let y = 0; y < height; y += 4) {
    for (let x = 0; x < width; x += 4) {
      const points = [], indices = new Int8Array(16).fill(-1);
      const alphas = dxt1 ? null : new Int16Array(16).fill(-1);
      const colors = new Map();
      for (let j = 0; j < 4 && y + j < height; j++) {
        for (let i = 0; i < 4 && x + i < width; i++) {
          const pixel = 4 * ((y + j) * width + x + i), position = j * 4 + i;
          const r = data[pixel], g = data[pixel + 1], b = data[pixel + 2];
          const rgb = r << 16 | g << 8 | b;
          let index = colors.get(rgb);
          if (index === undefined) {
            index = points.length;
            colors.set(rgb,index);
            points.push([unit[r],unit[g],unit[b],0]);
          }
          points[index][3]++;
          indices[position] = index;
          if (alphas) alphas[position] = data[pixel + 3];
        }
      }
      if (alphas) writeAlpha(output,at,alphas);
      const colorAt = at + (dxt1 ? 0 : 8);
      const fit = fitColors(points);
      fields.setUint16(colorAt,Math.max(fit.a,fit.b),true);
      fields.setUint16(colorAt + 2,Math.min(fit.a,fit.b),true);
      let packed = 0;
      if (fit.a !== fit.b) {
        for (let i = 0; i < 16; i++) {
          const code = indices[i] < 0 ? 3 : fit.indices[indices[i]];
          packed |= (fit.a < fit.b ? code ^ 1 : code) << (2 * i);
        }
      }
      fields.setUint32(colorAt + 4,packed,true);
      at += blockBytes;
    }
  }
  return new Blob([output], {type:'image/vnd-ms.dds'});
}
