// XPM export behavior adapted from ImageMagick 7.0.6-7.
// Copyright 1999-2017 ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
import {gifQuantize} from './GifQuantize.js';
import {quantizePalette} from './ImageMagickPalette.js';
import {resizeTriangleQ16} from './RasterResample.js';
import {xpmColors} from './XpmColors.js';

export const cixels = " .XoO+@#$%&*=-;:>,<1234567890qwertyuipasdfghjklzxcvbnmMNBVCZASDFGHJKLPIUYTREWQ!~^/()_`'][{}|";
const hex = n => n.toString(16).toUpperCase().padStart(2, '0');
const q16Opaque = 65535;

function affinityPalette(colors) {
  return Float32Array.from(colors.split(' ').flatMap(color => [
    parseInt(color.slice(0, 2), 16)*257,
    parseInt(color.slice(2, 4), 16)*257,
    parseInt(color.slice(4, 6), 16)*257,
    q16Opaque,
  ]));
}

const piconGray = affinityPalette('000000 121212 212121 333333 454545 545454 666666 787878 878787 999999 ABABAB BABABA CCCCCC DEDEDE EDEDED FFFFFF');
const piconColor = affinityPalette('000000 2F4F4F 708090 7E7E7E DCDCDC FFFFFF 000080 0000FF 1E90FF 87CEEB E6E6FA 00FFFF 800080 B22222 2E8B57 32CD32 00FF00 98FB98 FF00FF FF0000 FF6347 FFA500 FFD700 FFFF00 EE82EE A0522D CD853F D2B48C F5DEB3 FFFACD');

function identifier(filename) {
  const name = filename.split(/[\\/]/).at(-1).replace(/(?<=.)\.[^.]*$/, '');
  const base = /^[A-Za-z0-9]/.test(name) ? name : 'xpm_' + name;
  return base.replace(/^[^A-Za-z]/, '_').replace(/[^A-Za-z0-9_]/g, '_');
}

function octantOrder([r, g, b]) {
  let index = 0;
  for (let bit = 7; bit >= 0; bit--) {
    index = (index << 3) | ((r >> bit) & 1) | (((g >> bit) & 1) << 1) | (((b >> bit) & 1) << 2);
  }
  return index;
}

function opaqueReclassification(palette, pixels, means) {
  // With no transparent index the native writer tries to find one by
  // converting the already-quantized raster to a bilevel-alpha palette
  // again. This time the exact leaves fit, so their order is octant order
  // rather than the order of the pruned tree from the first conversion.
  const groups = new Map(), oldKeys = palette.map(octantOrder);
  const counts = new Uint32Array(palette.length);
  for (const index of pixels) counts[index]++;
  oldKeys.forEach((key, index) => {
    if (!counts[index]) return;
    if (!groups.has(key)) groups.set(key, {key, color: palette[index], sum: [0, 0, 0], count: 0});
    const group = groups.get(key);
    group.count += counts[index];
    for (let c = 0; c < 3; c++) group.sum[c] += counts[index] * means[index].rgb[c];
  });
  const ordered = [...groups.values()].sort((a, b) => a.key - b.key);
  const indices = new Map(ordered.map(({key}, i) => [key, i]));
  return {
    palette: ordered.map(({color}) => color),
    means: ordered.map(({sum, count}) => ({rgb: sum.map(v => Math.fround(v / count))})),
    pixels: Uint8Array.from(pixels, i => indices.get(oldKeys[i])),
  };
}

export function encodeXpm(rgba, width, height, filename) {
  let {palette, pixels, transparentIndex, means} = gifQuantize(rgba, width, height, true);
  if (transparentIndex === undefined) ({palette, pixels, means} = opaqueReclassification(palette, pixels, means));
  const length = palette.length > cixels.length ? 2 : 1;
  const keys = palette.map((_, i) => cixels[i % cixels.length] + (length === 2 ? cixels[Math.floor(i / cixels.length)] : ''));
  const lines = [
    '/* XPM */',
    `static char *${identifier(filename)}[] = {`,
    '/* columns rows colors chars-per-pixel */',
    `"${width} ${height} ${palette.length} ${length} ",`,
  ];
  for (let i = 0; i < palette.length; i++) {
    const rgb = palette[i], key = rgb.map(hex).join('');
    // QueryColorname only substitutes a name for exact quantum values.
    const exact = means[i].rgb.every((v, j) => v === rgb[j] * 257);
    const color = i === transparentIndex ? 'None' : (exact && xpmColors[key]) || '#' + key;
    lines.push(`"${keys[i]} c ${color}",`);
  }
  lines.push('/* pixels */');
  for (let y = 0; y < height; y++) {
    let line = '"';
    for (let x = 0; x < width; x++) line += keys[pixels[y * width + x]];
    lines.push(line + '"' + (y < height - 1 ? ',' : ''));
  }
  lines.push('};', '');
  return new Blob([lines.join('\n')], {type: 'image/x-xpixmap'});
}

export function encodePicon(data, width, height, filename) {
  let gray = true;
  for (let i=0; gray && i<data.length; i+=4) gray = data[i]===data[i+1] && data[i]===data[i+2];
  const scale = Math.min(1, 48/width, 48/height);
  const columns = Math.max(1, Math.round(width*scale));
  const rows = Math.max(1, Math.round(height*scale));
  const pixels = resizeTriangleQ16(data,width,height,columns,rows);
  // Resize weights RGB by alpha. The native opaque affinity palette
  // discards alpha only when assigning the resized colors.
  for (let i=3; i<pixels.length; i+=4) pixels[i]=q16Opaque;
  const {indices,palette} = quantizePalette(pixels,columns,rows,{reference:gray?piconGray:piconColor});
  const base = filename.split(/[\\/]/).at(-1).replace(/\.picon$/i, '');
  const grayKey = cixels[palette.length];
  const lines = [
    '/* XPM */',
    `static char *${base}[] = {`,
    '/* columns rows colors chars-per-pixel */',
    `"${columns} ${rows} ${palette.length+1} 1",`,
  ];
  for (const [index, color] of palette.entries()) {
    const key = color.slice(0,3).map(quantum => hex(Math.round(quantum/257))).join('');
    lines.push(`"${cixels[index]} c ${xpmColors[key] ?? '#'+key}",`);
  }
  lines.push(`"${grayKey} c grey75",`, '/* pixels */');
  for (let y=0; y<rows; y++) {
    let row = '"';
    for (let x=0; x<columns; x++) {
      const index = indices[y*columns+x];
      // The reference writer reserves its last entry for zero-valued
      // pixels when serializing the grayscale palette.
      row += gray && index===0 ? grayKey : cixels[index];
    }
    lines.push(row+'"' + (y+1<rows?',':''));
  }
  lines.push('};','');
  return new Blob([lines.join('\n')], {type:'image/x-xpixmap'});
}
