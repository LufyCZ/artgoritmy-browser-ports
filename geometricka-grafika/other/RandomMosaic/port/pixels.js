// Java BufferedImage types used by ImageIO and new BufferedImage(width,height,type).
export const BGR = 'BGR', ARGB = 'ARGB', INDEXED = 'INDEXED', BINARY = 'BINARY';
const cube = [];
for (let r = 0; r < 256; r += 51) for (let g = 0; g < 256; g += 51) for (let b = 0; b < 256; b += 51) cube.push((0xff000000 | r << 16 | g << 8 | b) >>> 0);
for (let gray = 18; gray <= 252; gray += 6) cube.push((0xff000000 | gray << 16 | gray << 8 | gray) >>> 0);
export const defaultPalette = cube;
export const int = n => Number.isNaN(n) ? 0 : n >= 2147483647 ? 2147483647 : n <= -2147483648 ? -2147483648 : Math.trunc(n);
const directShort=type=>type==='USHORT_555'||type==='USHORT_565';
const quantize = (value,bits) => {
 const max=(1<<bits)-1;
 return Math.round(Math.round(value*max/255)*255/max);
};
const replicate = (value,bits) => {
 const sample=value>>>(8-bits);
 return (sample<<(8-bits))|(sample>>>(2*bits-8));
};

export class BufferedImage {
 constructor(w, h, type = BGR, palette = null) {
  if (w <= 0 || h <= 0) throw new Error('java.lang.IllegalArgumentException: Width (' + w + ') and height (' + h + ') cannot be <= 0');
  if (type === 'CUSTOM') throw new Error('java.lang.IllegalArgumentException: Unknown image type 0');
  this.w = w; this.h = h; this.type = type;
  this.palette = palette || (type === INDEXED ? defaultPalette : type === BINARY ? [0xff000000, 0xffffffff] : null);
  this.allgrayopaque = this.palette && this.palette.every(c => (c >>> 24) === 255 && (c >>> 16 & 255) === (c >>> 8 & 255) && (c >>> 8 & 255) === (c & 255));
  try {
   this.data = new Uint32Array(w * h);
   // Java2D's gray drawing surfaces sample the raster, not getRGB's sRGB values.
   if (type === 'GRAY') this.graySamples = new Uint8Array(w * h);
   if (type === 'GRAY16') this.graySamples = new Uint16Array(w * h);
  }
  catch { throw new Error('java.lang.OutOfMemoryError: Java heap space'); }
  this.data.fill(this.palette ? this.palette[0] : type === BGR || directShort(type) || this.graySamples ? 0xff000000 : 0);
  this.lookup = new Map();
 }
 getWidth() { return this.w; }
 getHeight() { return this.h; }
 getType() { return this.type; }
 getRGB(x, y) {
  if (x < 0 || y < 0 || x >= this.w || y >= this.h) throw new Error('java.lang.ArrayIndexOutOfBoundsException: Coordinate out of bounds!');
  // A profiled BMP exposes converted colors to pixel reads while its
  // Java2D preview still uses the stored raster samples.
  return (this.rgbSamples || this.data)[y * this.w + x] | 0;
 }
 setRGB(x, y, rgb) {
  if (x < 0 || y < 0 || x >= this.w || y >= this.h) throw new Error('java.lang.ArrayIndexOutOfBoundsException: Coordinate out of bounds!');
  if (this.palette) {
   const key = rgb >>> 0;
   if (!this.lookup.has(key)) {
    const r = rgb >>> 16 & 255, g = rgb >>> 8 & 255, b = rgb & 255, a = rgb >>> 24;
    let best = 0, distance = Infinity;
    const gray = (r * 77 + g * 150 + b * 29 + 128) >>> 8;
    for (let i = 0; i < this.palette.length; i++) {
     const p = this.palette[i];
     const d = this.allgrayopaque ? (gray - (p & 255)) ** 2 : (r - (p >>> 16 & 255)) ** 2 + (g - (p >>> 8 & 255)) ** 2 + (b - (p & 255)) ** 2 + (a - (p >>> 24)) ** 2;
     if (d < distance) { best = i; distance = d; }
    }
    this.lookup.set(key, this.palette[best]);
   }
   rgb = this.lookup.get(key);
  } else if (this.graySamples) {
   const linear = c => {
    const v = Math.fround(c / 255);
    const result = v <= Math.fround(.04045) ? Math.fround(v / Math.fround(12.92)) : Math.fround(Math.fround(Math.fround(v + Math.fround(.055)) / Math.fround(1.055)) ** 2.4);
    return Math.floor(Math.fround(result * 65535) + .5);
   };
   const f = Math.fround;
   const gray = f(f(f(f(.2125) * linear(rgb >>> 16 & 255)) + f(f(.7154) * linear(rgb >>> 8 & 255))) + f(f(.0721) * linear(rgb & 255)));
   const v = f(gray / 65535);
   const max = this.type === 'GRAY' ? 255 : 65535;
   this.setGraySample(y * this.w + x, Math.floor(f(v * max) + .5));
   return;
  } else if (directShort(this.type)) {
   rgb = 0xff000000 | quantize((rgb>>>16)&255,5)<<16
     | quantize((rgb>>>8)&255,this.type==='USHORT_565'?6:5)<<8 | quantize(rgb&255,5);
  } else if (this.type === BGR) rgb = (rgb & 0xffffff) | 0xff000000;
  this.data[y * this.w + x] = rgb;
 }
 setGraySample(index, sample) {
  this.graySamples[index] = sample;
  const c = grayToRGB(sample, this.type === 'GRAY' ? 255 : 65535);
  this.data[index] = 0xff000000 | c << 16 | c << 8 | c;
 }
}
export function grayToRGB(value, max) {
 const f = Math.fround, v = f(value / max);
 const out = v <= f(.0031308) ? f(v * f(12.92)) : f(f(f(1.055) * f(v ** (1 / 2.4))) - f(.055));
 return Math.floor(f(out * 255) + .5);
}
export function toRGBA(bi, out) {
 for (let i = 0; i < bi.data.length; i++) {
  const v = bi.data[i];
  out[i * 4] = v >>> 16 & 255; out[i * 4 + 1] = v >>> 8 & 255; out[i * 4 + 2] = v & 255; out[i * 4 + 3] = v >>> 24;
 }
}
// The opaque Java2D ScaledBlit samples pixel centres using tiled fixed-point
// steps. At 90 -> 99, for example, destination 16 samples source 14, not 15.
function opaqueSamples(bi, width, height, clip) {
 const precision = Math.clz32(bi.w | bi.h) - 1;
 const unit = 2 ** precision;
 const sx = bi.w / width * unit, sy = bi.h / height * unit;
 const minStep = Math.min(Math.floor(sx), Math.floor(sy));
 const usable = minStep ? Math.min(precision, 31 - Math.clz32(minStep)) : 0;
 const tileSize = 2 ** (usable >= 16 ? usable - 8 : usable >> 1);
 const axis = (origin, length, source, scale) => {
  const step = Math.floor(scale);
  return Int32Array.from({ length }, (_, index) => {
   const d = origin + index;
   const base = d - d % tileSize;
   const start = Math.ceil((base + 0.5) * scale - 0.5);
   return Math.min(source - 1, Math.floor((start + (d - base) * step) / unit));
  });
 };
 return [axis(clip.x, clip.width, bi.w, sx), axis(clip.y, clip.height, bi.h, sy)];
}

// The Java2D affine transform truncates the inverse scale to fixed point
// before walking pixels. Some exact source-centre ties select the lower pixel.
function affineSamples(source, target, origin, length) {
 const unit = 2 ** 32, step = Math.floor(source * unit / target);
 const start = Math.floor(step / 2);
 return Int32Array.from({ length }, (_, d) => Math.floor((start + (origin + d) * step) / unit));
}

export function previewUsesAlpha(bi) {
 return bi.type === ARGB || Boolean(bi.palette?.some(c => (c >>> 24) !== 255))
  || bi.type === 'CUSTOM' && bi.data.some(c => (c >>> 24) !== 255);
}

const mul8 = (value, alpha) => Math.floor((value * alpha + 127) / 255);

export function scaledRGBA(bi, width, height, backdrop, clip = {x: 0, y: 0, width, height}) {
 const out = new Uint8ClampedArray(clip.width * clip.height * 4);
 const short = directShort(bi.type);
 const [xs, ys] = bi.type === BGR || bi.graySamples || short ? opaqueSamples(bi, width, height, clip)
  : bi.previewAffine || previewUsesAlpha(bi) ? [affineSamples(bi.w, width, clip.x, clip.width), affineSamples(bi.h, height, clip.y, clip.height)] : [];
 for (let y = 0; y < clip.height; y++) for (let x = 0; x < clip.width; x++) {
  const sx = xs?.[x] ?? Math.floor((clip.x + x + .5) * bi.w / width);
  const sy = ys?.[y] ?? Math.floor((clip.y + y + .5) * bi.h / height);
  let v;
  if (bi.graySamples) {
   const c = bi.graySamples[sy * bi.w + sx] >>> (bi.type === 'GRAY16' ? 8 : 0);
   v = 0xff000000 | c << 16 | c << 8 | c;
  } else {
   v = bi.data[sy * bi.w + sx];
   if(bi.opaquePaletteDrawing) v |= 0xff000000;
   // Java2D's packed blit repeats the top bits rather than normalizing
   // to the nearest 8-bit value as DirectColorModel.getRGB does.
   if(short) v=0xff000000 | replicate((v>>>16)&255,5)<<16
     | replicate((v>>>8)&255,bi.type==='USHORT_565'?6:5)<<8 | replicate(v&255,5);
  }
  const p = (y * clip.width + x) * 4;
  const alpha = v >>> 24;
  out[p] = v >>> 16 & 255; out[p + 1] = v >>> 8 & 255; out[p + 2] = v & 255;
  out[p + 3] = alpha;
  if (backdrop && alpha !== 255) {
   // Java2D rounds each source-over contribution separately. Leaving
   // straight RGBA to Canvas/CSS changes RGB levels over a light background.
   for (let c = 0; c < 3; c++) out[p + c] = mul8(out[p + c], alpha) + mul8(backdrop[c], 255 - alpha);
   out[p + 3] = 255;
  }
 }
 return out;
}
