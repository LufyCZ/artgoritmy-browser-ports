import {compressPillowRows, pillowRows} from './pillow-zlib.js';
import {decodeJP2, isJPEG2000} from './pillow-jp2.js';
import {openPillowJpeg} from './pillow-jpeg.js';
import {PillowRasterError} from './pillow-errors.js';
import {decodeSGI} from './pillow-sgi.js';
import {decodeICNS} from './pillow-icns.js';
import {decodeIM, isIM} from './pillow-im.js';
import {decodeCUR, decodeICO} from './pillow-ico.js';
import {decodeDCX, decodePCX, decodeQOI, decodeTGA, isDCX, isPCX, isTGA} from './pillow-raster-input.js';
import {decodeWebP} from './pillow-webp.js';
import {decodeDDS} from './pillow-dds.js';
import {decodeAVIF, isAVIF} from './pillow-avif.js';
import {decodeNetpbm, isNetpbm} from './pillow-netpbm.js';
import {decodeSunRaster, isSunRaster} from './pillow-sun.js';
import {decodeTIFF, isTIFF} from './pillow-tiff-input.js';
import {decodePSD, isPSD} from './pillow-psd.js';
import {decodeXPM, isXPM} from './pillow-xpm.js';
import {decodeXBM, isXBM} from './pillow-xbm.js';
import {decodeFITS, isFITS} from './pillow-fits.js';
import {decodeFLIC, isFLIC} from './pillow-flic.js';
import {decodeBLP, isBLP} from './pillow-blp.js';
import {decodeMSP, isMSP} from './pillow-msp.js';
import {decodeGBR, isGBR} from './pillow-gbr.js';
import {decodePCD, isPCD} from './pillow-pcd.js';
import {decodeFTEX, decodePixar, isFTEX, isPixar} from './pillow-texture.js';
import {decodeMcIDAS, decodeXVThumb, isMcIDAS, isXVThumb} from './pillow-xv-mcidas.js';
import {tryDecodeIMT, tryDecodeSpider} from './pillow-spider-imt.js';
import {decodeIPTC, isIPTC} from './pillow-iptc.js';
import {decodeEPS, isEPS} from './pillow-eps.js';
import {prepareLab, labToRGB} from './pillow-lab.js';
import {encodeJpeg} from '../../../../_runtime/ijg/Jpeg.mjs';
import {decodeIndices} from '../../../../_runtime/gif/Lzw.mjs';

const clamp = n => Math.max(0, Math.min(255, n));
export const image = (width, height, data = new Uint8Array(width * height * 3), mode = 'RGB', palette = null) => ({width, height, data, mode, palette});
const channels = im => ({RGB: 3, LAB: 3, YCbCr: 3, RGBA: 4, RGBX: 4, CMYK: 4, LA: 2, L: 1, P: 1, PA: 2, '1': 1, I: 1, I16: 1, F: 1})[im.mode];

export function convertRGB(im, forPixelAssignment = false) {
    if (im.raster) im = im.raster;
    if (im.mode === 'RGB') return im;
    if (im.mode === 'LAB') return image(im.width, im.height, forPixelAssignment ? im.data : labToRGB(im.data));
    if (forPixelAssignment && (im.mode === 'LA' || im.mode === 'PA')) {
        throw new Error('color must be int, or tuple of one, three or four elements');
    }
    if (forPixelAssignment && im.mode === 'F') throw new Error('color must be int or tuple');
    const result = image(im.width, im.height), c = channels(im);
    for (let i = 0; i < im.width * im.height; i++) {
        const v = im.data[i * c];
        if (im.mode === 'RGBA' || im.mode === 'RGBX' || ((im.mode === 'CMYK' || im.mode === 'YCbCr') && forPixelAssignment)) {
            result.data.set(im.data.subarray(i * c, i * c + 3), i * 3);
        }
        else if (im.mode === 'CMYK') {
            const nk = 255 - im.data[i * 4 + 3];
            for (let k = 0; k < 3; k++) {
                const scaled = im.data[i * 4 + k] * nk + 128;
                result.data[i * 3 + k] = nk - ((scaled + (scaled >> 8)) >> 8);
            }
        }
        else if (im.mode === 'YCbCr') {
            // Pillow's conversion truncates each chroma contribution at
            // six fractional bits, then shifts the combined adjustment.
            const cb=im.data[i * 3 + 1]-128, cr=im.data[i * 3 + 2]-128;
            result.data[i * 3]=clamp(v+(Math.trunc(cr*1.402*64+.5)>>6));
            result.data[i * 3 + 1]=clamp(v+((Math.trunc(cb*-.34414*64+.5)+Math.trunc(cr*-.71414*64+.5))>>6));
            result.data[i * 3 + 2]=clamp(v+(Math.trunc(cb*1.772*64+.5)>>6));
        }
        else if ((im.mode === 'P' || im.mode === 'PA') && !forPixelAssignment) {
            if (im.palette && im.paletteActive !== false) result.data.set(im.palette.subarray(v * 3, v * 3 + 3), i * 3);
        }
        else if (forPixelAssignment) {
            result.data[i * 3] = v & 255;
            result.data[i * 3 + 1] = (v >>> 8) & 255;
            result.data[i * 3 + 2] = (v >>> 16) & 255;
        } else result.data.fill(clamp(v), i * 3, i * 3 + 3);
    }
    return result;
}

function filter(x, type) {
    x = Math.abs(x);
    if (type === 'BICUBIC') {
        if (x < 1) return ((1.5 * x - 2.5) * x) * x + 1;
        if (x < 2) return (((-0.5 * x + 2.5) * x - 4) * x) + 2;
        return 0;
    }
    if (x === 0) return 1;
    if (x >= 3) return 0;
    return (Math.sin(x * Math.PI) / (x * Math.PI)) * (Math.sin(x * Math.PI / 3) / (x * Math.PI / 3));
}
export function coefficients(inputSize, outputSize, type, integer = true, extent = inputSize) {
    const scale = extent / outputSize, filterscale = Math.max(scale, 1), support = (type === 'BICUBIC' ? 2 : 3) * filterscale;
    const result = [];
    for (let xx = 0; xx < outputSize; xx++) {
        const center = (xx + 0.5) * scale;
        const xmin = Math.max(0, Math.trunc(center - support + 0.5));
        const xmax = Math.min(inputSize, Math.trunc(center + support + 0.5));
        const weights = [];
        let sum = 0;
        for (let x = xmin; x < xmax; x++) { const w = filter((x - center + 0.5) / filterscale, type); weights.push(w); sum += w; }
        result.push({xmin, weights: weights.map(w => {
            const value = sum ? w / sum : w;
            return integer ? Math.trunc(value * 4194304 + (value < 0 ? -0.5 : 0.5)) : value;
        })});
    }
    return result;
}

// Pillow's separable filters quantize coefficients to 22 bits and clip each pass.
export function resize(im, width, height, type = 'BICUBIC') {
    const extentWidth = im.width, extentHeight = im.height;
    if (im.raster) {
        im = im.raster;
        if (width === extentWidth && height === extentHeight) return resize(im, im.width, im.height, type);
        if (extentWidth > im.width || extentHeight > im.height) throw new Error("box can't exceed original image size");
    }
    const withData = (data, filtered = false) => {
        const out = image(width, height, data, im.mode, im.palette);
        if (im.bigEndian) out.bigEndian = true;
        if (im.mode === 'P' || im.mode === 'PA') {
            if (im.transparency) out.transparency = im.transparency;
            // Pillow keeps the PA palette metadata on a filtered resize but
            // does not install it in the resized image's pixel palette.
            if (im.paletteActive === false || (im.mode === 'PA' && filtered)) out.paletteActive = false;
        }
        return out;
    };
    if (im.width === width && im.height === height && extentWidth === width && extentHeight === height) {
        return withData(im.data.slice());
    }
    const c = channels(im);
    const ArrayType = {I:Int32Array,I16:Uint16Array,F:Float32Array}[im.mode] || Uint8Array;
    if (im.mode === 'P' || im.mode === '1') type = 'NEAREST';
    if (type === 'NEAREST') {
        const out = withData(new ArrayType(width * height * c));
        const stepX = extentWidth / width, stepY = extentHeight / height;
        const columns = new Uint32Array(width);
        // Pillow's affine resize increments the binary64 coordinate on
        // each axis. Recomputing a rational center changes which side
        // of an exact source-pixel boundary is sampled.
        for (let x = 0, at = stepX * .5; x < width; x++, at += stepX) {
            columns[x] = Math.min(im.width - 1, Math.floor(at)) * c;
        }
        for (let y = 0, at = stepY * .5; y < height; y++, at += stepY) {
            const row = Math.min(im.height - 1, Math.floor(at)) * im.width * c;
            for (let x = 0; x < width; x++) {
                const src = row + columns[x];
                out.data.set(im.data.subarray(src, src + c), (y * width + x) * c);
            }
        }
        return out;
    }
    const hasAlpha = im.mode === 'RGBA' || im.mode === 'LA';
    let data = im.data;
    // Pillow's 16-bit filter reads and writes little-endian pairs even when
    // the image is I;16B. Nearest-neighbor instead copies the bytes unchanged.
    const swap16 = value => (value >>> 8) | ((value & 255) << 8);
    if (im.bigEndian) data = data.map(swap16);
    if (hasAlpha) {
        data = data.slice();
        for (let i = 0; i < data.length; i += c) for (let k = 0; k < c - 1; k++) {
            const t = data[i + k] * data[i + c - 1] + 128;
            data[i + k] = ((t >>> 8) + t) >>> 8;
        }
    }
    const pass = (src, sw, sh, dw, dh, horizontal) => {
        const isI = im.mode === 'I' || im.mode === 'I16', isF = im.mode === 'F';
        const weights = coefficients(horizontal ? sw : sh, horizontal ? dw : dh, type,
            !isI && !isF, horizontal ? extentWidth : extentHeight);
        const out = new ArrayType(dw * dh * c);
        for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
            const {xmin, weights: ws} = weights[horizontal ? x : y];
            for (let k = 0; k < c; k++) {
                let sum = isI || isF ? 0 : 2097152;
                for (let n = 0; n < ws.length; n++) sum += src[((horizontal ? y : xmin + n) * sw + (horizontal ? xmin + n : x)) * c + k] * ws[n];
                const index = (y * dw + x) * c + k;
                if (isI) {
                    const rounded = Math.trunc(sum + (sum < 0 ? -0.5 : 0.5));
                    // Pillow writes I16 as two separately clipped bytes.
                    // The native x86 signed conversion returns INT_MIN on overflow.
                    out[index] = im.mode === 'I16' ? clamp(rounded % 256) + 256 * clamp(rounded >> 8) :
                        rounded < -2147483648 || rounded > 2147483647 ? -2147483648 : rounded;
                } else out[index] = isF ? sum : clamp(Math.floor(sum / 4194304));
            }
        }
        return out;
    };
    if (width !== im.width || extentWidth !== im.width) data = pass(data, im.width, im.height, width, im.height, true);
    if (height !== im.height || extentHeight !== im.height) data = pass(data, width, im.height, width, height, false);
    if (im.bigEndian) data = data.map(swap16);
    if (hasAlpha) for (let i = 0; i < data.length; i += c) {
        const a = data[i + c - 1];
        if (a && a !== 255) for (let k = 0; k < c - 1; k++) data[i + k] = Math.min(255, Math.floor(255 * data[i + k] / a));
    }
    return withData(data, true);
}

const read32 = (bytes, p) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(p);
const concat = arrays => { const out = new Uint8Array(arrays.reduce((n, a) => n + a.length, 0)); let p = 0; for (const a of arrays) { out.set(a, p); p += a.length; } return out; };
export function crc32(bytes) {
    let crc = 0xffffffff;
    for (const b of bytes) { crc ^= b; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0); }
    return (crc ^ 0xffffffff) >>> 0;
}
async function streamTransform(bytes, ctor) {
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new ctor('deflate'))).arrayBuffer());
}
export async function decodePNG(bytes) {
    let width, height, depth, color, interlace, palette, transparency;
    const idat = [];
    for (let p = 8; p + 12 <= bytes.length;) {
        const len = read32(bytes, p), type = String.fromCharCode(...bytes.subarray(p + 4, p + 8));
        const data = bytes.subarray(p + 8, p + 8 + len);
        if (p + len + 12 > bytes.length) throw new Error('image file is truncated');
        if (!idat.length && type !== 'IDAT' && crc32(bytes.subarray(p + 4, p + 8 + len)) !== read32(bytes, p + 8 + len)) throw new Error(`broken PNG file (bad header checksum in b'${type}')`);
        if (type === 'IHDR') { width = read32(data, 0); height = read32(data, 4); depth = data[8]; color = data[9]; interlace = data[12]; }
        if (type === 'PLTE') palette = data.slice();
        if (type === 'tRNS') transparency = data.slice();
        if (type === 'IDAT') idat.push(data);
        p += len + 12;
        if (type === 'IEND') break;
    }
    if (!width || !height) throw new Error('cannot identify image file');
    const count = ({0: 1, 2: 3, 3: 1, 4: 2, 6: 4})[color];
    if (!count || ![1, 2, 4, 8, 16].includes(depth)) throw new Error('unknown PNG mode');
    const mode = ({0: depth === 1 ? '1' : depth === 16 ? 'I' : 'L', 2: 'RGB', 3: 'P', 4: 'LA', 6: 'RGBA'})[color];
    const result = image(width, height, depth === 16 && color === 0 ? new Int32Array(width * height) : new Uint8Array(width * height * count), mode, palette);
    result.transparency = transparency;
    const raw = await streamTransform(concat(idat), DecompressionStream);
    const passes = interlace ? [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]] : [[0, 0, 1, 1]];
    let p = 0;
    for (const [sx, sy, dx, dy] of passes) {
        const pw = Math.ceil((width - sx) / dx), ph = Math.ceil((height - sy) / dy);
        if (pw <= 0 || ph <= 0) continue;
        const stride = Math.ceil(pw * count * depth / 8), bpp = Math.max(1, Math.ceil(count * depth / 8));
        let prev = new Uint8Array(stride);
        for (let yy = 0; yy < ph; yy++) {
            const ft = raw[p++], row = new Uint8Array(stride);
            if (ft > 4 || p + stride > raw.length) throw new Error('image file is truncated');
            for (let i = 0; i < stride; i++) {
                const a = i >= bpp ? row[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
                let predict = 0;
                if (ft === 1) predict = a;
                if (ft === 2) predict = b;
                if (ft === 3) predict = Math.floor((a + b) / 2);
                if (ft === 4) { const z = a + b - c, pa = Math.abs(z - a), pb = Math.abs(z - b), pc = Math.abs(z - c); predict = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
                row[i] = raw[p++] + predict;
            }
            for (let xx = 0; xx < pw; xx++) for (let k = 0; k < count; k++) {
                const s = xx * count + k;
                let value;
                if (depth === 16) value = color === 0 ? row[s * 2] * 256 + row[s * 2 + 1] : row[s * 2];
                else if (depth === 8) value = row[s];
                else { value = (row[Math.floor(s * depth / 8)] >> (8 - depth - (s * depth % 8))) & ((1 << depth) - 1); if (color === 0) value *= 255 / ((1 << depth) - 1); }
                result.data[((sy + yy * dy) * width + sx + xx * dx) * count + k] = value;
            }
            prev = row;
        }
    }
    return result;
}
export async function encodePNG(im) {
    im = convertRGB(im);
    const raw = pillowRows(im.data, im.width, im.height);
    const maxBlock = Math.max(65536, im.width * 4);
    const compressed = await compressPillowRows(raw, im.width * 3 + 1, maxBlock);
    const chunk = (type, data) => {
        const out = new Uint8Array(12 + data.length), view = new DataView(out.buffer);
        view.setUint32(0, data.length); out.set(new TextEncoder().encode(type), 4); out.set(data, 8); view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
        return out;
    };
    const ihdr = new Uint8Array(13), view = new DataView(ihdr.buffer);
    view.setUint32(0, im.width); view.setUint32(4, im.height); ihdr[8] = 8; ihdr[9] = 2;
    const chunks = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr)];
    for (let i = 0; i < compressed.length; i += maxBlock) chunks.push(chunk('IDAT', compressed.subarray(i, i + maxBlock)));
    chunks.push(chunk('IEND', new Uint8Array()));
    return concat(chunks);
}
export function encodeJPEG(im) {
    const {width, height, data} = convertRGB(im);
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
        rgba[j] = data[i]; rgba[j + 1] = data[i + 1]; rgba[j + 2] = data[i + 2]; rgba[j + 3] = 255;
    }
    return encodeJpeg({width, height, data: rgba}, 75);
}
export function encodeTIFF(im) {
    const {width, height, data} = convertRGB(im);
    // Default Pillow RGB TIFF is little-endian, unpacked and written in one strip.
    const entries = [[256, 4, 1, width], [257, 4, 1, height], [258, 3, 3, 134],
        [259, 3, 1, 1], [262, 3, 1, 2], [273, 4, 1, 140], [277, 3, 1, 3],
        [278, 4, 1, height], [279, 4, 1, data.length], [284, 3, 1, 1]];
    const bytes = new Uint8Array(140 + data.length), view = new DataView(bytes.buffer);
    bytes.set([73, 73, 42, 0, 8, 0, 0, 0]);
    view.setUint16(8, entries.length, true);
    entries.forEach(([tag, type, count, value], i) => {
        const offset = 10 + i * 12;
        view.setUint16(offset, tag, true);
        view.setUint16(offset + 2, type, true);
        view.setUint32(offset + 4, count, true);
        if (type === 3 && count === 1) view.setUint16(offset + 8, value, true);
        else view.setUint32(offset + 8, value, true);
    });
    bytes.set([8, 0, 8, 0, 8, 0], 134);
    bytes.set(data, 140);
    return bytes;
}

const dibHeaders = [12,40,52,56,64,108,124];
const bmpBitfields = {
    16: [[0xf800,0x7e0,0x1f], [0x7c00,0x3e0,0x1f]],
    24: [[0xff0000,0xff00,0xff]],
    32: [
        [0xff0000,0xff00,0xff,0],
        [0xff000000,0xff0000,0xff00,0],
        [0xff000000,0xff0000,0xff00,0xff],
        [0xff,0xff00,0xff0000,0xff000000],
        [0xff0000,0xff00,0xff,0xff000000],
        [0xff000000,0xff00,0xff,0xff0000],
        [0,0,0,0],
    ],
};
// Pillow rejects bitmaps above twice its standard decompression-bomb threshold.
const maxDibPixels = 2 * Math.floor(2 ** 30 / 12);
export function isDIB(bytes) {
    return bytes.length >= 4 && dibHeaders.includes(new DataView(bytes.buffer,bytes.byteOffset,4).getUint32(0,true));
}

export function dibInfo(bytes) {
    if (!isDIB(bytes)) throw new Error('Unsupported DIB header');
    const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const header = view.getUint32(0,true), core = header===12;
    if (header>bytes.length) throw new Error('image file is truncated');
    const width = core?view.getUint16(4,true):view.getInt32(4,true);
    const signedHeight = core?view.getUint16(6,true):view.getInt32(8,true);
    const depth = view.getUint16(core?10:14,true), compression = core?0:view.getUint32(16,true);
    const colors = depth<=8 ? (core?0:view.getUint32(32,true)) || 2**depth : 0;
    const raster = header+(header===40 && compression===3?12:0)+colors*(core?3:4);
    if (raster>bytes.length || width<1 || signedHeight===0) throw new Error('invalid DIB image');
    return {core,width,signedHeight,depth,compression,raster};
}

export function decodeDIB(bytes,rasterHeight,limit=bytes.length,options) {
    const {core,width,signedHeight,raster,depth,compression} = dibInfo(bytes);
    const height = rasterHeight ?? Math.abs(signedHeight);
    if (limit<raster || limit>bytes.length) throw new Error('image file is truncated');
    if (![1,4,8,16,24,32].includes(depth) || height<1 || width*height>maxDibPixels)
        throw new Error('unsupported DIB dimensions or depth');
    if (compression!==1 && compression!==2 && Math.ceil(width*depth/32)*4*height>limit-raster)
        throw new Error('image file is truncated');
    const bmp = new Uint8Array(14+limit), view = new DataView(bmp.buffer);
    bmp.set([66,77]);
    view.setUint32(2,bmp.length,true);
    view.setUint32(10,14+raster,true);
    bmp.set(bytes.subarray(0,limit),14);
    if (rasterHeight!==undefined) {
        if (core) view.setUint16(20,rasterHeight,true);
        else view.setInt32(22,signedHeight<0?-rasterHeight:rasterHeight,true);
    }
    return decodeBMP(bmp,options);
}

function decodeBmpRle(bytes, input, result, packed, topDown) {
    const {width, height, data, mode} = result;
    const pixels = width * height;
    let cursor = 0, column = 0;
    const write = value => {
        if (cursor < pixels) {
            const row = Math.floor(cursor / width);
            const y = topDown ? row : height - 1 - row;
            data[y * width + cursor % width] = value;
        }
        cursor++;
    };
    while (cursor < pixels && input + 1 < bytes.length) {
        const run = bytes[input++], command = bytes[input++];
        if (run) {
            const remaining = Math.min(run, Math.max(0, width - column));
            for (let i = 0; i < remaining; i++)
                write(packed ? (command >>> (i % 2 ? 0 : 4)) & 15 : command);
            column += remaining;
        } else if (command === 0) {
            cursor += (width - cursor % width) % width;
            column = 0;
        } else if (command === 1) {
            break;
        } else if (command === 2) {
            // Pillow 12.1 discards the first pair and uses the next bytes.
            if (input + 2 > bytes.length) break;
            input += 2;
            if (input + 2 > bytes.length)
                throw new PillowRasterError(`not enough values to unpack (expected 2, got ${bytes.length - input})`, 'ValueError');
            cursor += bytes[input++] + width * bytes[input++];
            column = cursor % width;
        } else {
            // Odd RLE4 literals consume only their complete pairs.
            const count = packed ? command >>> 1 : command;
            const available = Math.min(count, bytes.length - input);
            for (let i = 0; i < available; i++) {
                const value = bytes[input++];
                if (packed) { write(value >>> 4); write(value & 15); }
                else write(value);
            }
            if (available < count) break;
            column += command;
            input += input % 2;
        }
    }
    if (mode !== 'L' && mode !== 'P')
        throw new PillowRasterError('unknown raw mode for given image mode', 'ValueError');
    if (cursor < pixels) throw new PillowRasterError('not enough image data', 'ValueError');
    return result;
}

export function decodeBMP(bytes,{rawAlpha=false}={}) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), offset = v.getUint32(10, true), header = v.getUint32(14, true);
    if (header !== 12 && ![40, 52, 56, 64, 108, 124].includes(header)) throw new Error(`Unsupported BMP header type (${header})`);
    const width = header === 12 ? v.getUint16(18, true) : v.getInt32(18, true), signedH = header === 12 ? v.getUint16(20, true) : v.getInt32(22, true), height = Math.abs(signedH);
    const bits = v.getUint16(header === 12 ? 24 : 28, true), compression = header === 12 ? 0 : v.getUint32(30, true);
    if (![1, 4, 8, 16, 24, 32].includes(bits)) throw new Error(`Unsupported BMP pixel depth (${bits})`);
    if (![0, 1, 2, 3].includes(compression)) throw new Error(`Unsupported BMP compression (${compression})`);
    const padding = header === 12 ? 3 : 4, colors = bits <= 8 ? (header === 12 ? 0 : v.getUint32(46, true)) || 2 ** bits : 0;
    const pal = colors ? bytes.subarray(14 + header, 14 + header + colors * padding) : null;
    const gray = pal && Array.from({length: colors}, (_, i) => { const val = colors === 2 ? i * 255 : i; return pal[i * padding] === val && pal[i * padding + 1] === val && pal[i * padding + 2] === val; }).every(Boolean);
    let mode = pal ? gray ? colors === 2 ? '1' : 'L' : 'P' : 'RGB';
    const palette = pal && new Uint8Array(colors * 3);
    if (pal) for (let i = 0; i < colors; i++) palette.set([pal[i * padding + 2], pal[i * padding + 1], pal[i * padding]], i * 3);
    let masks = bits === 16 ? [0x7c00, 0x3e0, 0x1f] : [0xff0000, 0xff00, 0xff];
    if (bits === 32 && compression === 0 && rawAlpha) {
        mode = 'RGBA';
        masks.push(0xff000000);
    }
    if (compression === 3) {
        masks = [v.getUint32(54, true), v.getUint32(58, true), v.getUint32(62, true)];
        if (bits === 32) masks.push(header >= 56 ? v.getUint32(66, true) : 0);
        const supported = bmpBitfields[bits] ?? [];
        if (!supported.some(ms => ms.every((m, i) => m === masks[i]))) throw new Error('Unsupported BMP bitfields layout');
        if (bits === 32 && (masks[3] || masks.every(m => m === 0))) { mode = 'RGBA'; if (masks.every(m => m === 0)) masks = [0xff0000,0xff00,0xff,0xff000000]; }
    }
    const c = pal ? 1 : mode === 'RGBA' ? 4 : 3;
    const result = image(width, height, new Uint8Array(width * height * c), mode, palette);
    if (compression === 1 || compression === 2)
        return decodeBmpRle(bytes, offset, result, compression === 2, signedH < 0);
    const stride = Math.ceil(width * bits / 32) * 4;
    if (offset + stride * height > bytes.length) throw new Error('image file is truncated');
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const row = offset + (signedH < 0 ? y : height - 1 - y) * stride;
        if (pal) {
            const value = (bytes[row + Math.floor(x * bits / 8)] >>> (8 - bits - (x * bits % 8))) & ((1 << bits) - 1);
            result.data[y * width + x] = mode === '1' ? value * 255 : value;
        } else {
            const p = row + x * bits / 8;
            const pixel = bits === 16 ? v.getUint16(p, true) : bits === 32 ? v.getUint32(p, true) : bytes[p] | bytes[p + 1] << 8 | bytes[p + 2] << 16;
            for (let k = 0; k < c; k++) {
                const mask = masks[k] >>> 0;
                let shift = 0; while (shift < 32 && !((mask >>> shift) & 1)) shift++;
                result.data[(y * width + x) * c + k] = mask ? Math.floor(((pixel & mask) >>> shift) * 255 / (mask >>> shift)) : 0;
            }
        }
    }
    return result;
}
export function encodeBMP(im) {
    const stride = Math.ceil(im.width * 3 / 4) * 4, out = new Uint8Array(54 + stride * im.height), v = new DataView(out.buffer);
    out.set([66, 77]); v.setUint32(2, out.length, true); v.setUint32(10, 54, true); v.setUint32(14, 40, true); v.setInt32(18, im.width, true); v.setInt32(22, im.height, true); v.setUint16(26, 1, true); v.setUint16(28, 24, true); v.setUint32(34, stride * im.height, true); v.setUint32(38, 3780, true); v.setUint32(42, 3780, true);
    for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
        const p = (y * im.width + x) * 3, q = 54 + (im.height - 1 - y) * stride + x * 3;
        out.set([im.data[p + 2], im.data[p + 1], im.data[p]], q);
    }
    return out;
}
export function decodeGIF(bytes) {
    const badHeader = () => new Error('cannot identify image file');
    if (bytes.length < 13) throw badHeader();
    let p = 6;
    const word = () => { const n = bytes[p] + bytes[p + 1] * 256; p += 2; return n; };
    const width = word(), height = word(), flags = bytes[p++]; p += 2;
    const paletteAt = n => {
        if (p + n * 3 > bytes.length) throw badHeader();
        const pal = bytes.slice(p, p + n * 3); p += n * 3; return pal;
    };
    let palette = flags & 128 ? paletteAt(2 ** ((flags & 7) + 1)) : null;
    const blocks = () => { const parts = []; let n; while ((n = bytes[p++])) { if (p + n > bytes.length) throw new Error('image file is truncated'); parts.push(bytes.slice(p, p + n)); p += n; } return concat(parts); };
    while (p < bytes.length) {
        const mark = bytes[p++];
        if (mark === 0x21) { p++; blocks(); continue; }
        if (mark === 0x3b) break;
        if (mark !== 0x2c || p + 10 > bytes.length) throw badHeader();
        const left = word(), top = word(), w = word(), h = word(), f = bytes[p++];
        if (f & 128) palette = paletteAt(2 ** ((f & 7) + 1));
        if (p === bytes.length) throw badHeader();
        const min = bytes[p++];
        // The Pillow decoder consumes an image-data block only if its whole
        // payload is present, and can finish a raster before a later bad block.
        // Keep the file offset of each payload for its short-read diagnostic.
        const payloads = [], offsets = [];
        while (p < bytes.length) {
            const n = bytes[p];
            if (p + 1 + n > bytes.length) break;
            if (n) {
                offsets.push(p + 1);
                payloads.push(bytes.subarray(p + 1, p + 1 + n));
            }
            p += 1 + n;
        }
        const rows = [];
        if (f & 64) for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let y = start; y < h; y += step) rows.push(y);
        else for (let y = 0; y < h; y++) rows.push(y);
        const needsPalette = palette && palette.some((v, i) => v !== Math.floor(i / 3));
        const out = image(width, height, new Uint8Array(width * height), needsPalette ? 'P' : 'L', needsPalette ? palette : null);
        let pixel = 0;
        const stop = decodeIndices(concat(payloads), min, value => {
            const x = left + pixel % w, y = top + rows[Math.floor(pixel / w)];
            if (x < width && y < height) out.data[y * width + x] = value;
            pixel++;
        }, w * h, () => new PillowRasterError('broken data stream when reading image file'), {allowShort:true});
        if (stop) {
            let consumed = p;
            if (stop.reason === 'end') {
                let remaining = stop.bytesRead;
                for (const [i, payload] of payloads.entries()) {
                    if (remaining <= payload.length) { consumed = offsets[i] + remaining; break; }
                    remaining -= payload.length;
                }
            }
            throw new PillowRasterError(`image file is truncated (${bytes.length - consumed} bytes not processed)`);
        }
        return out; // Pillow Image.open uses frame zero; no animation is advanced.
    }
    throw new Error('cannot identify image file');
}

export async function open(bytes, filename = '', embeddedDepth = 0) {
    if (bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 2 && bytes[3] === 0) {
        // An uncompressed truecolor TGA can have the same first four bytes.
        const cursor = decodeCUR(bytes);
        if (cursor) return cursor;
    }
    if (bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0) {
        const decoded = await decodeICO(bytes);
        return {...image(decoded.width,decoded.height,decoded.data,decoded.mode,decoded.palette), ...decoded};
    }
    if (bytes[0] === 105 && bytes[1] === 99 && bytes[2] === 110 && bytes[3] === 115) {
        const {width, height, mode, data, palette, transparency} = await decodeICNS(bytes);
        const decoded = image(width, height, data, mode, palette);
        if (transparency) decoded.transparency = transparency;
        return decoded;
    }
    if (bytes[0] === 1 && bytes[1] === 218) {
        const {width, height, mode, data} = decodeSGI(bytes);
        return image(width, height, data, mode);
    }
    if (bytes[0] === 137 && bytes[1] === 80) return decodePNG(bytes);
    if (isEPS(bytes)) return decodeEPS(bytes, filename);
    if (bytes[0] === 66 && bytes[1] === 77) return decodeBMP(bytes);
    if (bytes[0] === 71 && bytes[1] === 73 && bytes[2] === 70) return decodeGIF(bytes);
    if (isXBM(bytes)) {
        const {width, height, mode, data, hotspot} = decodeXBM(bytes, filename);
        const result = image(width, height, data, mode);
        if (hotspot) result.hotspot = hotspot;
        return result;
    }
    if (isDIB(bytes)) return decodeDIB(bytes);
    if (isJPEG2000(bytes)) {
        const {width, height, mode, data, palette, transparency} = await decodeJP2(bytes);
        const decoded = image(width, height, data, mode, palette);
        if (transparency) decoded.transparency = transparency;
        return decoded;
    }
    let decoded;
    if (bytes[0] === 255 && bytes[1] === 216) decoded = await openPillowJpeg(bytes, filename);
    else if (bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70 &&
             bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80)
        decoded = await decodeWebP(bytes);
    else if (bytes[0] === 113 && bytes[1] === 111 && bytes[2] === 105 && bytes[3] === 102) decoded = decodeQOI(bytes);
    else if (bytes[0] === 68 && bytes[1] === 68 && bytes[2] === 83 && bytes[3] === 32) decoded = await decodeDDS(bytes);
    else if (isAVIF(bytes)) decoded = await decodeAVIF(bytes);
    else if (isDCX(bytes)) decoded = decodeDCX(bytes, filename);
    else if (isPCX(bytes)) decoded = decodePCX(bytes, filename);
    else if (isIPTC(bytes)) {
        if (embeddedDepth === 16) throw new Error('too many nested IPTC images');
        return decodeIPTC(bytes, filename, data => open(data, '', embeddedDepth + 1));
    }
    else if (isNetpbm(bytes)) decoded = decodeNetpbm(bytes, filename);
    else if (isFITS(bytes)) decoded = decodeFITS(bytes, filename);
    else if (isFLIC(bytes)) decoded = decodeFLIC(bytes, filename);
    else if (isBLP(bytes)) decoded = await decodeBLP(bytes, filename, convertRGB);
    else if (isMSP(bytes)) decoded = decodeMSP(bytes, filename);
    else if (isFTEX(bytes)) decoded = decodeFTEX(bytes, filename);
    else if (isPixar(bytes)) decoded = decodePixar(bytes, filename);
    else if (isXVThumb(bytes)) decoded = decodeXVThumb(bytes, filename);
    else if (isMcIDAS(bytes)) decoded = decodeMcIDAS(bytes, filename);
    else if (isSunRaster(bytes)) decoded = decodeSunRaster(bytes, filename);
    else if (isPSD(bytes)) decoded = decodePSD(bytes, filename);
    else if (isXPM(bytes)) decoded = decodeXPM(bytes, filename);
    else if (isTIFF(bytes)) decoded = await decodeTIFF(bytes, filename);
    else if (isTGA(bytes)) decoded = decodeTGA(bytes);
    else if (isIM(bytes)) decoded = decodeIM(bytes, filename);
    else if (isGBR(bytes)) decoded = decodeGBR(bytes, filename);
    else if (isPCD(bytes)) decoded = decodePCD(bytes, filename);
    else decoded = tryDecodeIMT(bytes) ?? tryDecodeSpider(bytes, filename);
    if (!decoded) throw new Error(`cannot identify image file '${filename}'`);
    const {width, height, mode, data, palette} = decoded;
    if (mode === 'LAB') await prepareLab();
    const result = image(width, height, data, mode, palette);
    if (decoded.bigEndian) result.bigEndian = true;
    return result;
}
