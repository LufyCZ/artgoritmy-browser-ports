import {PillowRasterError} from './pillow-errors.js';

const bigView = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

export function isGBR(bytes) {
    if (bytes.length < 8) return false;
    const view = bigView(bytes);
    const version = view.getUint32(4);
    return view.getUint32(0) >= 20 && (version === 1 || version === 2);
}

export function decodeGBR(bytes, filename) {
    const unidentified = () => new Error(`cannot identify image file '${filename}'`);
    if (bytes.length < 20) throw unidentified();
    const view = bigView(bytes);
    const raster = view.getUint32(0), version = view.getUint32(4);
    const width = view.getUint32(8), height = view.getUint32(12), depth = view.getUint32(16);
    if (!width || !height || (depth !== 1 && depth !== 4)) throw unidentified();
    if (version === 2) {
        if (bytes.length < 28 || view.getUint32(20) !== 0x47494d50) throw unidentified(); // GIMP
        if (raster < 27) throw new Error('read length must be non-negative or -1');
    }
    if (width * height > 64 * 1024 * 1024) throw new Error('GBR image exceeds the maximum pixel count');
    const count = width * height * depth;
    // A v2 header of 27 passes -1 to the comment read, consuming the file.
    if ((version === 2 && raster === 27) || count > bytes.length - raster)
        throw new PillowRasterError('not enough image data', 'ValueError');
    return {width, height, mode: depth === 1 ? 'L' : 'RGBA', data: bytes.slice(raster, raster + count)};
}
