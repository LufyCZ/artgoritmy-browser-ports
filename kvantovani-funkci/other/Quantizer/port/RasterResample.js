// ImageMagick 7.0.6-7 separable resampling with alpha-weighted RGB.
// Its Q16 HDRI cache rounds each pass to float32 without clipping.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
const epsilon = 1e-15, quantumScale = 1 / 65535;
const b = 1/3, c = 1/3;
const p0 = 1 - b/3, p2 = -3 + 2*b + c, p3 = 2 - 1.5*b - c;
const q0 = (4/3)*b + 4*c, q1 = -8*c - 2*b, q2 = b + 5*c, q3 = (-1/6)*b - c;
const reciprocal = x => Math.abs(x) >= epsilon ? 1/x : (x < 0 ? -1 : 1)/epsilon;

function mitchell(x) {
  x = Math.abs(x);
  if (x < 1) return p0 + x*(x*(p2 + x*p3));
  if (x < 2) return q0 + x*(q1 + x*(q2 + x*q3));
  return 0;
}

const triangle = x => Math.max(0,1-Math.abs(x));

function contributions(src, dst, kernel, radius) {
  const factor = dst/src;
  const scale = Math.max(1/factor + epsilon, 1);
  const support = radius*scale;
  return Array.from({length:dst}, (_,index) => {
    const center = (index+0.5)/factor + epsilon;
    const start = Math.trunc(Math.max(center-support+0.5, 0));
    const stop = Math.trunc(Math.min(center+support+0.5, src));
    const weights = new Float64Array(stop-start);
    let density = 0;
    for (let j = 0; j < weights.length; j++) {
      weights[j] = kernel((1/scale)*(start+j-center+0.5));
      density += weights[j];
    }
    if (density !== 0 && density !== 1) {
      const inv = reciprocal(density);
      for (let j = 0; j < weights.length; j++) weights[j] *= inv;
    }
    return {start, weights};
  });
}

function pass(pixels, sw, sh, width, height, horizontal, scale, kernel, radius) {
  const output = new Float32Array(width * height * 4);
  const taps = contributions(horizontal ? sw : sh, horizontal ? width : height, kernel, radius);
  const step = horizontal ? 4 : sw*4;
  for (let y = 0, to = 0; y < height; y++) for (let x = 0; x < width; x++, to += 4) {
    const {start, weights} = taps[horizontal ? x : y];
    let from = (horizontal ? y*sw + start : start*sw + x)*4;
    let r = 0, g = 0, b = 0, a = 0, gamma = 0;
    for (const weight of weights) {
      const alpha = pixels[from+3]*scale;
      const w = weight*quantumScale*alpha;
      r += w*(pixels[from]*scale);
      g += w*(pixels[from+1]*scale);
      b += w*(pixels[from+2]*scale);
      a += weight*alpha;
      gamma += w;
      from += step;
    }
    const inv = reciprocal(gamma);
    output[to] = inv*r;
    output[to+1] = inv*g;
    output[to+2] = inv*b;
    output[to+3] = a;
  }
  return output;
}

function resizeQ16(pixels, sw, sh, width, height, kernel, radius, sourceScale) {
  const firstHorizontal = width/sw > height/sh;
  const midW = firstHorizontal ? width : sw, midH = firstHorizontal ? sh : height;
  const mid = pass(pixels, sw, sh, midW, midH, firstHorizontal, sourceScale, kernel, radius);
  return pass(mid, midW, midH, width, height, !firstHorizontal, 1, kernel, radius);
}

export function resizeMitchellQ16(pixels, sw, sh, width, height, sourceScale=257) {
  if (sw===width && sh===height) return Float32Array.from(pixels, value=>value*sourceScale);
  return resizeQ16(pixels,sw,sh,width,height,mitchell,2,sourceScale);
}

export function resizeTriangleQ16(pixels, sw, sh, width, height, sourceScale=257) {
  // Unlike the implicit Mitchell path, the explicit triangle filter is
  // applied even at equal dimensions. It still uses alpha-weighted RGB.
  return resizeQ16(pixels,sw,sh,width,height,triangle,1,sourceScale);
}
