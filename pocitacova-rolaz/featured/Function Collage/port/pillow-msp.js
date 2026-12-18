import {PillowRasterError} from './pillow-errors.js';

const headerLength = 32;
const rawMagic = 0x4d6e6144; // DanM
const rleMagic = 0x536e694c; // LinS
const littleView = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

export function isMSP(bytes) {
    if (bytes.length < 4) return false;
    const magic = littleView(bytes).getUint32(0, true);
    return magic === rawMagic || magic === rleMagic;
}

function decodeRows(bytes, view, height, stride) {
    let position = headerLength + height * 2;
    if (position > bytes.length) throw new PillowRasterError('Truncated MSP file in row map');
    const packed = new Uint8Array(stride * height);
    let written = 0;
    function repeat(value, count) {
        if (written < packed.length) packed.fill(value, written, written + count);
        written += count;
    }

    // Pillow concatenates decoded rows before unpacking the bitmap.
    // Extra or missing bytes on one row can shift subsequent scanlines.
    for (let y = 0; y < height; y++) {
        const rowLength = view.getUint16(headerLength + y * 2, true);
        if (rowLength === 0) {
            repeat(255, stride);
            continue;
        }
        const end = position + rowLength;
        if (end > bytes.length)
            throw new PillowRasterError(`Truncated MSP file, expected ${rowLength} bytes on row ${y}`);
        while (position < end) {
            const literal = bytes[position++];
            if (literal === 0) {
                if (position + 2 > end) throw new PillowRasterError(`Corrupted MSP file in row ${y}`);
                const count = bytes[position++];
                repeat(bytes[position++], count);
            } else {
                const available = Math.min(literal, end - position);
                const copy = Math.min(available, packed.length - written);
                if (copy > 0) packed.set(bytes.subarray(position, position + copy), written);
                written += available;
                position += literal;
            }
        }
        position = end;
    }
    if (written < packed.length) throw new PillowRasterError('not enough image data', 'ValueError');
    return packed;
}

export function decodeMSP(bytes, filename) {
    const unidentified = () => new Error(`cannot identify image file '${filename}'`);
    if (bytes.length < headerLength) throw unidentified();
    const view = littleView(bytes);
    let checksum = 0;
    for (let offset = 0; offset < headerLength; offset += 2) checksum ^= view.getUint16(offset, true);
    const width = view.getUint16(4, true), height = view.getUint16(6, true);
    if (checksum || !width || !height) throw unidentified();
    if (width * height > 64 * 1024 * 1024) throw new Error('MSP image exceeds the maximum pixel count');
    const stride = Math.ceil(width / 8);
    let packed;
    if (view.getUint32(0, true) === rawMagic) {
        packed = bytes.subarray(headerLength);
        if (packed.length < stride * height)
            throw new PillowRasterError(`image file is truncated (${packed.length % stride} bytes not processed)`);
    } else packed = decodeRows(bytes, view, height, stride);

    const data = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++)
            data[y * width + x] = packed[y * stride + (x >> 3)] & (128 >> (x & 7)) ? 255 : 0;
    }
    return {width, height, mode: '1', data};
}
