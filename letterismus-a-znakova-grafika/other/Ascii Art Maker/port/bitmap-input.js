import { readWindowsBmp } from '../../../../_runtime/gdip-bmp.mjs';
import { decodeWindowsPngRaster } from '../../../../_runtime/gdip-png/DecodeAlpha.mjs';
import { windowsPngDensity } from '../../../../_runtime/gdip-png/MemoryBmp.mjs';
import { decodeImportedJpeg } from '../../../../_runtime/gdip-jpeg/Import.mjs';
import { readImageMetadata } from '../../../../_runtime/gdip-jpeg/Metadata.mjs';
import { readWindowsGif, windowsGifPlayback } from '../../../../_runtime/gif/WindowsRaster.mjs';
import { isTiff, readTiff } from './tiff-input.js';

export async function readBitmap(file, header) {
    if (isTiff(header)) return readTiff(file);
    const bmp = header[0] === 66 && header[1] === 77;
    const png = header[0] === 137 && header[1] === 80 && header[2] === 78 && header[3] === 71;
    const jpeg = header[0] === 255 && header[1] === 216;
    const gif = header[0] === 71 && header[1] === 73 && header[2] === 70;
    if (!(bmp || png || jpeg || gif)) return null;
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const metadata = readImageMetadata(buffer);
    const [x, y] = (metadata.pngDpi ?? metadata.dpi).map(windowsPngDensity);
    const profile = { reduceWindow: true, pixelsPerMeterX: x, pixelsPerMeterY: y };
    if (bmp) {
        const decoded = readWindowsBmp(bytes);
        if (!decoded) return null;
        const { width, height, data, rgb, indexed } = decoded;
        profile.rgb = rgb;
        return { image: { width, height, data, indexed: !!indexed }, profile, sourceSaveBlocked: true };
    }
    if (jpeg) {
        const { width, height, rgba, mode } = await decodeImportedJpeg(bytes, { windowsCmyk: true, recoverEof: true });
        if (!rgba) return null;
        profile.rgb = mode === 'RGB';
        return { image: { width, height, data: rgba, indexed: mode === 'L' }, profile, sourceSaveBlocked: true };
    }
    if (gif) {
        const image = readWindowsGif(bytes);
        if (!image) return null;
        return { image, profile, sourceSaveBlocked: !!image.indexed, playback: windowsGifPlayback(image) };
    }
    const image = await decodeWindowsPngRaster(buffer);
    if (!image) return null;
    image.indexed = !!image.indices && !image.opacity?.length;
    if (image.indexed) {
        profile.indexed = {
            indices: image.indices, palette: image.palette, depth: image.depth === 2 ? 4 : image.depth,
        };
    } else {
        profile.rgb = image.type === 2 && image.depth === 8 && !image.key;
    }
    profile.omitDensity = !metadata.sourcePng?.hasDensity;
    profile.omitSRGB = metadata.sourcePng?.srgb;
    return { image, profile, sourceSaveBlocked: false };
}
