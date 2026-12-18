import {byteLiteral, PillowRasterError} from './pillow-errors.js';

const unidentified = filename => new Error(`cannot identify image file '${filename}'`);
const maxPixels = 64 * 1024 * 1024;
const xvPalette = new Uint8Array(768);
for (let index = 0; index < 256; index++) {
    xvPalette[3 * index] = Math.floor((index >> 5) * 255 / 7);
    xvPalette[3 * index + 1] = Math.floor(((index >> 2) & 7) * 255 / 7);
    xvPalette[3 * index + 2] = (index & 3) * 85;
}

export function isXVThumb(bytes) {
    return bytes[0] === 80 && bytes[1] === 55 && bytes[2] === 32 &&
        bytes[3] === 51 && bytes[4] === 51 && bytes[5] === 50;
}

function nextLine(bytes, offset) {
    const end = bytes.indexOf(10, offset);
    return end < 0 ? bytes.length : end + 1;
}

export function decodeXVThumb(bytes, filename) {
    let start = nextLine(bytes, 6);
    while (bytes[start] === 35) start = nextLine(bytes, start);
    if (start === bytes.length) throw unidentified(filename);
    const offset = nextLine(bytes, start);
    const line = Array.from(bytes.subarray(start, offset), byte => String.fromCharCode(byte)).join('');
    const fields = line.match(/[^\x09-\x0d ]+/g) ?? [];
    if (fields.length < 2) throw new Error(`not enough values to unpack (expected 2, got ${fields.length})`);
    const [width, height] = fields.slice(0, 2).map(field => {
        if (!/^[+-]?\d(?:_?\d)*$/.test(field)) {
            throw new Error(`invalid literal for int() with base 10: ${byteLiteral(field)}`);
        }
        return Number(field.replaceAll('_', ''));
    });
    if (width <= 0 || height <= 0) throw unidentified(filename);
    const pixels = width * height;
    if (pixels > maxPixels) throw new Error('XV thumbnail exceeds the maximum pixel count');
    if (bytes.length - offset < pixels) throw new PillowRasterError('buffer is not large enough', 'ValueError');
    return {width, height, mode: 'P', data: bytes.slice(offset, offset + pixels), palette: xvPalette.slice()};
}

export function isMcIDAS(bytes) {
    return bytes.length >= 8 && bytes[7] === 4 && bytes.subarray(0, 7).every(byte => byte === 0);
}

export function decodeMcIDAS(bytes, filename) {
    if (bytes.length < 256) throw unidentified(filename);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getInt32(36), height = view.getInt32(32), depth = view.getInt32(40);
    if (width <= 0 || height <= 0 || ![1, 2, 4].includes(depth)) throw unidentified(filename);
    if (width * height > maxPixels) throw new Error('McIDAS image exceeds the maximum pixel count');
    const prefix = view.getInt32(56), bands = view.getInt32(52);
    const offset = view.getInt32(132) + prefix;
    const rowBytes = width * depth;
    const declaredStride = prefix + rowBytes * bands;
    if (offset < 0) {
        if (depth < 4) throw new PillowRasterError('Tile offset cannot be negative', 'ValueError');
        throw new PillowRasterError('[Errno 22] Invalid argument');
    }

    // Narrow grayscale modes can map the file directly. The signed 32-bit
    // mode always uses Pillow's row decoder, which requires a full stride.
    const mapped = depth < 4 && offset + height * declaredStride <= bytes.length;
    const stride = mapped && declaredStride < 0 ? rowBytes : declaredStride || rowBytes;
    const end = offset + (height - 1) * stride + rowBytes;
    if (!mapped && stride < rowBytes) throw new PillowRasterError('codec configuration error when reading image file');
    if (end > bytes.length) {
        if (mapped) throw new PillowRasterError('buffer is not large enough', 'ValueError');
        const remaining = Math.max(0, bytes.length - offset);
        const partialRow = remaining % stride;
        const unprocessed = partialRow < rowBytes ? partialRow : partialRow - rowBytes;
        throw new PillowRasterError(`image file is truncated (${unprocessed} bytes not processed)`);
    }

    const data = depth === 1 ? new Uint8Array(width * height)
        : depth === 2 ? new Uint16Array(width * height) : new Int32Array(width * height);
    for (let y = 0; y < height; y++) {
        const row = offset + y * stride;
        if (depth === 1) data.set(bytes.subarray(row, row + width), y * width);
        else for (let x = 0; x < width; x++) {
            const sample = row + x * depth;
            data[y * width + x] = depth === 2 ? view.getUint16(sample) : view.getInt32(sample);
        }
    }
    const mode = depth === 1 ? 'L' : depth === 2 ? 'I16' : 'I';
    return {width, height, mode, data, bigEndian: depth === 2};
}
