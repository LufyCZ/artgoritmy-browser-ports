import { unitMasks } from './arial14-unit-masks.js';
import { latinMasks } from './arial14-latin-masks.js';
import { verticalMasks } from './arial14-vertical-masks.js';
import { alternateMasks } from './arial14-phase-masks.js';

const stampsByCode = new Map([
  [0x0001, 'missing'], [0x0003, 'missing'], [0x000c, 'formFeed'],
  [0x001b, 'missing'], [0x0301, 'acute'], [0x0308, 'diaeresis'],
  [0x0327, 'cedilla'], [0x202a, 'ltrEmbedding'], [0x202c, 'popDirectional'],
  [0x25a1, 'box'], [0xfe0f, 'missing'], [0xfffd, 'replacement'],
]);
const blankUnits = new Set([0x0002, 0x001c, 0x001f, 0x007f]);
const masks = new Map();
let tint;

export function arial14Stamp(text, angle, previouslyRotated) {
  const code = text.charCodeAt(0);
  if (code === 0x0020) return null;
  const vertical = angle === -90 || angle === -270;
  const alternate = !previouslyRotated && angle !== 0
    ? (vertical ? alternateMasks.vertical : alternateMasks.horizontal)[code] : undefined;
  const latin = alternate ?? (vertical ? verticalMasks : latinMasks)[code];
  if (latin || angle !== 0) return latin;
  if (blankUnits.has(code)) return null;
  if (code >= 0xd800 && code <= 0xdbff) return unitMasks.missing;
  if (code >= 0xdc00 && code <= 0xdfff) return unitMasks.replacement;
  return unitMasks[stampsByCode.get(code)];
}

export function paintArialStamp(context, stamp, brush, x, y) {
  const [left, top, width, height, encoded] = stamp;
  let mask = masks.get(stamp);
  if (!mask) {
    mask = document.createElement('canvas');
    mask.width = width;
    mask.height = height;
    const raster = mask.getContext('2d');
    const pixels = raster.createImageData(width, height);
    const alpha = atob(encoded);
    for (let i = 0; i < alpha.length; i++) pixels.data[i * 4 + 3] = alpha.charCodeAt(i);
    raster.putImageData(pixels, 0, 0);
    masks.set(stamp, mask);
  }
  if (brush === 'rgb(0,0,0)') {
    context.drawImage(mask, x + left, y + top);
    return;
  }
  tint ??= document.createElement('canvas').getContext('2d');
  if (tint.canvas.width !== width || tint.canvas.height !== height) {
    tint.canvas.width = width;
    tint.canvas.height = height;
  } else {
    tint.clearRect(0, 0, width, height);
  }
  tint.drawImage(mask, 0, 0);
  tint.globalCompositeOperation = 'source-in';
  tint.fillStyle = brush;
  tint.fillRect(0, 0, width, height);
  tint.globalCompositeOperation = 'source-over';
  context.drawImage(tint.canvas, x + left, y + top);
}
