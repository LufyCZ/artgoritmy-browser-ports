import {netpbm} from './Netpbm.js';

const literals = Array.from({length: 256}, (_, byte) =>
  '0x' + byte.toString(16).toUpperCase().padStart(2, '0') + ', ');

// ImageMagick 7.0.6-7 uses PNM for the direct RGBA framebuffer.
// ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
export async function encodeCArray(data, width, height, filename) {
  const basename = filename.split(/[\\/]/).at(-1);
  const pnm = new Uint8Array(await netpbm.pnm(data, width, height).arrayBuffer());
  const parts = [`/*\n  ${basename} (PNM).\n*/\nstatic const unsigned char\n  MagickImage[] =\n  {\n    `];
  const batchSize = 12 * 1024;
  for (let start = 0; start < pnm.length; start += batchSize) {
    let rows = '';
    const end = Math.min(start + batchSize, pnm.length);
    for (let i = start; i < end; i++) {
      rows += literals[pnm[i]];
      if ((i + 1) % 12 === 0) rows += '\n    ';
    }
    parts.push(rows);
  }
  parts.push('\n  };\n');
  return new Blob(parts, {type: 'text/x-c;charset=utf-8'});
}
