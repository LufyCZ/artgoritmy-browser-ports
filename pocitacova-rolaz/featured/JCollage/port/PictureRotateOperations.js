import { BufferedImage, imageRequired, javaError } from './BufferedImage.js';

function requireTransformable(img) {
  imageRequired(img);
  // Java2D's drawing path accepts this raster, but AffineTransformOp
  // rejects the ICC color model on these built-in 32-bit rasters.
  if(img.profiledBmpMirrorUnsupported) throw javaError('ImagingOpException','Unable to transform src image');
}

function mirrorSourcePixels(img) {
  // AffineTransformOp maps missing packed BMP entries back through the
  // original opaque palette, choosing the color nearest to black.
  if (img.bmpMirrorBlack !== undefined)
    return img.data.map(pixel => pixel || img.bmpMirrorBlack);
  return img.affinePixels || img.data;
}

// Funktionalni objekt na rotovani obrazu.
// AffineTransformOp(TYPE_NEAREST_NEIGHBOR) with a pure flip transform == exact pixel mirroring.
export class PictureRotateOperations {
  constructor() {}

  // Funkce otoci obrazek okolo horizontalni osy.  (scale(1,-1) -> top/bottom mirror)
  imageFlipHorizontal(img) {
    requireTransformable(img);
    const w = img.getWidth(), h = img.getHeight();   // NPE for null, as in Java
    const out = new BufferedImage(w, h, img.type);
    const pixels = mirrorSourcePixels(img);
    for (let y = 0; y < h; y++)
      out.data.set(pixels.subarray((h - 1 - y) * w, (h - y) * w), y * w);
    return out;
  }

  // Funkce otoci obrazek okolo vertikalni osy.   (scale(-1,1) -> left/right mirror)
  imageFlipVertical(img) {
    requireTransformable(img);
    const w = img.getWidth(), h = img.getHeight();
    const out = new BufferedImage(w, h, img.type);
    const pixels = mirrorSourcePixels(img);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) out.data[y * w + x] = pixels[y * w + (w - 1 - x)];
    return out;
  }
}
