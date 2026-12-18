import {byteLiteral, PillowRasterError} from './pillow-errors.js';

const unidentified = filename => new Error(`cannot identify image file '${filename}'`);
const maxPixels = 64 * 1024 * 1024;
const spiderForms = new Set([1, 3, -11, -12, -21, -22]);
const integerWords = [1, 2, 5, 12, 13, 22, 23];

function spiderHeader(view, littleEndian) {
    const word = index => view.getFloat32((index - 1) * 4, littleEndian);
    if (!integerWords.every(index => Number.isInteger(word(index)))) return null;
    const form = word(5), headerBytes = word(22);
    if (!spiderForms.has(form) || !headerBytes || headerBytes !== word(13) * word(23)) return null;
    return word;
}

export function tryDecodeSpider(bytes, filename) {
    if (bytes.length < 108) return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let word = spiderHeader(view, false);
    const littleEndian = !word;
    if (!word) word = spiderHeader(view, true);
    if (!word || word(5) !== 1) return null;
    const width = word(12), height = word(2);
    const stack = Math.trunc(word(24)), frame = Math.trunc(word(27));
    if (!Number.isFinite(stack) || !Number.isFinite(frame)) {
        const reason = Number.isNaN(stack) || Number.isNaN(frame) ? 'NaN' : 'infinity';
        throw new Error(`cannot convert float ${reason} to integer`);
    }
    if (stack === 0 && frame > 0) throw new Error("'SpiderImageFile' object has no attribute 'stkoffset'");
    if (stack < 0 || frame !== 0 || width <= 0 || height <= 0) throw unidentified(filename);
    if (width * height > maxPixels) throw new Error('SPIDER image exceeds the maximum pixel count');
    const offset = word(22) * (stack > 0 ? 2 : 1);
    if (offset < 0) throw new PillowRasterError('[Errno 22] Invalid argument');
    const rowBytes = width * 4;
    if (offset + rowBytes * height > bytes.length) {
        const partial = Math.max(0, bytes.length - offset) % rowBytes;
        throw new PillowRasterError(`image file is truncated (${partial} bytes not processed)`);
    }
    // Keep the original float payload bits, including signed zeros and NaNs.
    const words = new Uint32Array(width * height);
    for (let i = 0; i < words.length; i++) words[i] = view.getUint32(offset + i * 4, littleEndian);
    return {width, height, mode: 'F', data: new Float32Array(words.buffer)};
}

export function tryDecodeIMT(bytes) {
    let bufferedEnd = Math.min(100, bytes.length), start = 0;
    let newline = bytes.indexOf(10);
    if (newline < 0 || newline >= bufferedEnd) return null;
    let width = 0, height = 0, grayscale = false, offset = 0;
    while (start < bytes.length) {
        if (bytes[start] === 12) {
            offset = start + 1;
            break;
        }
        // The original parser buffers at most one more 100-byte block
        // when the current block contains no complete line.
        if (start === bufferedEnd) bufferedEnd++;
        if (newline < 0 || newline >= bufferedEnd) bufferedEnd = Math.min(bufferedEnd + 100, bytes.length);
        const end = newline >= 0 && newline < bufferedEnd ? newline : bufferedEnd;
        const length = end - start;
        if (length <= 1 || length > 100) break;
        const line = String.fromCharCode(...bytes.subarray(start, end));
        start = end + Number(end === newline);
        newline = bytes.indexOf(10, start);
        if (line.startsWith('*')) continue;
        const field = /^([a-z]*) ([^ \r\n]*)/.exec(line);
        if (!field) break;
        const [, key, value] = field;
        if (key === 'pixel' && value === 'n8') grayscale = true;
        if (key !== 'width' && key !== 'height') continue;
        const integer = value.replace(/^[\x09-\x0d]+|[\x09-\x0d]+$/g, '');
        if (!/^[+-]?\d(?:_?\d)*$/.test(integer)) {
            throw new Error(`invalid literal for int() with base 10: ${byteLiteral(value)}`);
        }
        if (key === 'width') width = Number(integer.replaceAll('_', ''));
        else height = Number(integer.replaceAll('_', ''));
    }
    if (!grayscale || width <= 0 || height <= 0) return null;
    if (width * height > maxPixels) throw new Error('IM Tools image exceeds the maximum pixel count');
    if (!offset) throw new PillowRasterError('cannot load this image');
    const pixels = width * height;
    if (bytes.length - offset < pixels) throw new PillowRasterError('buffer is not large enough', 'ValueError');
    return {width, height, mode: 'L', data: bytes.slice(offset, offset + pixels)};
}
