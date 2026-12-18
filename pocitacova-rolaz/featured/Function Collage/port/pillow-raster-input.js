import {PillowRasterError} from './pillow-errors.js';

function invalid(format) { throw new Error('invalid ' + format + ' image'); }
const viewOf = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

export function decodeQOI(bytes) {
    if (bytes.length < 14 || viewOf(bytes).getUint32(0) !== 0x716f6966) invalid('QOI');
    const header = viewOf(bytes), width = header.getUint32(4), height = header.getUint32(8);
    const bands = bytes[12] === 3 ? 3 : 4, pixels = width * height;
    if (!pixels || pixels > (bytes.length - 14) * 62) invalid('QOI');
    const data = new Uint8Array(pixels * bands), table = new Uint8Array(64 * 4);
    let src = 14, dest = 0, r = 0, g = 0, b = 0, a = 255;
    function read() {
        if (src >= bytes.length) invalid('QOI');
        return bytes[src++];
    }
    while (dest < data.length) {
        const code = read();
        let run = 1;
        if (code === 254 || code === 255) {
            r = read(); g = read(); b = read();
            if (code === 255) a = read();
        } else if (code < 64) {
            const i = code * 4;
            r = table[i]; g = table[i + 1]; b = table[i + 2]; a = table[i + 3];
        } else if (code < 128) {
            r = (r + (code >> 4 & 3) - 2) & 255;
            g = (g + (code >> 2 & 3) - 2) & 255;
            b = (b + (code & 3) - 2) & 255;
        } else if (code < 192) {
            const next = read(), dg = (code & 63) - 32;
            r = (r + dg + (next >> 4) - 8) & 255;
            g = (g + dg) & 255;
            b = (b + dg + (next & 15) - 8) & 255;
        } else run = (code & 63) + 1;
        if (run === 1 && (code < 192 || code >= 254)) {
            const i = ((r * 3 + g * 5 + b * 7 + a * 11) & 63) * 4;
            table[i] = r; table[i + 1] = g; table[i + 2] = b; table[i + 3] = a;
        }
        if (dest + run * bands > data.length) invalid('QOI');
        for (let i = 0; i < run; i++) {
            data[dest++] = r; data[dest++] = g; data[dest++] = b;
            if (bands === 4) data[dest++] = a;
        }
    }
    return {width, height, mode: bands === 3 ? 'RGB' : 'RGBA', data};
}

export function isPCX(bytes) { return bytes[0] === 10 && [0,2,3,5].includes(bytes[1]); }

export function isDCX(bytes) { return bytes.length >= 4 && viewOf(bytes).getUint32(0,true) === 0x3ade68b1; }

export function decodeDCX(bytes, filename) {
    const header = viewOf(bytes);
    if (bytes.length >= 8) {
        const first = header.getUint32(4,true);
        // A missing terminator is valid only when all 1024 slots are present.
        for (let offset = 8; first && offset + 4 <= bytes.length && offset <= 4096; offset += 4) {
            if (header.getUint32(offset,true) === 0 || offset === 4096)
                return decodePCX(bytes, filename, first);
        }
    }
    throw new Error(`cannot identify image file '${filename}'`);
}

export function decodePCX(bytes, filename, offset = 0) {
    const unrecognized = () => new Error(`cannot identify image file '${filename}'`);
    const prefix = bytes.subarray(offset, offset + 68);
    if (prefix.length < 68 || !isPCX(prefix)) throw unrecognized();
    const header = viewOf(prefix), bits = prefix[3], planes = prefix[65];
    const width = header.getUint16(8,true) - header.getUint16(4,true) + 1;
    const height = header.getUint16(10,true) - header.getUint16(6,true) + 1;
    if (width <= 0 || height <= 0) throw unrecognized();
    let mode, palette;
    if (bits === 1 && planes === 1) mode = '1';
    else if (bits === 1 && (planes === 2 || planes === 4)) {
        mode = 'P'; palette = prefix.slice(16,64);
    } else if (prefix[1] === 5 && bits === 8 && planes === 1) {
        mode = 'L';
        // Pillow looks at the enclosing file's end, even for an embedded page.
        const endPalette = bytes.length - 769;
        if (endPalette >= 0 && bytes[endPalette] === 12) {
            const rgb = bytes.subarray(endPalette + 1);
            if (rgb.some((n,i) => n !== Math.floor(i / 3))) {
                mode = 'P'; palette = rgb.slice();
            }
        }
    } else if (prefix[1] === 5 && bits === 8 && planes === 3) mode = 'RGB';
    else throw new Error('unknown PCX mode');
    let stride = Math.ceil(width * bits / 8);
    if (header.getUint16(66,true) !== stride) stride += stride & 1;
    const truncated = remaining => new PillowRasterError(`image file is truncated (${remaining} bytes not processed)`);
    let src = Math.min(offset + 128, bytes.length), dest = 0;
    if (stride * planes * height > (bytes.length - src) * 63) {
        // The output cannot fit. Count the unpaired marker without allocating it.
        while (src < bytes.length) src += bytes[src] >= 192 ? 2 : 1;
        throw truncated(src - bytes.length);
    }
    const row = new Uint8Array(stride * planes);
    const data = new Uint8Array(width * height * (mode === 'RGB' ? 3 : 1));
    let overrun = false;
    // The RGB unpacker computes its plane stride from the decoded row length.
    const rgbStride = mode === 'RGB' ? Math.floor(row.length / Math.floor(row.length / width)) : 0;
    for (let y = 0; y < height; y++) {
        for (let i = 0; i < row.length;) {
            if (src >= bytes.length) throw truncated(0);
            let value = bytes[src++], count = 1;
            if (value >= 192) {
                count = value & 63;
                if (src >= bytes.length) throw truncated(1);
                value = bytes[src++];
                if (i + count > row.length) {
                    overrun = true;
                    count = row.length - i;
                }
            }
            row.fill(value,i,i + count);
            i += count;
        }
        if (mode === 'RGB') {
            for (let x = 0; x < width; x++) {
                data[dest++] = row[x]; data[dest++] = row[x + rgbStride]; data[dest++] = row[x + 2 * rgbStride];
            }
        } else if (bits === 8) {
            data.set(row.subarray(0,width),dest); dest += width;
        } else {
            for (let x = 0; x < width; x++) {
                const at = x >> 3, shift = 7 - (x & 7);
                let value = 0;
                for (let p = 0; p < planes; p++) value |= ((row[at + p * stride] >> shift) & 1) << p;
                data[dest++] = mode === '1' ? value * 255 : value;
            }
        }
    }
    if (overrun) throw new PillowRasterError('buffer overrun when reading image file');
    return {width, height, mode, data, palette};
}

function packedTgaColor(value) {
    return [(value >> 10 & 31) * 255 / 31, (value >> 5 & 31) * 255 / 31,
            (value & 31) * 255 / 31, value & 32768 ? 0 : 255];
}

export function isTGA(bytes) {
    if (bytes.length < 18 || bytes[1] > 1 || ![1,2,3,9,10,11].includes(bytes[2])) return false;
    const depth = bytes[16], type = bytes[2] & 7;
    return (type === 1 ? depth === 8 && bytes[1] === 1 :
            type === 2 ? [16,24,32].includes(depth) : [1,8,16].includes(depth));
}

export function decodeTGA(bytes) {
    if (!isTGA(bytes)) invalid('TGA');
    const header = viewOf(bytes), type = bytes[2] & 7, depth = bytes[16], flags = bytes[17];
    const compressed = Boolean(bytes[2] & 8), width = header.getUint16(12,true), height = header.getUint16(14,true);
    const mode = type === 1 ? 'P' : type === 2 ? (depth === 24 ? 'RGB' : 'RGBA') :
        depth === 16 ? 'LA' : depth === 8 ? 'L' : '1';
    const bands = mode.length, step = Math.ceil(depth / 8), pixels = width * height;
    let src = 18 + bytes[0], palette;
    if (bytes[1]) {
        const first = header.getUint16(3,true), count = header.getUint16(5,true), mapSize = bytes[7] / 8;
        if (![2,3,4].includes(mapSize) || first + count > 256 || src + mapSize * count > bytes.length)
            invalid('TGA');
        palette = new Uint8Array(256 * 3);
        for (let i = first; i < first + count; i++, src += mapSize) {
            const color = mapSize === 2 ? packedTgaColor(header.getUint16(src,true)) :
                [bytes[src + 2],bytes[src + 1],bytes[src]];
            palette.set(color.slice(0,3),i * 3);
        }
    }
    const packed = depth === 1, stride = packed ? Math.ceil(width / 8) : width;
    const symbols = stride * height;
    if (!pixels || (compressed ? symbols > (bytes.length - src) * 128 :
        symbols * step > bytes.length - src)) invalid('TGA');
    const data = new Uint8Array(pixels * bands);
    function emit(symbol, at) {
        const yRaw = Math.floor(symbol / stride), xRaw = symbol % stride;
        const y = flags & 32 ? yRaw : height - 1 - yRaw;
        if (packed) {
            for (let j = 0; j < 8 && xRaw * 8 + j < width; j++) {
                const x = xRaw * 8 + j;
                data[y * width + (flags & 16 ? width - 1 - x : x)] =
                    ((bytes[at] >> (7 - j)) & 1) * 255;
            }
            return;
        }
        const pos = (y * width + (flags & 16 ? width - 1 - xRaw : xRaw)) * bands;
        if (type === 2) {
            if (depth === 16) data.set(packedTgaColor(header.getUint16(at,true)),pos);
            else {
                data[pos] = bytes[at + 2]; data[pos + 1] = bytes[at + 1]; data[pos + 2] = bytes[at];
                if (bands === 4) data[pos + 3] = bytes[at + 3];
            }
        } else {
            data[pos] = bytes[at];
            if (bands === 2) data[pos + 1] = bytes[at + 1];
        }
    }
    for (let symbol = 0; symbol < symbols;) {
        const packet = compressed ? bytes[src++] : 0;
        const count = (packet & 127) + 1, repeat = packet & 128;
        if (src + step * (repeat ? 1 : count) > bytes.length ||
            (repeat && symbol % stride + count > stride)) invalid('TGA');
        for (let i = 0; i < count && symbol < symbols; i++, symbol++) {
            emit(symbol,src);
            if (!repeat) src += step;
        }
        if (repeat) src += step;
    }
    return {width,height,mode,data,palette};
}
