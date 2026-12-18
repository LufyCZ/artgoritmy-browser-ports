import { decodeTIFF } from '../../../../_runtime/tiff/GdiDecode.mjs';
import { normalizeGdiTiffRaster } from '../../../../_runtime/tiff/GdiRaster.mjs';
import { windowsPngDensity } from '../../../../_runtime/gdip-png/MemoryBmp.mjs';
import { windowsWideStampSample } from './wide-tiff-stamp.js';

export function isTiff(header) {
    return (header[0] === 73 && header[1] === 73 && header[2] === 42 && header[3] === 0)
        || (header[0] === 77 && header[1] === 77 && header[2] === 0 && header[3] === 42);
}

export async function readTiff(file) {
    const decoded = await decodeTIFF(await file.arrayBuffer(), {
        sourceProfile: true, windowsCmyk: true,
    });
    const gray16 = decoded.source.depth === 16 && [0, 1].includes(decoded.source.photo);
    const cmyk8 = decoded.source.photo === 5 && decoded.source.depth === 8;
    const image = normalizeGdiTiffRaster(decoded);
    const source = image.source;
    const [x, y] = (source?.dpi ?? [96, 96]).map(dpi => {
        return windowsPngDensity(source?.unit === 3 ? dpi * 2.54 : dpi);
    });
    const profile = {
        rgb: cmyk8 || ([2, 6].includes(source.photo) && source.samples === 3),
        reduceWindow: true, pixelsPerMeterX: x, pixelsPerMeterY: y,
    };
    if (source?.indices) {
        const { depth, photo, palette } = source;
        if (photo === 3) {
            const count = 2 ** depth;
            profile.indexed = {
                depth: depth === 2 ? 4 : depth,
                palette: Uint8Array.from({ length: count * 3 }, (_, i) =>
                    Math.floor(palette[(i % 3) * count + Math.floor(i / 3)] / 257)),
                indices: source.indices,
            };
        } else {
            const count = depth === 1 ? 2 : 256;
            profile.indexed = {
                depth: depth === 1 ? 1 : 8,
                palette: Uint8Array.from({ length: count * 3 }, (_, i) => Math.floor(i / 3) * (count === 2 ? 255 : 1)),
                indices: Uint8Array.from({ length: image.width * image.height }, (_, i) =>
                    depth === 1 ? image.data[i * 4] >>> 7 : image.data[i * 4]),
                whiteTail: depth === 1,
            };
        }
    } else if (source?.photo === 2 && source.depth === 16 && source.wideSamples) {
        profile.wide = { channels: 3, samples: Uint16Array.from(source.wideSamples, windowsWideStampSample) };
    }
    // On the legacy CLR, as-loaded RGB and wide grayscale TIFFs can
    // reject PNG Save. Stamping or replacing the PictureBox bitmap clears it.
    // CMYK can be saved, but Graphics.FromImage rejects the loaded format.
    return {
        image, profile,
        sourceSaveBlocked: gray16 || (profile.rgb && !cmyk8),
        sourceGraphicsError: cmyk8 ? 'Out of memory.' : null,
    };
}
