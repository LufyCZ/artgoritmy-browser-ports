import {decodeEmfPlusBitmap, hasEmfPlusRecords} from '../letterismus-a-znakova-grafika/other/Ascii Art/port/emf-plus.js';

export function gdiMetafileKind(header) {
    const enhanced = header.length >= 44 && header[0] === 1 && !header[1] && !header[2] && !header[3] &&
        header[40] === 32 && header[41] === 69 && header[42] === 77 && header[43] === 70;
    if (enhanced) return 'emf';
    const placeable = header[0] === 215 && header[1] === 205 && header[2] === 198 && header[3] === 154;
    const raw = (header[0] === 1 || header[0] === 2) && header[1] === 0 && header[2] === 9 &&
        header[3] === 0 && header[4] === 0 && (header[5] === 1 || header[5] === 3);
    return placeable || raw ? 'wmf' : null;
}

export async function decodeGdiMetafileBitmap(buffer, kind, options) {
    const enhanced = kind === 'emf';
    if (enhanced && hasEmfPlusRecords(buffer)) {
        return decodeEmfPlusBitmap(buffer,options?.bitmapPlaybackX86,options?.targetSize);
    }
    const {decodeMetafileBitmap} = await import('../letterismus-a-znakova-grafika/other/ComputatorVision/port/metafile.mjs');
    return decodeMetafileBitmap(buffer, enhanced, options);
}
