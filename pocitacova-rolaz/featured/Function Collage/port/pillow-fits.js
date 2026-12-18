import {Inflate} from '../../../../_runtime/pako/inflate.mjs';
import {byteLiteral, PillowRasterError} from './pillow-errors.js';

const cardLength = 80, recordLength = 2880, pixelLimit = 64 * 1024 * 1024;
const text = bytes => String.fromCharCode(...bytes);
const trim = value => value.replace(/^[\t-\r ]+|[\t-\r ]+$/g, '');
const samples = new Map([
    [8, {mode: 'L', type: Uint8Array, get: 'getUint8'}],
    [16, {mode: 'I16', type: Uint16Array, get: 'getUint16'}],
    [32, {mode: 'I', type: Int32Array, get: 'getInt32'}],
    [-32, {mode: 'F', type: Float32Array, get: 'getFloat32'}],
    [-64, {mode: 'F', type: Float32Array, get: 'getFloat32'}],
]);

export const isFITS = bytes => text(bytes.subarray(0, 6)) === 'SIMPLE';

function headerInfo(bytes, filename) {
    const invalid = () => { throw new Error(`cannot identify image file '${filename}'`); };
    const headers = new Map();
    const integer = key => {
        const value = headers.get(key);
        if (value === undefined) invalid();
        if (!/^[+-]?\d(?:_?\d)*$/.test(value))
            throw new Error('invalid literal for int() with base 10: ' + byteLiteral(value));
        return Number(value.replaceAll('_', ''));
    };
    const size = prefix => {
        const axes = integer(prefix + 'NAXIS');
        if (!axes) return null;
        const first = integer(prefix + 'NAXIS1');
        return axes === 1 ? [1, first] : [first, integer(prefix + 'NAXIS2')];
    };

    let active = false, raster, pos = 0;
    while (pos < bytes.length) {
        const card = text(bytes.subarray(pos, pos + cardLength));
        pos += card.length;
        const key = trim(card.slice(0, 8));
        if (key === 'SIMPLE' || key === 'XTENSION') active = true;
        else if (headers.size && !active) {
            if (!raster) throw new Error('No image data');
            // Pillow rewinds a complete card even if this read was short.
            return {...raster, offset: pos - cardLength + raster.offset};
        } else if (key === 'END') {
            pos = Math.ceil(pos / recordLength) * recordLength;
            if (!raster) {
                const tiled = headers.get('XTENSION') === "'BINTABLE'" && headers.get('ZIMAGE') === 'T';
                if (tiled && !headers.has('ZCMPTYPE')) invalid();
                const compressed = tiled && headers.get('ZCMPTYPE') === "'GZIP_1  '";
                const dims = size(compressed ? 'Z' : '');
                if (dims) {
                    const [width, height] = dims, depth = integer(compressed ? 'ZBITPIX' : 'BITPIX');
                    const sample = samples.get(depth);
                    if (!sample || width <= 0 || height <= 0) invalid();
                    if (width * height > pixelLimit) throw new Error('invalid FITS dimensions');
                    const tableSize = compressed ? size('') : null;
                    const offset = tableSize ? tableSize[0] * tableSize[1] * Math.floor(integer('BITPIX') / 8) : 0;
                    raster = {width, height, depth, sample, compressed, offset};
                }
            }
            active = false;
            continue;
        }
        if (raster) continue;
        const value = trim(trim(card.slice(8).split('/', 1)[0]).replace(/^=/, ''));
        if (!headers.size && (!key.startsWith('SIMPLE') || value !== 'T')) invalid();
        headers.set(key, value);
    }
    throw new Error('Truncated FITS file');
}

function inflatePixels(input, needed) {
    if (!input.length) throw new PillowRasterError('not enough image data', 'ValueError');
    if (input[0] !== 0x1f || input[1] !== 0x8b) {
        throw new PillowRasterError(`Not a gzipped file (${byteLiteral(text(input.subarray(0, 2)))})`, 'BadGzipFile');
    }
    const decoder = new Inflate({windowBits: 31}), chunks = [];
    let length = 0;
    decoder.onData = chunk => {
        if (length < needed) chunks.push(chunk.subarray(0, needed - length));
        length += chunk.length;
        if (length > pixelLimit * 4) throw new PillowRasterError('invalid FITS dimensions');
    };
    decoder.push(input, true);
    if (decoder.err) throw new PillowRasterError(decoder.msg, 'BadGzipFile');
    if (!decoder.ended) throw new PillowRasterError(
        'Compressed file ended before the end-of-stream marker was reached', 'EOFError');
    if (length < needed) throw new PillowRasterError('not enough image data', 'ValueError');
    const bytes = new Uint8Array(needed);
    let pos = 0;
    for (const chunk of chunks) {
        bytes.set(chunk, pos);
        pos += chunk.length;
    }
    return bytes;
}

export function decodeFITS(bytes, filename) {
    const {width, height, depth, sample, compressed, offset} = headerInfo(bytes, filename);
    const {mode, type, get} = sample, step = type.BYTES_PER_ELEMENT, count = width * height;
    const input = bytes.subarray(Math.max(0, offset));
    if (!compressed && input.length < count * step) {
        if (filename && (mode === 'L' || mode === 'I16'))
            throw new PillowRasterError('buffer is not large enough', 'ValueError');
        throw new PillowRasterError(`image file is truncated (${input.length % (width * step)} bytes not processed)`);
    }
    const stored = compressed ? inflatePixels(input, count * 4) : input;
    // The compressed decoder drops the leading bytes of four-byte samples.
    // Raw FITS uses Pillow's native little-endian modes even for BITPIX -64.
    if (compressed && depth < 0) throw new PillowRasterError('not enough image data', 'ValueError');
    const stride = compressed ? 4 : step;
    const view = new DataView(stored.buffer, stored.byteOffset, stored.byteLength);
    const data = new type(count);
    for (let y = height - 1, pos = stride - step; y >= 0; y--) {
        for (let x = 0; x < width; x++, pos += stride) data[y * width + x] = view[get](pos, true);
    }
    return {width, height, mode, data};
}
