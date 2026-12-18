import {constants, deflate} from '../../../../_runtime/pako/deflate.mjs';
import {encodeJpeg} from '../../../../_runtime/libjpeg/encoder.mjs';
import {crc32} from './Crc32.js';

const SIGNATURE = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const MNG = Uint8Array.of(138, 77, 78, 71, 13, 10, 26, 10);
const JNG = Uint8Array.of(139, 74, 78, 71, 13, 10, 26, 10);

function chunk(type, data) {
  const block = new Uint8Array(12 + data.length);
  const fields = new DataView(block.buffer);
  fields.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) block[4 + i] = type.charCodeAt(i);
  block.set(data, 8);
  fields.setUint32(block.length - 4, crc32(block.subarray(4,-4)));
  return block;
}

const WHITE = 0xffffffff;
const words = (size, values) => {
  const bytes = new Uint8Array(size * values.length);
  const fields = new DataView(bytes.buffer);
  for (let i = 0; i < values.length; i++) {
    if (size === 2) fields.setUint16(size * i, values[i]);
    else fields.setUint32(size * i, values[i]);
  }
  return bytes;
};
const GAMMA = chunk('gAMA', words(4, [45455]));
const CHROMATICITIES = chunk('cHRM', words(4, [31270, 32900, 64000, 33000, 30000, 60000, 15000, 6000]));
const END = chunk('IEND', new Uint8Array());

function rgbaKey(rgba, i) {
  return ((rgba[i] << 24) | (rgba[i + 1] << 16) | (rgba[i + 2] << 8) | rgba[i + 3]) >>> 0;
}

const paletteDepth = count => count <= 2 ? 1 : count <= 4 ? 2 : count <= 16 ? 4 : 8;

function colorLayout(rgba, mng=false) {
  const colors = new Set();
  let gray = true;
  for (let i = 0; i < rgba.length; i += 4) {
    if (colors.size <= 256) colors.add(rgbaKey(rgba, i));
    if (rgba[i] !== rgba[i + 1] || rgba[i] !== rgba[i + 2]) gray = false;
    if (!gray && colors.size > 256) return {type: 6, depth: 8};
  }
  // ImageMagick counts the white background as a palette entry, even
  // if none of the framebuffer pixels uses it.
  if (!mng) colors.add(WHITE);
  if (colors.size > 256) return {type: gray ? 4 : 6, depth: 8};

  // Preserve encounter order in each of ImageMagick's three alpha groups.
  const transparent = [], partial = [], opaque = [];
  for (const color of colors) {
    const alpha = color & 255;
    (alpha === 0 ? transparent : alpha === 255 ? opaque : partial).push(color);
  }
  // The MNG frame uses explicit alpha and leaves its white background
  // in the outer BACK chunk, not in the inner PNG palette.
  if (mng && (transparent.length || partial.length)) return {type:gray?4:6,depth:8};
  if (!gray) {
    const palette = [...transparent, ...partial, ...opaque];
    return {type: 3, depth: paletteDepth(palette.length),
      palette, alphaCount: transparent.length + partial.length};
  }

  const mask = transparent[0];
  const cheapTransparency = transparent.length === 1 && !partial.length && !colors.has((mask | 255) >>> 0);
  if (partial.length || (transparent.length && !cheapTransparency)) return {type: 4, depth: 8};

  const intensities = [...colors].map(color => color >>> 24);
  const depth = intensities.every(g => g % 255 === 0) ? 1 : intensities.every(g => g % 85 === 0) ? 2 :
    intensities.every(g => g % 17 === 0) ? 4 : 8;
  return {type: 0, depth, transparentGray: cheapTransparency ? (mask >>> 24) >> (8 - depth) : undefined};
}

function indexed8(rgba) {
  let clear, threshold = false;
  for (let i = 0; i < rgba.length; i += 4) {
    const alpha = rgba[i + 3];
    if (alpha === 255) continue;
    const color = rgbaKey(rgba, i);
    if (alpha !== 0 || (clear !== undefined && color !== clear)) {
      threshold = true;
      break;
    }
    clear = color;
  }

  // PNG8 has at most one transparent swatch. On conversion the native writer
  // replaces RGB below half alpha with the white background, not black.
  const pixels = rgba.slice();
  if (threshold) {
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 128) {
        pixels[i] = pixels[i + 1] = pixels[i + 2] = 255;
        pixels[i + 3] = 0;
      } else pixels[i + 3] = 255;
    }
  }

  function gather() {
    const opaque = new Set();
    let transparent;
    for (let i = 0; i < pixels.length; i += 4) {
      const color = rgbaKey(pixels, i);
      if (color & 255) opaque.add(color);
      else transparent = color;
      if (opaque.size + Number(transparent !== undefined) > 256) return null;
    }
    return {type: 3, depth: 8, alphaCount: Number(transparent !== undefined),
      palette: transparent === undefined ? [...opaque] : [transparent, ...opaque]};
  }

  let layout = gather();
  if (!layout) {
    // Drop low bits in stages. Replicate the surviving high bits into the
    // low bits so every reduction still covers the full byte range.
    const replicate4 = value => (value & 240) | (value >> 4);
    const replicate3 = value => (value & 224) | ((value & 224) >> 3) | (value >> 6 & 3);
    for (const [redGreen, blue] of [[replicate4, replicate4], [replicate3, replicate3], [replicate3, v => (v >> 6) * 85]]) {
      for (let i = 0; i < pixels.length; i += 4) {
        if (!pixels[i + 3]) continue;
        pixels[i] = redGreen(pixels[i]);
        pixels[i + 1] = redGreen(pixels[i + 1]);
        pixels[i + 2] = blue(pixels[i + 2]);
      }
      layout = gather();
      if (layout) break;
    }
  }
  if (!layout) {
    // A full 3:3:2 palette plus transparency leaves one entry too many.
    for (let i = 0; i < pixels.length; i += 4) {
      if (rgbaKey(pixels, i) === 0x490000ff) pixels[i] = 0x24;
    }
    layout = gather();
  }
  return {pixels, layout};
}

function requestedLayout(rgba, format) {
  if (format === 'png24' || format === 'png48') {
    // Truecolor variants drop the alpha channel. If any alpha was present,
    // the original emits a color key even if it aliases an opaque pixel.
    let key;
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i + 3] === 255) continue;
      key ??= [0, 0, 0];
      if (rgba[i + 3] === 0) {
        key = [rgba[i], rgba[i + 1], rgba[i + 2]];
        break;
      }
    }
    const depth = format === 'png48' ? 16 : 8;
    return {type: 2, depth, transparentRGB: key?.map(channel => channel * (depth === 16 ? 257 : 1))};
  }
  if (format === 'png32' || format === 'png64') return {type: 6, depth: format === 'png64' ? 16 : 8};
  return colorLayout(rgba);
}

function paeth(left, above, upperLeft) {
  const a = Math.abs(above - upperLeft), b = Math.abs(left - upperLeft);
  const c = Math.abs(left + above - 2 * upperLeft);
  return a <= b && a <= c ? left : b <= c ? above : upperLeft;
}

function makeScanlines(rgba, width, height, {type, depth, palette, grayChannel=0}, adaptive) {
  const channels = type === 6 ? 4 : type === 2 ? 3 : type === 4 ? 2 : 1;
  const sampleBytes = depth === 16 ? 2 : 1;
  const pixelBytes = channels * sampleBytes;
  const stride = Math.ceil(width * channels * depth / 8);
  const raw = new Uint8Array((stride + 1) * height);
  if (!adaptive) {
    const indices = palette && new Map(palette.map((color, i) => [color, i]));
    const pixelsPerByte = 8 / depth;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const sample = indices ? indices.get(rgbaKey(rgba, i)) : rgba[i+grayChannel] >> (8 - depth);
      raw[y * (stride + 1) + 1 + Math.floor(x / pixelsPerByte)] |= sample << (8 - depth * (1 + x % pixelsPerByte));
    }
    return raw;
  }

  // libpng's adaptive filter chooses the lowest sum of absolute signed
  // residuals, keeping the earlier filter when scores are tied.
  let previous = new Uint8Array(stride), row = new Uint8Array(stride);
  const candidates = Array.from({length: 5}, () => new Uint8Array(stride));
  const scores = new Float64Array(5);
  for (let y = 0; y < height; y++) {
    const first = y * width * 4;
    if (type === 6 && depth === 8) row.set(rgba.subarray(first, first + stride));
    else for (let x = 0; x < width; x++) {
      for (let channel = 0; channel < channels; channel++) {
        const sample = rgba[first + x * 4 + (type === 4 && channel === 1 ? 3 : grayChannel+channel)];
        const offset = x * pixelBytes + channel * sampleBytes;
        row[offset] = sample;
        if (sampleBytes === 2) row[offset + 1] = sample;
      }
    }
    scores.fill(0);
    for (let x = 0; x < stride; x++) {
      const left = x < pixelBytes ? 0 : row[x - pixelBytes];
      const up = previous[x], corner = x < pixelBytes ? 0 : previous[x - pixelBytes];
      const value = row[x];
      candidates[0][x] = value;
      candidates[1][x] = value - left;
      candidates[2][x] = value - up;
      candidates[3][x] = value - ((left + up) >> 1);
      candidates[4][x] = value - paeth(left, up, corner);
      for (let f = 0; f < 5; f++) {
        const residual = candidates[f][x];
        scores[f] += Math.min(residual, 256 - residual);
      }
    }
    let best = 0;
    for (let f = 1; f < 5; f++) if (scores[f] < scores[best]) best = f;
    const dest = y * (stride + 1);
    raw[dest] = best;
    raw.set(candidates[best], dest + 1);
    [previous, row] = [row, previous];
  }
  return raw;
}

function imageHeader(width,height,{type,depth}) {
  const ihdr = new Uint8Array(13);
  ihdr.set(words(4, [width, height]));
  ihdr.set([depth, type], 8);
  return chunk('IHDR',ihdr);
}

function paletteChunk(palette) {
  const rgb = new Uint8Array(palette.length * 3);
  palette.forEach((value,i)=>rgb.set([value>>>24,value>>>16,value>>>8],i*3));
  return chunk('PLTE',rgb);
}

function dataChunks(pixels,width,height,layout) {
  const adaptive = layout.depth >= 8 && layout.type !== 3;
  const raw = makeScanlines(pixels, width, height, layout, adaptive);
  const compressed = deflate(raw, {level: 7, memLevel: 9,
    strategy: adaptive ? constants.Z_FILTERED : constants.Z_DEFAULT_STRATEGY});
  // libpng advertises the smallest legal zlib window that fits the full
  // uncompressed image, without changing the compressed DEFLATE payload.
  const windowBits = Math.max(8, Math.min(15, Math.ceil(Math.log2(raw.length))));
  compressed[0] = ((windowBits - 8) << 4) | 8;
  const flags = compressed[1] & 0xe0;
  compressed[1] = flags + ((31 - ((compressed[0] << 8 | flags) % 31)) % 31);
  const blocks=[];
  for (let i = 0; i < compressed.length; i += 32768) {
    blocks.push(chunk('IDAT', compressed.subarray(i, i + 32768)));
  }
  return blocks;
}

export function encodePng(rgba, width, height, format = 'png') {
  // Write straight RGBA framebuffer samples. Canvas premultiplication would
  // round partial alpha colors and discard the RGB of fully transparent pixels.
  const {pixels, layout} = format === 'png8' ? indexed8(rgba) : {pixels: rgba, layout: requestedLayout(rgba, format)};
  const {type, depth, palette, alphaCount, transparentGray, transparentRGB} = layout;
  const blocks = [SIGNATURE, imageHeader(width,height,layout), GAMMA, CHROMATICITIES];
  if (palette) {
    blocks.push(paletteChunk(palette));
    if (alphaCount) blocks.push(chunk('tRNS', Uint8Array.from(palette.slice(0, alphaCount), color => color & 255)));
    // The encoder adds opaque white if needed, then matches bKGD by RGB.
    const background = palette.findIndex(color => (color >>> 8) === 0xffffff);
    if (background >= 0) blocks.push(chunk('bKGD', Uint8Array.of(background)));
  } else {
    if (transparentGray !== undefined) blocks.push(chunk('tRNS', words(2, [transparentGray])));
    if (transparentRGB) blocks.push(chunk('tRNS', words(2, transparentRGB)));
    const white = (1 << depth) - 1;
    blocks.push(chunk('bKGD', words(2, type === 6 || type === 2 ? [white, white, white] : [white])));
  }
  return new Blob([...blocks, ...dataChunks(pixels,width,height,layout), END], {type: 'image/png'});
}

export function encodeMng(rgba,width,height) {
  const layout=colorLayout(rgba,true);
  return new Blob([MNG,chunk('MHDR',words(4,[width,height,0,0,0,0,9])),
    chunk('BACK',words(2,[65535,65535,65535])),imageHeader(width,height,layout),
    ...(layout.palette?[paletteChunk(layout.palette)]:[]),
    ...dataChunks(rgba,width,height,layout),END,chunk('MEND',new Uint8Array())],
    {type:'video/x-mng'});
}

export async function encodeJng(rgba,width,height) {
  let gray=true,depth=1;
  for(let i=0;i<rgba.length;i+=4){
    gray &&= rgba[i]===rgba[i+1] && rgba[i]===rgba[i+2];
    const alpha=rgba[i+3];
    depth=Math.max(depth,alpha%255===0?1:alpha%85===0?2:alpha%17===0?4:8);
  }
  // The framebuffer has an alpha channel even for entirely opaque scenes.
  const header=new Uint8Array(16);
  header.set(words(4,[width,height]));
  header.set([gray?12:14,8,8,0,depth,0,0,0],8);
  const jpeg=await encodeJpeg(rgba,width,height,75,gray?'gray':'420');
  return new Blob([JNG,chunk('JHDR',header),
    chunk('bKGD',words(2,gray?[255]:[255,255,255])),chunk('sRGB',Uint8Array.of(0)),
    ...dataChunks(rgba,width,height,{type:0,depth,grayChannel:3}),
    chunk('JDAT',jpeg),END],{type:'image/x-jng'});
}
