import { premultiply } from './Alpha.js';

const FIRST = 32, LAST = 0x017f, COUNT = LAST - FIRST + 1;
const BLANK_CONTROLS = new Set([0, 2, 9, 10, 11, 13, 28, 29, 30, 31]);
const CONTROL_GLYPHS_PER_STYLE = 2;
const LEVEL_COUNT = 6;
const SOLID_RGB = 6 | 6 << 3 | 6 << 6;
let blendPending, current;

async function loadTable(name) {
  const response = await fetch(new URL(name, import.meta.url));
  if (!response.ok || !response.body) throw new Error('Unable to load native Arial coverage');
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export function decodeArialStamps(bytes, count = COUNT * 2) {
  const mask = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const glyphs = [];
  let offset = 0;
  for (let i = 0; i < count; i++) {
    if (offset + 8 > mask.byteLength) throw new Error('Incomplete native Arial glyph header');
    const left = mask.getInt16(offset, true), top = mask.getInt16(offset + 2, true);
    const width = mask.getUint16(offset + 4, true), height = mask.getUint16(offset + 6, true);
    offset += 8;
    glyphs.push({left, top, width, height, offset});
    offset += width * height * 2;
  }
  if (offset !== mask.byteLength) throw new Error('Invalid native Arial glyph data');
  return {mask, glyphs};
}

export function loadArialStamps(size) {
  if (!blendPending) {
    blendPending = loadTable('./cleartype-blend.bin.gz').then(blend => {
      if (blend.length !== 256 * 256 * LEVEL_COUNT) throw new Error('Invalid native Arial blend table');
      return blend;
    }).catch(error => {
      blendPending = undefined;
      throw error;
    });
  }
  if (current?.size !== size) {
    const request = {size};
    const controls = size === 14 ? loadTable('./arial/arial-14-controls.bin.gz') : null;
    request.pending = Promise.all([loadTable(`./arial/arial-${size}.bin.gz`), blendPending, controls])
      .then(([stamps, blend, extra]) => ({
        ...decodeArialStamps(stamps),
        blend,
        controls: extra && decodeArialStamps(extra, CONTROL_GLYPHS_PER_STYLE * 2),
      })).catch(error => {
        if (current === request) current = undefined;
        throw error;
      });
    current = request;
  }
  return current.pending;
}

export function drawArialStamp(image, stamps, text, bold, color, x, y) {
  const code = text.charCodeAt(0);
  let table = stamps, index;
  if (code >= FIRST && code <= LAST) {
    index = (bold ? COUNT : 0) + code - FIRST;
  } else {
    if (!stamps.controls || !(code < FIRST || (code >= 0xd800 && code <= 0xdfff))) return false;
    if (BLANK_CONTROLS.has(code)) return true;
    table = stamps.controls;
    // All isolated surrogates and the remaining nonblank controls use
    // the same missing glyph, with a separate native stamp for form feed.
    index = (bold ? CONTROL_GLYPHS_PER_STYLE : 0) + Number(code === 0x0c);
  }
  const {mask, glyphs} = table;
  const {blend} = stamps;
  const glyph = glyphs[index];
  const left = x + glyph.left, top = y + glyph.top;
  const startX = Math.max(0, -left), endX = Math.min(glyph.width, image.width - left);
  const startY = Math.max(0, -top), endY = Math.min(glyph.height, image.height - top);
  const data = image.data;
  for (let row = startY; row < endY; row++) {
    for (let col = startX; col < endX; col++) {
      const coverage = mask.getUint16(glyph.offset + (row * glyph.width + col) * 2, true);
      if (coverage === 0) continue;
      const pixel = ((top + row) * image.width + left + col) * 4;
      const alpha = data[pixel + 3];
      // GDI+ uses a solid fill when all three subpixels are fully covered.
      const solid = (coverage & 511) === SOLID_RGB;
      for (let c = 0; c < 3; c++) {
        const ink = color[c + 1];
        const background = premultiply(data[pixel + c], alpha);
        const level = coverage >>> (3 * c) & 7;
        data[pixel + c] = solid ? ink : level === 0 ? background :
          blend[(ink * 256 + background) * LEVEL_COUNT + level - 1];
      }
      data[pixel + 3] = 255;
    }
  }
  return true;
}
