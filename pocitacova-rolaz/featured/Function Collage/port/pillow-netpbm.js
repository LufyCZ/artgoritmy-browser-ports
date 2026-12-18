import {byteLiteral, PillowRasterError} from './pillow-errors.js';

const modes = new Map([
    ['P1', '1'], ['P2', 'L'], ['P3', 'RGB'], ['P4', '1'], ['P5', 'L'], ['P6', 'RGB'],
    ['Pf', 'F'], ['P0CMYK', 'CMYK'], ['PyCMYK', 'CMYK'], ['PyRGBA', 'RGBA'], ['PyP', 'P'],
]);
const whitespace = b => b === 32 || (b >= 9 && b <= 13);

function magicEnd(bytes) {
    let end = 2;
    while (end < 6 && end < bytes.length && !whitespace(bytes[end])) end++;
    return end;
}

export function isNetpbm(bytes) {
    return bytes[0] === 80 && modes.has(String.fromCharCode(...bytes.subarray(0, magicEnd(bytes))));
}

export function decodeNetpbm(bytes, filename) {
    let src = magicEnd(bytes);
    const magic = String.fromCharCode(...bytes.subarray(0, src));
    let mode = modes.get(magic);
    const plain = magic === 'P1' || magic === 'P2' || magic === 'P3';
    const bitonal = mode === '1', floating = mode === 'F';
    const bands = mode === 'RGB' ? 3 : mode === 'CMYK' || mode === 'RGBA' ? 4 : 1;

    function skipComment() {
        while (src < bytes.length && bytes[src] !== 10 && bytes[src] !== 13) src++;
        if (src < bytes.length) src++;
    }

    function token(header) {
        let value = '';
        while (src < bytes.length) {
            const b = bytes[src++];
            if (whitespace(b)) {
                if (value) break;
            } else if (b === 35) {
                // Removing a comment also removes the first line terminator.
                skipComment();
            } else {
                value += String.fromCharCode(b);
                if (value.length > 10) {
                    const where = header ? 'in file header' : 'found in data';
                    throw tokenError('Token too long ' + where + ': ' + value, header);
                }
            }
        }
        if (!value) {
            if (header) throw new Error('Reached EOF while reading header');
            throw new PillowRasterError('not enough image data', 'ValueError');
        }
        return value;
    }

    function tokenError(message, header) {
        return header ? new Error(byteLiteral(message)) : new PillowRasterError(byteLiteral(message), 'ValueError');
    }

    function integer(header) {
        const value = token(header);
        if (!/^[+-]?\d(?:_?\d)*$/.test(value)) {
            const message = 'invalid literal for int() with base 10: ' + byteLiteral(value);
            throw header ? new Error(message) : new PillowRasterError(message, 'ValueError');
        }
        return Number(value.replaceAll('_', ''));
    }

    function requireRaw(stride) {
        const left = bytes.length - src;
        if (left < stride * height) throw new PillowRasterError(
            `image file is truncated (${left % stride} bytes not processed)`);
    }

    const width = integer(true), height = integer(true), length = width * height * bands;
    if (width <= 0 || height <= 0 || !Number.isSafeInteger(length))
        throw new Error(`cannot identify image file '${filename}'`);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (floating) {
        const value = token(true);
        const scale = Number(value.replaceAll('_', ''));
        if (!/^[+-]?(?:(?:\d(?:_?\d)*)?(?:\.\d(?:_?\d)*)|\d(?:_?\d)*\.?)(?:e[+-]?\d(?:_?\d)*)?$/i.test(value) &&
            !/^[+-]?(?:inf(?:inity)?|nan)$/i.test(value))
            throw new Error('could not convert string to float: ' + byteLiteral(value));
        if (!scale || !Number.isFinite(scale)) throw new Error('scale must be finite and non-zero');
        requireRaw(width * 4);
        // Pillow exposes the stored samples unscaled and flips bottom-up rows.
        const data = new Float32Array(length);
        for (let y = height - 1; y >= 0; y--) for (let x = 0; x < width; x++, src += 4)
            data[y * width + x] = view.getFloat32(src, scale < 0);
        return {width, height, mode, data};
    }
    const max = bitonal ? 1 : integer(true);
    if (max < 1 || max > 65535) throw new Error('maxval must be greater than 0 and less than 65536');
    const step = max > 255 ? 2 : 1;
    if (mode === 'L' && step === 2) mode = 'I';
    const outMax = mode === 'I' ? 65535 : 255;
    const stride = magic === 'P4' ? Math.ceil(width / 8) : width * bands * step;
    if (!plain && src + stride * height > bytes.length) {
        // The desktop opens files by path and maps these unscaled byte modes.
        if (filename && max === 255 && ['L', 'P', 'RGBA', 'CMYK'].includes(mode))
            throw new PillowRasterError('buffer is not large enough', 'ValueError');
        if (bitonal || max === 255 || (mode === 'I' && max === 65535)) requireRaw(stride);
        throw new PillowRasterError('not enough image data', 'ValueError');
    }

    const data = mode === 'I' ? new Int32Array(length) : new Uint8Array(length);
    if (magic === 'P1') {
        // Pillow validates every bit in the last input block, including padding.
        const blockSize = 1024 * 1024;
        const start = src;
        let count = 0;
        let end = src + blockSize;
        while (src < bytes.length && (count < length || src < end)) {
            const b = bytes[src++];
            if (src > end) end = start + Math.ceil((src - start) / blockSize) * blockSize;
            if (b === 35) skipComment();
            else if (!whitespace(b)) {
                if (b !== 48 && b !== 49) throw tokenError('Invalid token for this mode: ' + String.fromCharCode(b), false);
                if (count < length) data[count++] = b === 48 ? 255 : 0;
            }
        }
        if (count < length) throw new PillowRasterError('not enough image data', 'ValueError');
    } else if (magic === 'P4') {
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++)
            data[y * width + x] = bytes[src + y * stride + (x >> 3)] & (128 >> (x & 7)) ? 0 : 255;
    } else {
        for (let i = 0; i < length; i++) {
            const value = plain ? integer(false) : step === 1 ? bytes[src++] : view.getUint16(src + i * 2);
            if (plain && (value < 0 || value > max)) {
                const cause = value < 0 ? 'is negative' : 'too large for this mode';
                throw new PillowRasterError(`Channel value ${cause}: ${value}`, 'ValueError');
            }
            const sample = value / max * outMax, floor = Math.floor(sample);
            const rounded = sample - floor === 0.5 ? floor + (floor & 1) : Math.round(sample);
            data[i] = Math.min(outMax, rounded);
        }
    }
    return {width, height, mode, data};
}
