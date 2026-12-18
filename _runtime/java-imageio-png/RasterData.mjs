import { imageIoPngChunks, imageIoPngPalette, pngPasses } from './ChunkData.mjs';
import { inflatePngRows } from './InflateRows.mjs';

const channelsByType = {0:1, 2:3, 3:1, 4:2, 6:4};
const intMax = 0x7fffffff;

function pngError(message, name = 'IIOException') {
  const error = new Error(message);
  error.name = name;
  return error;
}

export function readImageIoPngRaster(bytes) {
  let header, palette, transparency, read;
  try {
    read = imageIoPngChunks(bytes, (kind, data) => {
      if (kind === 'IHDR') {
        const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
        const w = view.getInt32(0), h = view.getInt32(4);
        const depth = data[8], color = data[9], interlace = data[12];
        const channels = channelsByType[color];
        if (!w || !h || !channels || ![1, 2, 4, 8, 16].includes(depth) ||
            (depth < 8 && color !== 0 && color !== 3) || (color === 3 && depth === 16) ||
            data[10] !== 0 || data[11] !== 0 || interlace > 1)
          throw pngError('I/O error reading PNG header!');
        header = {w, h, depth, color, interlace, channels};
      } else if (kind === 'PLTE' && !palette) palette = data;
      else if (kind === 'tRNS' && palette) transparency = data;
    });
  } catch (error) {
    const message = error.name === 'NegativeArraySizeException' ? 'Caught exception during read: ' :
      !header ? 'I/O error reading PNG header!' :
      header.color === 3 ? 'Error reading PNG metadata' : 'Error skipping PNG metadata';
    throw pngError(message);
  }

  const {w, h, depth, color, interlace, channels} = header;
  const pixels = w * h;
  if (pixels > intMax - 2) throw pngError(`Can not read image of the size ${w} by ${h}`);
  if (color === 3 && !palette) throw pngError('Caught exception during read: ');
  if (w < 0 || h < 0) throw pngError('Empty region!', 'IllegalArgumentException');

  // The RGB and RGBA destination sample models verify the signed Java row
  // stride first, followed by the pixel and scanline stride bounds.
  if ((color === 2 || color === 6) && pixels * channels > intMax) {
    const row = w * channels;
    const message = (row | 0) < 0 ? 'Scanline stride must be >= 0' :
      row > intMax ? 'Invalid pixel stride' : 'Invalid scanline stride';
    throw pngError(message, 'IllegalArgumentException');
  }

  const passes = pngPasses(w, h, interlace, channels, depth);
  const expected = passes.reduce((sum, p) => sum + (p.stride + 1) * p.ph, 0);
  // A short raster can be rejected without allocating its declared image.
  const raw = inflatePngRows(read, expected);
  if (raw.length !== expected) throw pngError('Error reading PNG image data');
  const colors = color === 3 ? imageIoPngPalette(palette, transparency, depth) : null;
  return {...header, passes, raw, colors};
}
