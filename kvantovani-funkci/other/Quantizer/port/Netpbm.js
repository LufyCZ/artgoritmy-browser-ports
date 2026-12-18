import {assignBilevel} from './Bilevel.js';

const f = Math.fround;
const [red, green, blue] = [0.212656, 0.715158, 0.072186].map(f);

// The original Q16 HDRI build evaluates GetPixelLuma in single precision
// before converting the resulting quantum to the target sample type.
export function grayLumaQ16(data, i) {
  const r = f((data[i] * 257) * red), g = f((data[i + 1] * 257) * green);
  const b = f((data[i + 2] * 257) * blue);
  return f(f(r + g) + b);
}

export function grayQuantum16(data, i) {
  return Math.min(65535, Math.round(grayLumaQ16(data, i)));
}

function classify(data) {
  let bilevel = true;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    if (r !== data[i + 1] || r !== data[i + 2]) return 'color';
    if (r !== 0 && r !== 255) bilevel = false;
  }
  return bilevel ? 'bilevel' : 'gray';
}

function samples16(data, channels) {
  const pixels = new Uint8Array(data.length / 4 * channels * 2);
  for (let i = 0, out = 0; i < data.length; i += 4) {
    for (let c = 0; c < channels; c++, out += 2) {
      // Q16 expands a byte by 257, so both sample bytes are identical.
      pixels[out] = pixels[out + 1] = data[i + c];
    }
  }
  return pixels;
}

export function ppm(data, width, height) {
  return new Blob([`P6\n${width} ${height}\n65535\n`, samples16(data, 3)], {type: 'image/x-portable-pixmap'});
}

function pgm(data, width, height) {
  const pixels = new Uint8Array(width * height * 2);
  for (let i = 0, out = 0; i < data.length; i += 4, out += 2) {
    const value = grayQuantum16(data, i);
    pixels[out] = value >> 8;
    pixels[out + 1] = value & 255;
  }
  return new Blob([`P5\n${width} ${height}\n65535\n`, pixels], {type: 'image/x-portable-graymap'});
}

function pbm(data, width, height, alreadyBilevel = classify(data) === 'bilevel') {
  const gray = alreadyBilevel ? data : assignBilevel(data, width);
  const channels = alreadyBilevel ? 4 : 1;
  const stride = Math.ceil(width / 8), pixels = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    // PBM uses one bit per pixel, most significant bit first, with 1 for black.
    if (gray[(y * width + x) * channels] === 0) pixels[y * stride + (x >> 3)] |= 0x80 >> (x & 7);
  }
  return new Blob([`P4\n${width} ${height}\n`, pixels], {type: 'image/x-portable-bitmap'});
}

function pnm(data, width, height) {
  switch (classify(data)) {
    case 'bilevel': return pbm(data, width, height, true);
    case 'gray': return pgm(data, width, height);
    default: return ppm(data, width, height);
  }
}

function pam(data, width, height) {
  // Quantizer creates a direct sRGB image with an alpha channel even for
  // grayscale output or input with alpha fixed at 255.
  const header = `P7\nWIDTH ${width}\nHEIGHT ${height}\nDEPTH 4\nMAXVAL 65535\nTUPLTYPE RGB_ALPHA\nENDHDR\n`;
  return new Blob([header, samples16(data, 4)], {type: 'image/x-portable-arbitrarymap'});
}

function pfm(data, width, height) {
  const gray = classify(data) !== 'color', channels = gray ? 1 : 3;
  const pixels = new Uint8Array(width * height * channels * 4), floats = new DataView(pixels.buffer);
  let out = 0;
  // Unlike the other Netpbm formats PFM writes the bottom row first.
  // This delegate writes big-endian IEEE floats and uses a positive scale.
  for (let y = height - 1; y >= 0; y--) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    for (let c = 0; c < channels; c++, out += 4) {
      floats.setFloat32(out, gray ? grayLumaQ16(data, i) / 65535 : data[i + c] / 255);
    }
  }
  return new Blob([`P${gray ? 'f' : 'F'}\n${width} ${height}\n1.0\n`, pixels], {type: 'image/x-portable-floatmap'});
}

export const netpbm = {ppm, pgm, pbm, pnm, pam, pfm};
