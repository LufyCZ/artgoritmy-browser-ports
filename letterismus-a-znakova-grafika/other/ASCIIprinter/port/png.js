import { pngScanlines } from '../../../../_runtime/png/Scanlines.mjs';

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
    return value;
});
function goodCrc(bytes, view, start, end) {
    let crc = -1;
    for (let i = start; i < end; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
    return (~crc >>> 0) === view.getUint32(end);
}

const word = (row, offset) => (row[offset] << 8) | row[offset + 1];

const channelsByType = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const depthsByType = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };

// Qt 5.0 reads the static image with libpng. QImage generally exposes the
// straight RGB samples even when alpha makes the pixel invisible.
export async function decodeQtPng(bytes) {
    if (bytes.length < 33) return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a ||
        view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452 ||
        !goodCrc(bytes, view, 12, 29)) return null;
    const width = view.getUint32(16), height = view.getUint32(20);
    const depth = bytes[24], type = bytes[25], interlaced = bytes[28];
    const channels = channelsByType[type];
    if (!depthsByType[type]?.includes(depth) || view.getUint16(26) || interlaced > 1 ||
        !width || !height || width * height * 4 > 0x7fffffff) return null;
    let palette, transparency, endOfData = false, iend = false;
    const parts = [];
    for (let i = 33; i + 12 <= bytes.length;) {
        const length = view.getUint32(i);
        const start = i + 8, end = start + length;
        if (end + 4 > bytes.length) return null;
        const tag = view.getUint32(i + 4);
        const critical = !(bytes[i + 4] & 0x20);
        if (critical && !goodCrc(bytes, view, i + 4, end)) return null;
        const body = bytes.subarray(start, end);
        if (tag === 0x49444154) { // IDAT
            if (endOfData) return null;
            parts.push(body);
        } else {
            if (parts.length) endOfData = true;
            if (tag === 0x504c5445) { // PLTE
                if (palette || parts.length || !length || length > 768 || length % 3) return null;
                palette = body;
            } else if (tag === 0x74524e53) { // tRNS
                if (!parts.length && !transparency && goodCrc(bytes, view, i + 4, end)) {
                    transparency = body;
                }
            } else if (tag === 0x49454e44) { // IEND
                iend = true;
                break;
            } else if (critical) {
                return null;
            }
        }
        i = end + 4;
    }
    if (!parts.length || !iend || (type === 3 && !palette)) return null;
    const rows = await pngScanlines(parts, width, height, channels, depth, interlaced);
    if (!rows) return null;
    const samples = new Uint8Array(width * height * 4);
    const shift = depth === 16 ? 8 : 0, step = shift ? 2 : 1, max = (1 << depth) - 1;
    const key = (type === 0 && transparency?.length === 2 || type === 2 && transparency?.length === 6)
        ? new DataView(transparency.buffer, transparency.byteOffset, transparency.byteLength) : null;
    for (const { x, y, dx, w, bytes: row } of rows) {
        for (let col = 0; col < w; col++) {
            const dest = 4 * (y * width + x + col * dx);
            const first = col * channels * step;
            const bit = col * depth;
            const r = shift ? word(row, first) : depth === 8 ? row[first]
                : (row[bit >>> 3] >>> (8 - depth - (bit & 7))) & max;
            let alpha = 255;
            if (type === 3) {
                const p = 3 * r;
                if (p + 2 >= palette.length) return null;
                samples[dest] = palette[p];
                samples[dest + 1] = palette[p + 1];
                samples[dest + 2] = palette[p + 2];
                alpha = transparency?.[r] ?? 255;
            } else if (type === 0 || type === 4) {
                const transparent = key && key.getUint16(0) === r;
                // The indexed grayscale table uses a literal zero for the
                // keyed entry. Mono and 16-bit Gray + tRNS take other paths.
                const gray = transparent && depth > 1 && depth < 16 ? 0
                    : shift ? r >>> shift : r * 255 / max;
                samples[dest] = samples[dest + 1] = samples[dest + 2] = gray;
                if (type === 4) alpha = row[first + step];
                else if (transparent) alpha = 0;
            } else {
                const g = shift ? word(row, first + step) : row[first + step];
                const b = shift ? word(row, first + 2 * step) : row[first + 2 * step];
                samples[dest] = r >>> shift;
                samples[dest + 1] = g >>> shift;
                samples[dest + 2] = b >>> shift;
                if (type === 6) alpha = row[first + 3 * step];
                else if (key && key.getUint16(0) === r && key.getUint16(2) === g && key.getUint16(4) === b) alpha = 0;
            }
            samples[dest + 3] = alpha;
        }
    }
    return { width, height, data: samples };
}
