import { decodeImportedJpeg, inspectJpeg, losslessJpeg, windowsCmykJpegIndex, windowsRgbJpegIndex } from '../../../../_runtime/gdip-jpeg/Import.mjs';
import { readImageMetadata, jpegWithMetadata } from '../../../../_runtime/gdip-jpeg/Metadata.mjs';
import { encodeJpeg } from '../../../../_runtime/ijg/Jpeg.mjs';
import { decodeTIFF } from '../../../../_runtime/tiff/GdiDecode.mjs';
import { encodeTiff } from '../../../../_runtime/tiff/GdiEncode.mjs';
import { normalizeGdiTiffRaster } from '../../../../_runtime/tiff/GdiRaster.mjs';
import { importBmp } from './BmpImport.js';
import { importGif } from './GifImport.js';
import { readWindowsIcon } from '../../../../_runtime/gdip-ico.mjs';
import { decodeGdiMetafileBitmap, gdiMetafileKind } from '../../../../_runtime/gdip-metafile.mjs';
import { decodeStraightPNG } from './png.js';

async function browserRaster(file) {
  const bmp = await createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  try {
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(bmp, 0, 0);
    const { data } = g.getImageData(0, 0, c.width, c.height);
    return { width: c.width, height: c.height, data: new Uint8Array(data.buffer) };
  } finally { bmp.close(); }
}

async function jpegRaster(bytes) {
  const decoded = await decodeImportedJpeg(bytes,{windowsCmyk:true,recoverEof:true});
  if(!decoded.rgba)throw new Error('Parameter is not valid.');
  // Bitmap uses the stored raster, not an EXIF-rotated view.
  const bitmap = { width: decoded.width, height: decoded.height, data: new Uint8Array(decoded.rgba.buffer) };
  const metadata = readImageMetadata(bytes.buffer), header = inspectJpeg(bytes,{normalizeForSave:true});
  const index = decoded.mode==='CMYK'?windowsCmykJpegIndex(header):windowsRgbJpegIndex(header);
  const original = losslessJpeg(bytes, index, metadata, decoded.mode);
  // Bitmap.Save re-encodes indexed grayscale JPEGs as RGB.
  bitmap.originalFormat = original ?? jpegWithMetadata(
    encodeJpeg(bitmap, 90, { dpi: metadata.dpi }), metadata.exif, index.icc,
  );
  return bitmap;
}

async function tiffRaster(file) {
  const bitmap = normalizeGdiTiffRaster(await decodeTIFF(await file.arrayBuffer(), { sourceProfile:true, windowsCmyk:true }));
  return {
    width: bitmap.width, height: bitmap.height, data: new Uint8Array(bitmap.data.buffer),
    originalFormat: encodeTiff(bitmap) ?? file.slice(0, file.size, 'image/tiff'),
  };
}

export async function decodeBitmap(file) {
  const start = new Uint8Array(await file.slice(0, 44).arrayBuffer());
  const metafile = gdiMetafileKind(start);
  if (metafile) {
    // Non-placeable WMF recording inherits the reference Windows display size.
    const {width, height, bgra} = await decodeGdiMetafileBitmap(await file.arrayBuffer(), metafile,
      { referenceDisplay: [1600, 1000], bitmapPlaybackX86: true });
    for (let i = 0; i < bgra.length; i += 4) {
      const blue = bgra[i];
      bgra[i] = bgra[i + 2];
      bgra[i + 2] = blue;
    }
    return {width, height, data: bgra};
  }
  if ((start[0] === 73 && start[1] === 73 && start[2] === 42 && start[3] === 0) ||
      (start[0] === 77 && start[1] === 77 && start[2] === 0 && start[3] === 42)) return tiffRaster(file);
  if (start[0] === 0 && start[1] === 0 && (start[2] === 1 || start[2] === 2) && start[3] === 0) {
    const { drawnData, ...icon } = await readWindowsIcon(new Uint8Array(await file.arrayBuffer()), { trackPaintFrame: true });
    return drawnData ? { ...icon, data: drawnData, processingData: icon.data } : icon;
  }
  if (start[0] === 255 && start[1] === 216) return jpegRaster(new Uint8Array(await file.arrayBuffer()));
  if (start[0] === 71 && start[1] === 73) {
    const bitmap = importGif(new Uint8Array(await file.arrayBuffer()));
    if (bitmap) return bitmap;
    return { ...(await browserRaster(file)), originalFormat: file.slice(0, file.size, 'image/gif') };
  }
  if (start[0] === 66 && start[1] === 77) {
    const bitmap = importBmp(new Uint8Array(await file.arrayBuffer()));
    return bitmap ?? browserRaster(file);
  }
  const png = await decodeStraightPNG(file);
  if (png) return png;
  throw new Error('Parameter is not valid.');
}
