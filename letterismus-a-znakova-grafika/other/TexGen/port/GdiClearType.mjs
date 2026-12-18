import metrics from './gdi-text-metrics.mjs';
import defaultFont from './default-font/metrics.mjs';
import bitmapMetrics from './gdi-bitmap-metrics.mjs';
import courier from '../../CalliGraph/port/courierNew/sizes.mjs';
import arial from '../../CalliGraph/port/clearType/arial/sizes.mjs';
import times from '../../CalliGraph/port/clearType/times-new-roman/sizes.mjs';
import palatino from '../../CalliGraph/port/clearType/palatino-linotype/sizes.mjs';

const strikes = new Map([
  ['courier new', ['courierNew',courier]],
  ['arial', ['clearType/arial',arial]],
  ['times new roman', ['clearType/times-new-roman',times]],
  ['palatino linotype', ['clearType/palatino-linotype',palatino]],
]);

export function gdiStrike(font) {
  if (!['windows-1252','windows-1250'].includes(font.encoding)) return null;
  if (font.implicit) {
    const row = defaultFont[font.pointSize];
    if (!row) return null;
    const [width,height,size] = row;
    return {key:'default-font/'+size,style:0,width,height};
  }
  const face = font.faceName.toLowerCase();
  const style = Number(Boolean(font.underline)) | (Number(Boolean(font.strike))<<1) |
    (Number(font.style.includes('bold'))<<2) | (Number(font.style.includes('italic'))<<3);
  const bitmapRow = bitmapMetrics[face]?.[font.pointSize-1];
  if (bitmapRow && font.encoding === 'windows-1252')
    return {key:'bitmap-font/'+face+'/'+font.pointSize,style,width:bitmapRow[0][style],height:bitmapRow[1][style]};
  const entry = strikes.get(face);
  const row = metrics[face]?.[font.pointSize-1];
  if (!entry || !row) return null;
  const [directory,sizes] = entry;
  return {key:directory+'/'+sizes[font.pointSize-1],style,width:row[0][style],height:row[1][style]};
}

// Transparent GDI TextOut RGB response captured on the Windows reference
// desktop. Foreground, destination and the coverage class select one byte.
const classOf = new Uint8Array(256);
for (const [i,value] of [0,1,58,102,144,182,219,255].entries()) classOf[value] = i;

export const gdiTableURL = new URL('./gdi-text-table.bin.gz',import.meta.url);
let tablePromise;
export function loadGdiTextTable() {
  if (!tablePromise) {
    tablePromise = (async () => {
      const response = await fetch(gdiTableURL);
      if (!response.ok) throw new Error('Could not load GDI text response table');
      const unpacked = new Response(response.body.pipeThrough(new DecompressionStream('gzip')));
      const table = new Uint8Array(await unpacked.arrayBuffer());
      if (table.length !== 256 * 256 * 8) throw new Error('Invalid GDI text response table');
      return table;
    })().catch(error => {
      tablePromise = undefined;
      throw error;
    });
  }
  return tablePromise;
}

const cache = new Map();
export const isGdiBitmapStrike = key => key.startsWith('bitmap-font/');

async function loadBitmapStrike(key) {
  const [,family,sizeText] = key.split('/');
  const size = Number(sizeText);
  const { prepareTextCell,legacyTextCell,textCellHasInk } = await import('../../CalliGraph/port/textCell.mjs');
  await prepareTextCell(family,size);
  const cells = new Map();
  return {
    glyph(character,style) {
      const id = character+style;
      if (!cells.has(id)) {
        const cell = legacyTextCell(family,{
          size,bold:style&4,italic:style&8,underline:style&1,strikeout:style&2,
        },character,null);
        cells.set(id,cell?.bitmapStrike ? {...cell,textCellHasInk} : null);
      }
      return cells.get(id);
    },
  };
}

export function loadGdiStrike(key) {
  if (!cache.has(key)) {
    const loading = (async () => {
      if (isGdiBitmapStrike(key)) return loadBitmapStrike(key);
      // The named font captures are shared with CalliGraph.
      const directory = key.startsWith('default-font/') ? './' : '../../CalliGraph/port/';
      const url = new URL(`${directory}${key}.json.gz?palette=coverage`,import.meta.url);
      const response = await fetch(url);
      if (!response.ok) throw new Error('Could not load GDI font strike');
      const decoded = new Response(response.body.pipeThrough(new DecompressionStream('gzip')));
      return decodeGdiStrike(await decoded.json());
    })().catch(error => {
      if (cache.get(key) === loading) cache.delete(key);
      throw error;
    });
    cache.set(key,loading);
    if (cache.size > 12) cache.delete(cache.keys().next().value);
  }
  return cache.get(key);
}

// Unlike the opaque CalliGraph cells, transparent TextOut only touches ink.
export function paintGdiBitmapText(bmp, glyph, x, y, color) {
  const {w,h,paintWidth=w,rows,textCellHasInk} = glyph;
  for (let j=Math.max(0,-y);j<Math.min(h,bmp.height-y);j++) {
    for (let i=Math.max(0,-x);i<Math.min(paintWidth,bmp.width-x);i++) {
      if (!textCellHasInk(rows[j],i)) continue;
      const pixel = (y+j)*bmp.width+x+i;
      bmp.pixels.set(color,pixel*3);
      if (bmp.alpha) bmp.alpha[pixel] = 0;
    }
  }
}

// Convert a near-black BGRA mask to RGB classes. All-white samples leave
// transparent-background TextOut's destination alone, even if a capture
// from an opaque background also wrote its reserved byte there.
export function gdiPalette(reference) {
  const palette = new Uint8Array(reference.length);
  for (let i=0;i<reference.length;i+=4) {
    const [b,g,r] = reference.subarray(i,i+3);
    if (r === 255 && g === 255 && b === 255) continue;
    palette[i] = classOf[r];
    palette[i+1] = classOf[g];
    palette[i+2] = classOf[b];
    palette[i+3] = 1;
  }
  return palette;
}

export function paintGdiText(bmp, {dx,dy,width,pixels,palette}, x, y, color, table) {
  x += dx;
  y += dy;
  for (let j=Math.max(0,-y);j<Math.min(pixels.length/width,bmp.height-y);j++) {
    for (let i=Math.max(0,-x);i<Math.min(width,bmp.width-x);i++) {
      const offset = pixels[j*width+i]*4;
      if (!palette[offset+3]) continue;
      const pixel = (y+j)*bmp.width+x+i;
      const out = pixel*3;
      for (let c=0;c<3;c++)
        bmp.pixels[out+c] = table[(color[c]*256+bmp.pixels[out+c])*8+palette[offset+c]];
      if (bmp.alpha) bmp.alpha[pixel] = 0;
    }
  }
}

export function decodeGdiStrike([reference, heights, glyphs]) {
  const bytes = string => Uint8Array.from(atob(string),c => c.charCodeAt(0));
  const palette = gdiPalette(bytes(reference));
  const cells = new Map();
  return {
    heights,
    glyph(character, style) {
      if (!Object.hasOwn(glyphs,character)) return null;
      const key = character + style;
      if (!cells.has(key)) {
        const [,dx,dy,width,encoded] = glyphs[character][style];
        cells.set(key,{dx,dy,width,palette,pixels:bytes(encoded)});
      }
      return cells.get(key);
    },
  };
}
