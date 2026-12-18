import {encodeHrz, encodeMap, encodePackedRaster, encodeRawCmyk, encodeRawRaster, encodeSgi, encodeSunRaster, encodeViff, encodeVips} from './LegacyRasterExport.js';
import {encodeHdr} from './HdrExport.js';
import {encodeCineon, encodeDpx} from './FilmExport.js';
import {encodeDds} from './DdsExport.js';
import {encodePdf} from './PdfExport.js';
import {encodePsd} from './PsdExport.js';
import {encodePostScript} from './PostScriptExport.js';
import {encodeEpt} from './EptExport.js';
import {encodeMiff} from './MiffExport.js';
import {encodeCArray} from './CArrayExport.js';
import {encodeMonochrome} from './MonochromeExport.js';
import {encodeFits, encodeIpl, encodeMat, encodeVicar} from './ScientificRasterExport.js';
import {encodeTxtRaster} from './TxtExport.js';
import {encodeYcbcr, encodeUyvy, encodeYuv} from './VideoRasterExport.js';
import {encodePcx} from './PcxExport.js';
import {encodePcl} from './PclExport.js';
import {encodePalm} from './PalmExport.js';
import {encodePdb} from './PdbExport.js';
import {encodeCip} from './CipExport.js';
import {encodeBraille} from './BrailleExport.js';
import {encodePict} from './PictExport.js';
import {encodePhotoCd} from './PcdExport.js';
import {encodeUil} from './UilExport.js';
import {encodeFax} from './FaxExport.js';
import {encodeJsonRaster} from './JsonRasterExport.js';
import {encodeImageMap} from './HtmlExport.js';
import {encodeInfo} from './InfoExport.js';
import {encodeMpc} from './MpcExport.js';
import {encodeSvgRaster} from './SvgRasterExport.js';
import {encodeSixel} from './SixelExport.js';
import {encodeIcon} from './Icon.js';
import {encodePicon,encodeXpm} from './Xpm.js';
import {netpbm} from './Netpbm.js';
import {gifQuantize} from './GifQuantize.js';
import {encodeJng,encodeMng,encodePng} from './PNG.js';
import {encodeTiff} from './TIFF.js';
import {encodeWebp} from './3rdparty/libwebp/encoder.mjs';
import {encodeJp2} from './3rdparty/openjpeg/encoder.mjs';
import {encodeJpeg} from '../../../../_runtime/libjpeg/encoder.mjs';
import {encodeIndices as lzw} from '../../../../_runtime/gif/Lzw.mjs';

export {lzw};

export {ppm} from './Netpbm.js';

function word(a, v) { a.push(v & 255, (v >>> 8) & 255); }
function dword(a, v) { word(a, v); word(a, v >>> 16); }
function ascii(a, text) { for (const ch of text) a.push(ch.charCodeAt(0)); }

export function paletteFor(data, width = data.length / 4, height = 1) {
  // GIF has binary opacity. The shipped coder thresholds at half alpha and
  // emits one transparent black entry, distinct from any opaque black pixels.
  const transparent = data.some((value, i) => (i & 3) === 3 && value < 128);
  const palette = [], lookup = new Map();
  const reserved = Number(transparent);
  const pixels = new Uint8Array(data.length / 4);
  for (let i = 0; i < pixels.length; i++) {
    const offset = i * 4;
    if (transparent && data[offset + 3] < 128) continue;
    const red = data[offset], green = data[offset + 1], blue = data[offset + 2];
    const key = (red << 16) | (green << 8) | blue;
    let index = lookup.get(key);
    if (index === undefined) {
      index = palette.length;
      if (index === 256 - reserved) return gifQuantize(data, width, height, transparent);
      lookup.set(key, index);
      palette.push([red, green, blue]);
    }
    pixels[i] = index + reserved;
  }
  if (!palette.length && !transparent) palette.push([0, 0, 0]);
  // The native color tree emits leaves in RGB octant order even when all
  // colors fit. Preserve exact RGB values and remap their palette indices.
  const morton = ([r, g, b]) => {
    let order = 0;
    for (let bit = 7; bit >= 0; bit--) order = (order << 3) |
      ((r >> bit) & 1) | (((g >> bit) & 1) << 1) | (((b >> bit) & 1) << 2);
    return order;
  };
  const sorted = palette.map((rgb, i) => ({rgb, i, order: morton(rgb)})).sort((a, b) => a.order - b.order);
  const indices = new Uint8Array(sorted.length);
  sorted.forEach(({i}, index) => { indices[i] = index + reserved; });
  for (let i = 0; i < pixels.length; i++) {
    if (pixels[i] >= reserved) pixels[i] = indices[pixels[i] - reserved];
  }
  const table = sorted.map(({rgb}) => rgb);
  if (transparent) table.unshift([0, 0, 0]);
  return {palette: table, pixels, transparent};
}

// The GIF container layout and 254-byte LZW blocks follow ImageMagick 7.0.6-7.
// Copyright 1999-2017 ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
export class GIF {
  constructor(width, height, animation = false) {
    this.width = width; this.height = height; this.animation = animation;
    this.frames = [];
  }
  add(data, delay) {
    const {palette, pixels, transparent, transparentIndex = 0} = paletteFor(data, this.width, this.height);
    const bits = Math.max(1, Math.ceil(Math.log2(palette.length)));
    const minBits = Math.max(2, bits);
    const table = new Uint8Array(3 * (1 << bits));
    for (let i = 0; i < palette.length; i++) table.set(palette[i], 3 * i);
    const background = palette.findIndex(rgb => rgb.every(value => value === 255));
    this.frames.push({table, bits, minBits, colors: palette.length, background, transparent, transparentIndex, delay, bytes: lzw(pixels, minBits)});
  }
  blob(gif87 = false) {
    const header = [];
    ascii(header, gif87 ? 'GIF87a' : 'GIF89a'); word(header, this.width); word(header, this.height);
    const global = this.frames[0];
    header.push(global ? 0xf0 | (global.bits - 1) : 0x70, Math.max(0, global?.background ?? 0), 0);
    const parts = [Uint8Array.from(header)];
    if (global) parts.push(global.table);
    for (const [index, frame] of this.frames.entries()) {
      if (gif87 && index) break;
      if (!gif87) {
        const control = [0x21, 0xf9, 4, frame.transparent ? 1 : 0]; word(control, frame.delay); control.push(frame.transparentIndex, 0);
        parts.push(Uint8Array.from(control));
      }
      if (!gif87 && index === 0 && this.animation && this.frames.length > 1) {
        const loop = [0x21, 0xff, 11]; ascii(loop, 'NETSCAPE2.0'); loop.push(3, 1, 0, 0, 0);
        parts.push(Uint8Array.from(loop));
      }
      const local = frame.table.subarray(0, 3 * frame.colors).some((value, i) => value !== global.table[i]);
      const image = [0x2c];
      word(image, 0); word(image, 0); word(image, this.width); word(image, this.height);
      image.push(local ? 0x80 | (frame.bits - 1) : 0);
      parts.push(Uint8Array.from(image));
      if (local) parts.push(frame.table);
      parts.push(Uint8Array.of(frame.minBits));
      for (let i = 0; i < frame.bytes.length; i += 254) {
        const chunk = frame.bytes.subarray(i, i + 254);
        parts.push(Uint8Array.of(chunk.length), chunk);
      }
      parts.push(Uint8Array.of(0));
    }
    return new Blob([...parts, Uint8Array.of(0x3b)], {type: 'image/gif'});
  }
}

function bottomUpBgr(data, width, height, channels, stride) {
  const pixels = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const src = ((height - 1 - y) * width + x) * 4, dst = y * stride + x * channels;
    pixels[dst] = data[src + 2]; pixels[dst + 1] = data[src + 1]; pixels[dst + 2] = data[src];
    if (channels === 4) pixels[dst + 3] = data[src + 3];
  }
  return pixels;
}

export function bmp(data, width, height, format = 'bmp') {
  const core = format === 'bmp2', legacy = core || format === 'bmp3', bare = format === 'dib';
  const channels = legacy ? 3 : 4;
  const stride = Math.ceil(width * channels / 4) * 4;
  const dibSize = core ? 12 : format === 'bmp' ? 124 : 40;
  const a = [], offset = (bare ? 0 : 14) + dibSize;
  if (!bare) {
    ascii(a, 'BM'); dword(a, offset + stride * height); dword(a, 0); dword(a, offset);
  }
  dword(a, dibSize);
  if (core) {
    word(a, width); word(a, height); word(a, 1); word(a, 24);
  } else {
    dword(a, width); dword(a, height); word(a, 1); word(a, channels * 8);
    dword(a, format === 'bmp' ? 3 : 0); dword(a, stride * height);
    dword(a, 0); dword(a, 0); dword(a, 0); dword(a, 0);
  }
  if (format === 'bmp') {
    // The delegate uses V5 even when every input alpha is opaque. BMP2/3
    // instead use 24-bit BGR. DIB keeps straight BGRA but has no file header.
    for (const mask of [0x00ff0000, 0x0000ff00, 0x000000ff, 0xff000000]) dword(a, mask);
    dword(a, 0x73524742); // LCS_sRGB
    // ImageMagick's default chromaticities rounded to signed 2.30 XYZ.
    for (const endpoint of [
      0x28f5c280, 0x151eb860, 0x01eb8520,
      0x13333340, 0x26666680, 0x06666640,
      0x099999a0, 0x03d70a3c, 0x328f5c24,
    ]) dword(a, endpoint);
    for (const field of [0, 0, 0, 4, 0, 0, 0]) dword(a, field); // gamma, image intent, no profile
  }
  return new Blob([Uint8Array.from(a), bottomUpBgr(data, width, height, channels, stride)], {type: 'image/bmp'});
}

export function tga(data, width, height) {
  const a = [0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0]; word(a, width); word(a, height); a.push(32, 8);
  return new Blob([Uint8Array.from(a), bottomUpBgr(data, width, height, 4, width * 4)], {type: 'image/x-tga'});
}

// These formats fail in the original archive before a file is created.
// The extension in the exception is the user's original spelling.
const unrecognizedByArchive = new Set([
  'exr', 'jpt', 'jpx', 'pgx',
  'jbig', 'jbg', 'djvu', 'dng', 'msl', 'cache', 'graya', 'raw', 'c',
]);
const readOnlyByArchive = new Set(['emf','sct','wmf']);
const separatedPlaneErrors = {m:523,y:543,k:515};

export async function encodeImage(data, width, height, extension, filename = `image.${extension}`, elapsedMs=0) {
  const ext = extension.toLowerCase();
  if (ext === 'fits' || ext === 'fts') return encodeFits(data,width,height);
  if (ext === 'ipl') return encodeIpl(data,width,height);
  if (ext === 'mat') return encodeMat(data,width,height);
  if (ext === 'vicar') return encodeVicar(data,width,height);
  if (ext === 'hrz') return encodeHrz(data,width,height);
  if (ext === 'map') return encodeMap(data,width,height);
  if (ext === 'pcl') return encodePcl(data,width,height);
  if (ext === 'palm') return encodePalm(data,width,height);
  if (ext === 'pdb') return encodePdb(data,width,height,filename);
  if (ext === 'cip') return encodeCip(data,width,height,filename);
  if (['brf','ubrl','ubrl6','isobrl','isobrl6'].includes(ext)) return encodeBraille(data,width,height,ext);
  if (ext === 'pict' || ext === 'pct') return encodePict(data,width,height);
  if (ext === 'pcd' || ext === 'pcds') return encodePhotoCd(data,width,height,filename);
  if (ext === 'uil') return encodeUil(data,width,height,filename);
  if (['htm','html','shtml'].includes(ext)) return encodeImageMap(data,width,height,ext,filename);
  if (ext === 'json') return encodeJsonRaster(data,width,height,filename);
  if (ext === 'info') return encodeInfo(width,height,elapsedMs);
  if (ext === 'mpc') return encodeMpc(data,width,height,filename);
  if (['svg','svgz','msvg'].includes(ext)) return encodeSvgRaster(data,width,height,ext);
  if (['fax','g3','g4','group4','cal','cals'].includes(ext)) return encodeFax(data,width,height,ext);
  if (ext === 'six' || ext === 'sixel') return encodeSixel(data,width,height);
  if (['art','mono','otb','rgf','wbmp','xbm'].includes(ext))
    return encodeMonochrome(data,width,height,ext,filename);
  if (ext === 'miff') return encodeMiff(data,width,height);
  if (['h','magick','logo'].includes(ext)) return encodeCArray(data,width,height,filename);
  if (ext === 'txt' || ext === 'sparse-color') return encodeTxtRaster(data,width,height,ext === 'sparse-color');
  if (ext === 'cmyk' || ext === 'cmyka') return encodeRawCmyk(data,width,height,ext === 'cmyka');
  if (ext === 'ycbcr' || ext === 'ycbcra') return encodeYcbcr(data,width,height,ext === 'ycbcra');
  if (ext === 'uyvy' || ext === 'pal') return encodeUyvy(data,width,height);
  if (ext === 'yuv') return encodeYuv(data,width,height);
  if (['pdf', 'epdf', 'ai', 'pdfa'].includes(ext)) return encodePdf(data, width, height, filename, ext === 'pdfa');
  if (ext === 'psd' || ext === 'psb') return encodePsd(data, width, height, ext === 'psb');
  if (['ps','eps','epsf','epi','epsi','ps2','eps2','ps3','eps3'].includes(ext))
    return encodePostScript(data, width, height, filename, ext);
  if (['ept','ept2','ept3'].includes(ext)) return encodeEpt(data,width,height,filename,ext);
  if (['ico', 'icon', 'cur'].includes(ext)) return encodeIcon(data, width, height, filename);
  if (ext === 'picon') return encodePicon(data,width,height,filename);
  if (ext === 'xpm' || ext === 'pm') return encodeXpm(data, width, height, filename);
  if (ext === 'pcx' || ext === 'dcx') return encodePcx(data, width, height, ext === 'dcx');
  if (ext === 'sun' || ext === 'ras') return encodeSunRaster(data, width, height);
  if (ext === 'sgi') return encodeSgi(data, width, height);
  if (ext === 'aai' || ext === 'avs' || ext === 'mtv') return encodePackedRaster(data, width, height, ext);
  if (ext === 'viff' || ext === 'xv') return encodeViff(data, width, height);
  if (ext === 'vips') return encodeVips(data, width, height);
  if (['jp2', 'j2c', 'j2k', 'jpc', 'jpm'].includes(ext)) {
    const codestream = ext === 'j2k';
    return new Blob([await encodeJp2(data, width, height, codestream)], {
      type: codestream ? 'application/octet-stream' : 'image/jp2',
    });
  }
  if (ext === 'hdr') return encodeHdr(data, width, height);
  if (ext === 'dpx') return encodeDpx(data, width, height);
  if (ext === 'cin') return encodeCineon(data, width, height, filename);
  if (ext === 'dds' || ext === 'dxt1' || ext === 'dxt5') return encodeDds(data, width, height, ext === 'dxt1');
  if (unrecognizedByArchive.has(ext))
    throw new Error(`Quantizer.exe: Unrecognized image format (${extension})`);
  if (Object.hasOwn(separatedPlaneErrors,ext)) {
    const name=filename.split(/[\\/]/).at(-1);
    throw new Error(`Quantizer.exe: ColorSeparatedImageRequired \`${name}' @ error/raw.c/WriteRAWImage/${separatedPlaneErrors[ext]}`);
  }
  if (ext === 'matte') {
    // The original delegates this to MIFF and re-enters its matte writer
    // with an image whose alpha channel has already been removed.
    const name=filename.split(/[\\/]/).at(-1);
    throw new Error(`Quantizer.exe: ImageDoesNotHaveAnAlphaChannel \`MIFF:${name}' @ error/matte.c/WriteMATTEImage/180`);
  }
  if (ext === 'inline') {
    const name=filename.split(/[\\/]/).at(-1);
    throw new Error(`Quantizer.exe: ImageTypeNotSupported \`${name}' @ error/inline.c/WriteINLINEImage/321`);
  }
  if (readOnlyByArchive.has(ext))
    throw new Error(`Quantizer.exe: NoEncodeDelegateForThisImageFormat \`${ext.toUpperCase()}' @ error/constitute.c/WriteImage/1167`);
  if (['bmp', 'bmp2', 'bmp3', 'dib'].includes(ext)) return bmp(data, width, height, ext);
  if (Object.hasOwn(netpbm, ext)) return netpbm[ext](data, width, height);
  if (['tga', 'icb', 'vda', 'vst'].includes(ext)) return tga(data, width, height);
  if (['tif','tiff','tiff64','ptif'].includes(ext)) return encodeTiff(data,width,height,ext);
  if (ext === 'gif' || ext === 'gif87') {
    const gif = new GIF(width, height);
    gif.add(data, 0);
    return gif.blob(ext === 'gif87');
  }
  if (/^png(?:00|8|24|32|48|64)?$/.test(ext)) return encodePng(data, width, height, ext);
  if (ext === 'jng') return encodeJng(data,width,height);
  if (ext === 'mng') return encodeMng(data,width,height);
  if (['jpg','jpeg','jpe','jps','pjpeg'].includes(ext)) {
    let gray=true;
    for(let i=0;gray&&i<data.length;i+=4)gray=data[i]===data[i+1]&&data[i]===data[i+2];
    return new Blob([await encodeJpeg(data,width,height,92,gray?'gray':'444',ext==='pjpeg')],
      {type:'image/jpeg'});
  }
  if (ext === 'webp')
    return new Blob([await encodeWebp(data, width, height)], {type:'image/webp'});
  const raw = encodeRawRaster(data, ext);
  if (raw) return raw;
  throw new Error(`no encode delegate for this image format '${extension.toUpperCase()}'`);
}
