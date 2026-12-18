export { encodeCharset, decodeChar, ansiCodePage } from './AnsiCharset.mjs';

export class WxSilentImageError extends Error {}
export class WxImageWarning extends Error {}

// common.h: the global tData starts zero-initialized before MainFrame's constructor.
export function tData(ansiCodePage = 'windows-1250') {
  return {
    ansiCodePage,
    font: { implicit: true, pointSize: 0, faceName: 'MS Shell Dlg 2', style: 'normal', underline: false, strike: false, encoding: ansiCodePage },
    font_color: [0, 0, 0], color_force: false, is_loaded_image: true,
    is_gen_image: false, random_enl: 0, num_chars: 1, charset: '',
  };
}

// MSVCRT recurrence. MainApp supplies the measured Windows focus seed;
// seed 1 is the conventional default and is also what the Wine trace saw.
export class MSVCRTRandom {
  constructor(seed = 1) { this.state = seed >>> 0; }
  rand() {
    this.state = (Math.imul(this.state, 214013) + 2531011) >>> 0;
    return (this.state >>> 16) & 32767;
  }
}

export function bitmap(width, height, pixels = new Uint8Array(width * height * 3), alpha) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || pixels.length !== width * height * 3 || (alpha && alpha.length !== width * height)) {
    throw new Error('Invalid bitmap');
  }
  return { width, height, pixels, ...(alpha ? { alpha } : {}) };
}
export function cloneBitmap(bmp) {
  const copy = bitmap(bmp.width, bmp.height, bmp.pixels.slice(), bmp.alpha?.slice());
  if (bmp.mask) copy.mask = bmp.mask.slice();
  if (bmp.maskPixels) copy.maskPixels = bmp.maskPixels.slice();
  return copy;
}

export function imageToBitmap(image) {
  const bmp = cloneBitmap(image);
  if (image.mask) bmp.maskPixels = Uint8Array.from({ length: image.width * image.height }, (_, p) => Number(image.mask.every((v, c) => image.pixels[p * 3 + c] === v)));
  if (bmp.alpha) for (let p = 0; p < bmp.alpha.length; p++) {
    for (let c = 0; c < 3; c++) bmp.pixels[p * 3 + c] = Math.trunc((bmp.pixels[p * 3 + c] * bmp.alpha[p] + 127) / 255);
  }
  return bmp;
}

export function bitmapToImage(bmp) {
  const image = cloneBitmap(bmp);
  if (image.alpha) for (let p = 0; p < image.alpha.length; p++) {
    if (image.alpha[p]) for (let c = 0; c < 3; c++) image.pixels[p * 3 + c] = Math.trunc(image.pixels[p * 3 + c] * 255 / image.alpha[p]) & 255;
  }
  if (image.maskPixels) {
    // wxBitmap::ConvertToImage reserves #010203, moving an opaque collision to #010202.
    for (let p = 0; p < image.maskPixels.length; p++) {
      if (image.maskPixels[p]) image.pixels.set([1, 2, 3], p * 3);
      else if (image.pixels[p * 3] === 1 && image.pixels[p * 3 + 1] === 2 && image.pixels[p * 3 + 2] === 3) image.pixels[p * 3 + 2] = 2;
    }
    image.mask = [1, 2, 3];
    delete image.maskPixels;
  }
  return image;
}

// wxDC::Blit tries AlphaBlt for an alpha bitmap even when useMask=false.
export function Blit(dst, src) {
  if (!src.alpha) { dst.pixels.set(src.pixels); return; }
  for (let p = 0; p < src.alpha.length; p++) {
    const a = src.alpha[p];
    // The native-generate alpha sweep under Wine matches nearest /255 source-over.
    for (let c = 0; c < 3; c++) dst.pixels[p * 3 + c] = Math.min(255, src.pixels[p * 3 + c] + Math.trunc((dst.pixels[p * 3 + c] * (255 - a) + 127) / 255));
    if (dst.alpha) dst.alpha[p] = Math.min(255, a + Math.trunc((dst.alpha[p] * (255 - a) + 127) / 255));
  }
}
export function rgb(hex) { return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); }
export function hex(color) { return '#' + color.map(v => v.toString(16).padStart(2, '0')).join(''); }
