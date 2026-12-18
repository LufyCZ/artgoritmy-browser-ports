import {convertRGB, decodePNG, encodePNG, resize} from './pillow.js';
import {decodeJP2, isJPEG2000} from './pillow-jp2.js';

const iconEntries = [
    ['ic07', 128], ['ic08', 256], ['ic09', 512], ['ic10', 1024],
    ['ic11', 32], ['ic12', 64], ['ic13', 256], ['ic14', 512],
];

// Pillow ranks nominal size before scale, e.g. ic09 (512@1x) before
// ic14 (256@2x). Modern and legacy resources can occupy the same slot.
const iconSources = [
    [1024, 'ic10'], [512, 'ic09'], [512, 'ic14'], [256, 'ic08'], [256, 'ic13'],
    [128, 'ic07', 'it32', 't8mk'], [64, 'icp6'], [64, 'ic12'],
    [48, null, 'ih32', 'h8mk'], [32, 'icp5', 'il32', 'l8mk'],
    [32, 'ic11'], [16, 'icp4', 'is32', 's8mk'],
];

export async function decodeICNS(bytes) {
    const invalid = () => { throw new Error('invalid ICNS image'); };
    if (bytes.length < 8) invalid();
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(0) !== 0x69636e73) invalid();
    const limit = view.getUint32(4), entries = new Map(), text = new TextDecoder('ascii');
    if (limit > bytes.length) invalid();
    for (let offset = 8; offset < limit;) {
        if (offset + 8 > limit) invalid();
        const type = text.decode(bytes.subarray(offset, offset + 4));
        const size = view.getUint32(offset + 4), end = offset + size;
        if (size < 8 || end > limit) invalid();
        entries.set(type, bytes.subarray(offset + 8, end));
        offset = end;
    }
    for (const [size, embedded, legacy, mask] of iconSources) {
        const raster = entries.get(embedded);
        if (raster) {
            if (raster[0] === 137 && raster[1] === 80) return decodePNG(raster);
            if (!isJPEG2000(raster)) throw new Error('unsupported ICNS subimage');
            const im = await decodeJP2(raster);
            if (im.mode === 'RGBA') return im;
            const rgb = convertRGB(im).data;
            const data = new Uint8Array(im.width * im.height * 4);
            for (let p = 0; p < im.width * im.height; p++) {
                data.set(rgb.subarray(p * 3, p * 3 + 3), p * 4);
                data[p * 4 + 3] = im.mode === 'PA' || im.mode === 'LA' ? im.data[p * 2 + 1] :
                    im.mode === 'P' ? im.transparency?.[im.data[p]] ?? 255 : 255;
            }
            return {width:im.width, height:im.height, mode:'RGBA', data};
        }
        if (entries.has(legacy) || entries.has(mask)) {
            let rgb = entries.get(legacy);
            if (!rgb) invalid();
            if (legacy === 'it32') {
                if (rgb.length < 4 || rgb.subarray(0,4).some(Boolean)) invalid();
                rgb = rgb.subarray(4);
            }
            const alpha = entries.get(mask), count = size * size, bands = alpha ? 4 : 3;
            const data = new Uint8Array(count * bands);
            if (rgb.length === count * 3) {
                for (let i = 0; i < count; i++) data.set(rgb.subarray(i * 3, i * 3 + 3), i * bands);
            } else {
                let src = 0;
                for (let c = 0; c < 3; c++) for (let i = 0; i < count;) {
                    if (src >= rgb.length) invalid();
                    const packet = rgb[src++], repeat = packet >= 128;
                    const n = repeat ? packet - 125 : packet + 1;
                    if (i + n > count || src + (repeat ? 1 : n) > rgb.length) invalid();
                    for (let j = 0; j < n; j++) data[i++ * bands + c] = rgb[src + (repeat ? 0 : j)];
                    src += repeat ? 1 : n;
                }
            }
            if (alpha) {
                if (alpha.length < count) invalid();
                for (let i = 0; i < count; i++) data[i * bands + 3] = alpha[i];
            }
            return {width:size, height:size, mode:alpha ? 'RGBA' : 'RGB', data};
        }
    }
    throw new Error('no supported ICNS subimages');
}

export async function encodeICNS(im) {
    const sizes = new Map();
    const entries = [];
    for (const [type, size] of iconEntries) {
        if (!sizes.has(size)) sizes.set(size, await encodePNG(resize(im, size, size)));
        entries.push({type, png: sizes.get(size)});
    }
    const tableLength = 8 + entries.length * 8;
    const bytes = new Uint8Array(8 + tableLength + entries.reduce((n, e) => n + 8 + e.png.length, 0));
    const view = new DataView(bytes.buffer);
    const text = new TextEncoder();
    function header(offset, type, length) {
        bytes.set(text.encode(type), offset);
        view.setUint32(offset + 4, length);
    }
    header(0, 'icns', bytes.length);
    header(8, 'TOC ', tableLength);
    let payload = 8 + tableLength;
    entries.forEach(({type, png}, i) => {
        header(16 + i * 8, type, png.length + 8);
        header(payload, type, png.length + 8);
        bytes.set(png, payload + 8);
        payload += 8 + png.length;
    });
    return bytes;
}
