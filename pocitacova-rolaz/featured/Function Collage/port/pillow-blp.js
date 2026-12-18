import {decodeBCBlocks} from './pillow-dds.js';
import {openPillowJpeg} from './pillow-jpeg.js';
import {PillowRasterError} from './pillow-errors.js';

const paletteLength = 256 * 4;
const maxPixels = 64 * 1024 * 1024;
const blockKinds = new Map([[0, 1], [1, 2], [7, 3]]);
const shift565 = code => [(code >>> 11) << 3, ((code >>> 5) & 63) << 2, (code & 31) << 3, 255];

export function isBLP(bytes) {
    return bytes[0] === 66 && bytes[1] === 76 && bytes[2] === 80 && (bytes[3] === 49 || bytes[3] === 50);
}

function rasterBytes(data, length) {
    if (data.length < length) throw new PillowRasterError('not enough image data', 'ValueError');
    return data.subarray(0, length);
}

function rgbWithoutAlpha(data) {
    const result = new Uint8Array(data.length / 4 * 3);
    for (let src = 0, dest = 0; src < data.length; src += 4, dest += 3)
        result.set(data.subarray(src, src + 3), dest);
    return result;
}

async function decodeSplitJpeg(header, body, filename, pixels, channels, convertRGB) {
    const bytes = new Uint8Array(header.length + body.length);
    bytes.set(header);
    bytes.set(body, header.length);
    if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255)
        throw new PillowRasterError('not a JPEG file', 'SyntaxError');
    let decoded;
    try {
        decoded = await openPillowJpeg(bytes, filename);
    } catch (error) {
        if (error instanceof PillowRasterError) throw error;
        if (error.message === 'Truncated File Read') throw new PillowRasterError(error.message);
        throw new PillowRasterError('not identified by this driver', 'SyntaxError');
    }
    const rgb = rasterBytes(convertRGB(decoded).data, pixels * 3);
    const data = new Uint8Array(pixels * channels);
    for (let src = 0, dest = 0; src < rgb.length; src += 3, dest += channels) {
        data[dest] = rgb[src + 2];
        data[dest + 1] = rgb[src + 1];
        data[dest + 2] = rgb[src];
        if (channels === 4) data[dest + 3] = 255;
    }
    return data;
}

export async function decodeBLP(bytes, filename, convertRGB) {
    const first = bytes[3] === 49;
    const table = first ? 28 : 20;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const uint = at => view.getUint32(at, true);
    const int = at => view.getInt32(at, true);
    const unidentified = () => new Error(`cannot identify image file '${filename}'`);
    if (bytes.length < (first ? 24 : 20)) throw unidentified();
    const width = uint(12), height = uint(16), pixels = width * height;
    if (!pixels) throw unidentified();
    if (pixels > maxPixels) throw new Error('BLP image exceeds the maximum pixel count');
    const compression = int(4), encoding = first ? int(20) : view.getInt8(8);
    const channels = (first ? uint(8) : view.getInt8(9)) ? 4 : 3;
    const mode = channels === 4 ? 'RGBA' : 'RGB';
    let position = table;
    function read(count) {
        if (!count) return bytes.subarray(0, 0);
        const start = position;
        position += count;
        if (position > bytes.length) throw new PillowRasterError('Truncated File Read');
        return bytes.subarray(start, position);
    }
    read(128);
    const offset = uint(table), length = uint(table + 64);
    const unsupported = message => new PillowRasterError(message, 'BLPFormatError');

    if (first && compression === 0) {
        const sizeOffset = position;
        read(4);
        const header = read(uint(sizeOffset));
        position = Math.max(position, offset);
        const data = await decodeSplitJpeg(header, read(length), filename, pixels, channels, convertRGB);
        return {width, height, mode, data};
    }
    if (first && compression !== 1) throw unsupported(`Unsupported BLP compression ${encoding}`);
    if (first && encoding !== 4 && encoding !== 5) throw unsupported(`Unsupported BLP encoding ${encoding}`);
    const palette = read(paletteLength);
    // BLP1 consumes palette indices immediately after the palette.
    if (!first) position = offset;
    if (compression !== 1) throw unsupported(`Unknown BLP compression ${compression}`);
    if (first || encoding === 1) {
        const indices = rasterBytes(read(length), pixels);
        const data = new Uint8Array(pixels * channels);
        for (let i = 0, dest = 0; i < pixels; i++, dest += channels) {
            const src = indices[i] * 4;
            data[dest] = palette[src + 2];
            data[dest + 1] = palette[src + 1];
            data[dest + 2] = palette[src];
            if (channels === 4) data[dest + 3] = palette[src + 3];
        }
        return {width, height, mode, data};
    }
    if (encoding !== 2) throw unsupported(`Unknown BLP encoding ${encoding}`);
    const alphaEncoding = view.getInt8(10), kind = blockKinds.get(alphaEncoding);
    if (!kind) throw unsupported(`Unsupported alpha encoding ${alphaEncoding}`);
    const paddedWidth = Math.ceil(width / 4) * 4, paddedHeight = Math.ceil(height / 4) * 4;
    const payload = read(paddedWidth * paddedHeight * (kind === 1 ? 0.5 : 1));
    // Pillow feeds the padded block rows straight to its raw decoder.
    const rgbBlocks = kind === 1 && channels === 3;
    const rows = Math.ceil(pixels * channels / (paddedWidth * (rgbBlocks ? 3 : 4)));
    const blocks = decodeBCBlocks(payload, 0, paddedWidth, rows, kind, false, shift565);
    const data = rgbBlocks ? rgbWithoutAlpha(blocks.data) : blocks.data;
    return {width, height, mode, data: rasterBytes(data, pixels * channels)};
}
