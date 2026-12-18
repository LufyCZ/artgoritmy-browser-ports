import {decodeJpeg,JpegTruncatedError} from '../../../../_runtime/libjpeg/decoder.mjs';
import {isFrame} from '../../../../_runtime/libjpeg/header.mjs';
import {PillowRasterError} from './pillow-errors.js';

export {
    jpegDecoderURL,
    initializeJpegDecoder as initializePillowJpeg,
    decodeJpeg as decodePillowJpeg,
} from '../../../../_runtime/libjpeg/decoder.mjs';

// Pillow reads through the first scan header when it identifies a JPEG.
// The GUI catches failures in that step separately from thumbnail decoding.
function checkJpegHeader(bytes, filename) {
    const unidentified = () => new Error(`cannot identify image file '${filename}'`);
    if (bytes[2] !== 255) throw unidentified();
    let offset = 2, frame = false;
    while (offset < bytes.length) {
        if (bytes[offset++] !== 255) continue;
        while (bytes[offset] === 255) offset++;
        const marker = bytes[offset++];
        if (marker === 0 || marker === 0xc8 || marker >= 0xd0 && marker <= 0xd9 ||
            marker >= 0xf0 && marker <= 0xfd) continue;
        if (!(marker >= 0xc0 && marker <= 0xef || marker === 0xfe) ||
            offset + 2 > bytes.length) throw unidentified();
        const size = (bytes[offset] << 8) | bytes[offset + 1];
        if (size < 2) throw unidentified();
        if (offset + size > bytes.length) throw new Error('Truncated File Read');
        if (isFrame(marker) || marker === 0xde) {
            const precision = bytes[offset + 2], components = bytes[offset + 7];
            frame = size >= 8 && precision === 8 && [1,3,4].includes(components);
            if (!frame) throw unidentified();
        }
        if (marker === 0xda) {
            if (!frame) throw unidentified();
            return;
        }
        offset += size;
    }
    throw unidentified();
}

export async function openPillowJpeg(bytes, filename) {
    try {
        return await decodeJpeg(bytes);
    } catch (error) {
        checkJpegHeader(bytes, filename);
        if (error instanceof JpegTruncatedError) {
            throw new PillowRasterError(`image file is truncated (${error.unprocessedBytes} bytes not processed)`);
        }
        throw new PillowRasterError(error.message);
    }
}
