import {PillowRasterError} from './pillow-errors.js';

const unidentified = filename => new Error(`cannot identify image file '${filename}'`);
const maxPixels = 64 * 1024 * 1024;
const allowedRecord = record => record >= 1 && record <= 9 || record === 240;

export function isIPTC(bytes) {
    return bytes[0] === 0x1c && allowedRecord(bytes[1]);
}

function readInteger(bytes) {
    let value = 0;
    for (const byte of bytes.subarray(-4)) value = 256 * value + byte;
    return value;
}

function fieldAt(bytes, offset) {
    const header = bytes.subarray(offset, offset + 5);
    if (header.every(byte => byte === 0)) return null;
    if (header.length < 3) throw new PillowRasterError('index out of range', 'IndexError');
    if (!isIPTC(header)) {
        throw new PillowRasterError('invalid IPTC/NAA file', 'SyntaxError');
    }
    if (header.length === 3) throw new PillowRasterError('index out of range', 'IndexError');
    const sizeFlag = header[3];
    if (sizeFlag > 132) throw new PillowRasterError('illegal field length in IPTC/NAA file');
    if (sizeFlag < 128 && header.length === 4) {
        throw new PillowRasterError(
            'unpack_from requires a buffer of at least 5 bytes for unpacking 2 bytes at offset 3 (actual buffer size is 4)',
            'error',
        );
    }
    const start = offset + 5 + Math.max(0, sizeFlag - 128);
    const size = sizeFlag > 128 ? readInteger(bytes.subarray(offset + 5, start))
        : sizeFlag === 128 ? 0 : sizeFlag * 256 + header[4];
    const next = Math.min(start + size, bytes.length);
    return {tag:header[1] * 256 + header[2], payload:bytes.subarray(start, next), next};
}

export async function decodeIPTC(bytes, filename, openEmbedded) {
    const fields = new Map(), duplicates = new Set();
    const imageTag = 8 * 256 + 10;
    let offset = 0;
    let field;
    try {
        while ((field = fieldAt(bytes, offset)) && field.tag !== imageTag) {
            if (fields.has(field.tag)) duplicates.add(field.tag);
            else fields.set(field.tag, field.payload);
            offset = field.next;
        }
    } catch (error) {
        if (['SyntaxError','IndexError','error'].includes(error.name)) throw unidentified(filename);
        throw new Error(error.message);
    }
    const description = dataset => {
        const key = 3 * 256 + dataset;
        if (duplicates.has(key) || !fields.get(key)?.length) throw unidentified(filename);
        return fields.get(key);
    };
    const [layers, component] = description(60);
    const mode = layers === 1 && component === 0 ? 'L'
        : layers === 3 && component ? 'RGB' : layers === 4 && component ? 'CMYK' : null;
    if (!mode) throw unidentified(filename);
    const width = readInteger(description(20)), height = readInteger(description(30));
    if (!width || !height) throw unidentified(filename);
    if (width * height > maxPixels) throw new Error('IPTC image exceeds the maximum pixel count');
    const compressionField = 120;
    const compression = fields.has(3 * 256 + compressionField) ? readInteger(description(compressionField)) : 0;
    if (compression !== 1 && compression !== 5) throw new Error('Unknown IPTC image compression');
    const band = mode === 'L' ? null : fields.has(3 * 256 + 65) ? description(65)[0] - 1 : 0;
    if (!field) throw new PillowRasterError('cannot load this image');

    const chunks = [];
    for (; field?.tag === imageTag; field = fieldAt(bytes, field.next)) chunks.push(field.payload);
    const size = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const pixels = width * height;
    let decoded;
    if (compression === 1) {
        if (size < pixels) throw new PillowRasterError(`image file is truncated (${size % width} bytes not processed)`);
        const data = new Uint8Array(pixels);
        let position = 0;
        for (const chunk of chunks) {
            if (position === pixels) break;
            const samples = chunk.subarray(0, pixels - position);
            data.set(samples, position);
            position += samples.length;
        }
        decoded = {width, height, mode:'L', data};
    } else {
        const data = new Uint8Array(size);
        let position = 0;
        for (const chunk of chunks) {
            data.set(chunk, position);
            position += chunk.length;
        }
        try {
            decoded = await openEmbedded(data);
        } catch (error) {
            if (error.message.startsWith('cannot identify image file')) {
                throw new PillowRasterError('cannot identify image file <_io.BytesIO>', 'UnidentifiedImageError');
            }
            throw new PillowRasterError(error.message, error instanceof PillowRasterError ? error.name : 'OSError');
        }
    }
    if (band !== null) {
        const target = band < 0 ? mode.length + band : band;
        if (target >= mode.length) throw new PillowRasterError('list assignment index out of range', 'IndexError');
        if (decoded.mode !== 'L') throw new PillowRasterError('image has wrong mode', 'ValueError');
        const data = new Uint8Array(decoded.width * decoded.height * mode.length);
        for (let i = 0; i < decoded.data.length; i++) data[i * mode.length + target] = decoded.data[i];
        decoded = {width:decoded.width, height:decoded.height, mode, data};
    }
    if (decoded.width === width && decoded.height === height && decoded.mode === mode) return decoded;
    // Pillow retains the IPTC header dimensions even when the loaded
    // image core has a different size or sample mode.
    return {width, height, mode, data:decoded.data, raster:decoded};
}
