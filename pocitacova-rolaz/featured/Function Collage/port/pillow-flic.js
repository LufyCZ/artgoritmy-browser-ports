import {PillowRasterError} from './pillow-errors.js';

const fileHeader = 128, frameHeader = 16, chunkHeader = 6;
const frameMarker = 0xf1fa, prefixMarker = 0xf100;
const knownFlags = new Set([0, 3]);
const u16 = (bytes, at) => bytes[at] | bytes[at + 1] << 8;
const i8 = n => n >= 128 ? n - 256 : n;

export function isFLIC(bytes) {
    const format = u16(bytes, 4);
    return bytes.length >= 16 && (format === 0xaf11 || format === 0xaf12) && knownFlags.has(u16(bytes, 14));
}

function firstPalette(bytes, view, invalid) {
    const palette = Uint8Array.from({length: 768}, (_, i) => Math.floor(i / 3));
    let frame = fileHeader;
    if (u16(bytes, frame + 4) === prefixMarker) frame += view.getUint32(frame, true);
    if (frame + 6 > bytes.length) invalid();
    if (u16(bytes, frame + 4) !== frameMarker) return palette;
    if (frame + 8 > bytes.length) invalid();
    let at = frame + frameHeader;
    for (let remaining = u16(bytes, frame + 6); remaining > 0; remaining--) {
        if (at + chunkHeader > bytes.length) invalid();
        const type = u16(bytes, at + 4);
        if (type !== 4 && type !== 11) {
            const length = view.getUint32(at, true);
            if (!length) break;
            at += length;
            continue;
        }
        at += chunkHeader;
        if (at + 2 > bytes.length) invalid();
        const packets = u16(bytes, at);
        at += 2;
        let index = 0;
        for (let p = 0; p < packets; p++) {
            if (at + 2 > bytes.length) invalid();
            index += bytes[at++];
            const count = bytes[at++] || 256;
            const end = Math.min(at + count * 3, bytes.length);
            const colors = (end - at) / 3;
            if (!Number.isInteger(colors) || index + colors > 256) invalid();
            const factor = type === 11 ? 4 : 1;
            for (let dest = index * 3; at < end; dest++) {
                const color = bytes[at++] * factor;
                if (color > 255) invalid();
                palette[dest] = color;
            }
            index += colors;
        }
        break;
    }
    return palette;
}

function overrun() {
    throw new PillowRasterError('buffer overrun when reading image file');
}

function readFrame(frame, width, height) {
    const view = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
    const truncated = amount => { throw new PillowRasterError(`image file is truncated (${amount} bytes not processed)`); };
    const unknown = () => { throw new PillowRasterError('unrecognized data stream contents when reading image file'); };
    if (frame.length < 4 || frame.length + (frame.length & 1) < view.getUint32(0, true)) truncated(frame.length);
    if (frame.length < 8) overrun();
    if (u16(frame, 4) !== frameMarker) unknown();

    const raster = new Uint8Array(width * height);
    let chunk = frameHeader;
    for (let remaining = u16(frame, 6); remaining > 0; remaining--) {
        if (chunk + 10 > frame.length) overrun();
        const type = u16(frame, chunk + 4);
        let at = chunk + chunkHeader;
        function read(count) {
            if (at + count > frame.length) overrun();
            const value = frame.subarray(at, at + count);
            at += count;
            return value;
        }
        const byte = () => read(1)[0], word = () => u16(read(2), 0);
        function putPacket(y, x, count, repeat, unit) {
            const length = count * unit;
            if (x + length > width) overrun();
            const start = y * width + x;
            if (!repeat) raster.set(read(length), start);
            else {
                const pattern = read(unit);
                if (unit === 1) raster.fill(pattern[0], start, start + length);
                else for (let dx = 0; dx < length; dx += unit) raster.set(pattern, start + dx);
            }
            return x + length;
        }

        if (type === 16) {
            if (at + raster.length > frame.length) truncated(frame.length - chunk);
            raster.set(read(raster.length));
        } else if (type === 13) raster.fill(0);
        else if (type === 15) {
            for (let y = 0; y < height; y++) {
                byte(); // The encoded packet count is ignored for full rows.
                for (let x = 0; x < width;) {
                    const count = i8(byte());
                    x = putPacket(y, x, Math.abs(count), count >= 0, 1);
                }
            }
        } else if (type === 12) {
            const first = word(), last = first + word();
            if (first < last && last > height) overrun();
            for (let y = first; y < last; y++) {
                for (let packets = byte(), x = 0; packets > 0; packets--) {
                    x += byte();
                    const count = i8(byte());
                    x = putPacket(y, x, Math.abs(count), count < 0, 1);
                }
            }
        } else if (type === 7) {
            let y = 0;
            for (let lines = word(); lines > 0; lines--, y++) {
                if (y >= height) overrun();
                let packets = word();
                while (packets & 0x8000) {
                    if (packets & 0x4000) {
                        y += 0x10000 - packets;
                        if (y >= height) overrun();
                    } else raster[(y + 1) * width - 1] = packets & 255;
                    packets = word();
                }
                for (let x = 0; packets > 0; packets--) {
                    x += byte();
                    const count = i8(byte());
                    x = putPacket(y, x, Math.abs(count), count < 0, 2);
                }
            }
        } else if (type !== 4 && type !== 11 && type !== 18) unknown();
        const length = view.getUint32(chunk, true);
        if (!length) throw new PillowRasterError('broken data stream when reading image file');
        if (length > frame.length - chunk) overrun();
        chunk += length;
    }
    return raster;
}

export function decodeFLIC(bytes, filename) {
    const invalid = () => { throw new Error(`cannot identify image file '${filename}'`); };
    if (bytes.length < fileHeader + 6 || bytes[20] || bytes[21] ||
        bytes.subarray(42, 80).some(Boolean) || bytes.subarray(88, 128).some(Boolean)) invalid();
    const width = u16(bytes, 8), height = u16(bytes, 10);
    if (!width || !height) invalid();
    if (width * height > 64 * 1024 * 1024) throw new Error('invalid FLI/FLC dimensions');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const palette = firstPalette(bytes, view, invalid);
    // Pillow checks any prefix while looking for a palette, then rewinds
    // to byte 128 when loading the first raster.
    const frame = bytes.subarray(fileHeader, fileHeader + view.getUint32(fileHeader, true));
    const data = readFrame(frame, width, height);
    return {width, height, mode: 'P', data, palette};
}
