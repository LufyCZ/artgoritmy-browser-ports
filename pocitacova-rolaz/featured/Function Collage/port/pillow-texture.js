import {decodeBCBlocks} from './pillow-dds.js';
import {PillowRasterError} from './pillow-errors.js';

const viewOf = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const unidentified = filename => new Error(`cannot identify image file '${filename}'`);
const truncated = remaining => new PillowRasterError(`image file is truncated (${remaining} bytes not processed)`);
const maxPixels = 64 * 1024 * 1024;

export function isFTEX(bytes) {
    return bytes[0] === 70 && bytes[1] === 84 && bytes[2] === 69 && bytes[3] === 88;
}

export function isPixar(bytes) {
    return bytes[0] === 128 && bytes[1] === 232 && bytes[2] === 0 && bytes[3] === 0;
}

function decodePackedRGB(bytes, width, height) {
    const stride = 3 * width;
    if (bytes.length < stride * height) throw truncated(bytes.length % stride);
    return {width, height, mode: 'RGB', data: bytes.slice(0, stride * height)};
}

export function decodeFTEX(bytes, filename) {
    if (bytes.length < 24) throw unidentified(filename);
    const view = viewOf(bytes);
    const width = view.getInt32(8, true), height = view.getInt32(12, true);
    // Pillow's single-format assertion has an empty diagnostic.
    if (view.getInt32(20, true) !== 1) throw new Error('');
    if (bytes.length < 32) throw unidentified(filename);
    const format = view.getInt32(24, true), offset = view.getInt32(28, true);
    if (offset < 0) throw new Error('[Errno 22] Invalid argument');
    const start = offset + 4;
    if (start > bytes.length) throw unidentified(filename);
    const length = view.getInt32(offset, true);
    if (length < -1) throw new Error('read length must be non-negative or -1');
    if (format !== 0 && format !== 1) throw new Error(`Invalid texture compression format: ${format}`);
    if (width <= 0 || height <= 0) throw new Error('seek of closed file');
    if (width * height > maxPixels) throw new Error('FTEX image exceeds the maximum pixel count');

    // Pillow hands the first mip's declared slice to the raster decoder.
    const payload = bytes.subarray(start, length === -1 ? bytes.length : start + length);
    if (format === 1) return decodePackedRGB(payload, width, height);
    const required = Math.ceil(width / 4) * Math.ceil(height / 4) * 8;
    if (payload.length < required) throw truncated(payload.length % 8);
    return decodeBCBlocks(payload, 0, width, height, 1, false);
}

export function decodePixar(bytes, filename) {
    if (bytes.length < 428) throw unidentified(filename);
    const view = viewOf(bytes);
    const width = view.getUint16(418, true), height = view.getUint16(416, true);
    if (!width || !height || view.getUint16(424, true) !== 14 || view.getUint16(426, true) !== 2)
        throw unidentified(filename);
    if (width * height > maxPixels) throw new Error('Pixar image exceeds the maximum pixel count');
    return decodePackedRGB(bytes.subarray(1024), width, height);
}
