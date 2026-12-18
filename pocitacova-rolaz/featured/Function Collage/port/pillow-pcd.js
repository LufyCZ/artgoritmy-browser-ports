import {PillowRasterError} from './pillow-errors.js';

const sectorLength = 2048;
const orientationOffset = sectorLength + 1538;
const baseOffset = 96 * sectorLength;
const width = 768, height = 512;
const pairLength = width * 3;

// Generate the integer PhotoYCC contributions used by Pillow's unpacker.
// In particular, negative coefficients truncate toward zero after +0.5.
const table = (slope, center = 0) => Int16Array.from({length: 256},
    (_, i) => Math.trunc((i - center) * slope + 0.5));
const luma = table(1.3584);
const blueCb = table(2.2179, 156);
const greenCb = table(-0.4303, 156);
const redCr = table(1.8215, 137);
const greenCr = table(-0.9271, 137);

export function isPCD(bytes) {
    return bytes[sectorLength] === 80 && bytes[sectorLength + 1] === 67 &&
        bytes[sectorLength + 2] === 68 && bytes[sectorLength + 3] === 95;
}

export function decodePCD(bytes, filename) {
    if (bytes.length <= orientationOffset) throw new Error(`cannot identify image file '${filename}'`);
    const available = Math.max(0, bytes.length - baseOffset);
    if (available < pairLength * (height / 2))
        throw new PillowRasterError(`image file is truncated (${available % pairLength} bytes not processed)`);

    const orientation = bytes[orientationOffset] & 3;
    const rotated = orientation === 1 || orientation === 3;
    const rgb = new Uint8ClampedArray(width * height * 3);
    for (let y = 0; y < height; y++) {
        const pair = baseOffset + (y >> 1) * pairLength;
        const luminance = pair + (y & 1) * width;
        const cbStart = pair + 2 * width, crStart = cbStart + width / 2;
        let target = y * width, step = 1;
        if (orientation === 1) {
            target = (width - 1) * height + y;
            step = -height;
        } else if (orientation === 3) {
            target = height - 1 - y;
            step = height;
        }
        for (let x = 0; x < width; x++, target += step) {
            const l = luma[bytes[luminance + x]];
            // Both rows and both columns of a sample pair share chroma.
            const cb = bytes[cbStart + (x >> 1)], cr = bytes[crStart + (x >> 1)];
            rgb[3 * target] = l + redCr[cr];
            rgb[3 * target + 1] = l + greenCr[cr] + greenCb[cb];
            rgb[3 * target + 2] = l + blueCb[cb];
        }
    }

    return {width: rotated ? height : width, height: rotated ? width : height,
        mode: 'RGB', data: new Uint8Array(rgb.buffer)};
}
