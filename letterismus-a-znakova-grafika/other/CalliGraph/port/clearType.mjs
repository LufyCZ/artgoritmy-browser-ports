import courierNew from './courierNew/sizes.mjs';
import arial from './clearType/arial/sizes.mjs';
import timesNewRoman from './clearType/times-new-roman/sizes.mjs';
import palatinoLinotype from './clearType/palatino-linotype/sizes.mjs';
import {clearTypeBlend, clearTypeLevels} from './clearTypeColors.mjs';

const bytes = string => Uint8Array.from(atob(string), c => c.charCodeAt(0));
const families = new Map([
  ['courier new', ['courierNew', courierNew]],
  ['arial', ['clearType/arial', arial]],
  ['times new roman', ['clearType/times-new-roman', timesNewRoman]],
  ['palatino linotype', ['clearType/palatino-linotype', palatinoLinotype]],
]);
const cache = new Map();
const blend = bytes(clearTypeBlend);
const levels = new Uint8Array(256);
for (const [index, value] of clearTypeLevels.entries()) levels[value] = index;

export function recolorClearTypePalette(reference, color) {
  const rgb = Number.parseInt(color.slice(1), 16);
  const bgr = [rgb & 255, (rgb >>> 8) & 255, rgb >>> 16];
  // The near-black reference separates a solid foreground pixel from a
  // fully covered ClearType sample. Both appeared zero in the black probe.
  return reference.map((value, i) => (i % 4 === 3 ? value : blend[bgr[i % 4] * 8 + levels[value]]));
}

export async function prepareClearType(family, {size, underline, strikeout, bold, italic}, color) {
  const entry = families.get(family.toLowerCase());
  if (!entry || !Number.isInteger(size)) return null;
  const [directory, sizes] = entry;
  const point = sizes[size - 1];
  if (!point) return null;
  const key = `${directory}/${point}`;
  if (!cache.has(key)) {
    if (cache.size === 3) cache.delete(cache.keys().next().value);
    cache.set(key, loadStrike(key).catch(error => {
      cache.delete(key);
      throw error;
    }));
  }
  const [reference, heights, glyphs] = await cache.get(key);
  const palette = recolorClearTypePalette(reference, color);
  const style = Number(Boolean(underline)) | (Number(Boolean(strikeout)) << 1) |
    (Number(Boolean(bold)) << 2) | (Number(Boolean(italic)) << 3);
  const h = heights[style];
  const cells = new Map();
  return c => {
    const glyph = Object.hasOwn(glyphs, c) ? glyphs[c][style] : null;
    if (!glyph) return null;
    if (!cells.has(c)) {
      const [w, dx, dy, width, data] = glyph;
      cells.set(c, {w, h, dx, dy, width, pixels: bytes(data), palette});
    }
    return cells.get(c);
  };
}

async function loadStrike(key) {
  const response = await fetch(new URL(`./${key}.json.gz?palette=coverage`, import.meta.url));
  if (!response.ok) throw new Error(`Could not load ClearType strike ${key}`);
  const json = new Response(response.body.pipeThrough(new DecompressionStream('gzip')));
  const [palette, heights, glyphs] = await json.json();
  return [bytes(palette), heights, glyphs];
}

// Also used by the lossless fixture test. Pixel zero was not touched by GDI.
export function paintClearType(cell, image, flags, x, y, originX = 0, originY = 0, flagWidth = image.width, flagHeight = image.height) {
  const {pixels, palette, width} = cell;
  for (let i = 0; i < pixels.length; i++) {
    if (!pixels[i]) continue;
    const px = x + i % width, py = y + Math.floor(i / width);
    if (px < 0 || px >= image.width || py < 0 || py >= image.height) continue;
    const src = pixels[i] * 4, dst = (py * image.width + px) * 4;
    image.data[dst] = palette[src + 2];
    image.data[dst + 1] = palette[src + 1];
    image.data[dst + 2] = palette[src];
    image.data[dst + 3] = 255;
    const fx = originX + px, fy = originY + py;
    if (fx >= 0 && fx < flagWidth && fy >= 0 && fy < flagHeight) flags[fy * flagWidth + fx] = 0;
  }
}
