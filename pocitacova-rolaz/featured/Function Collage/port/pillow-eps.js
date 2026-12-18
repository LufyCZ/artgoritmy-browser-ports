import {PillowRasterError} from './pillow-errors.js';
import {decodeNetpbm} from './pillow-netpbm.js';

const unidentified = filename => new Error(`cannot identify image file '${filename}'`);
const maxPixels = 64 * 1024 * 1024;
const latin1 = new TextDecoder('latin1');
const epsBinaryMagic = 0xc6d3d0c5;
const startsPostScript = bytes => bytes[0] === 37 && bytes[1] === 33 && bytes[2] === 80 && bytes[3] === 83;

export function isEPS(bytes) {
    return startsPostScript(bytes) || (bytes.length >= 4 &&
        new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true) === epsBinaryMagic);
}

function epsGeometry(bytes, filename) {
    const invalid = () => { throw unidentified(filename); };
    const plain = startsPostScript(bytes);
    if (!plain && bytes.length < 12) invalid();
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = plain ? 0 : view.getUint32(4, true);
    let bbox, imageSize, initialMode = 'RGB';
    let inHeader = true, adobe = false, bboxField = false, deferredBBox = false, inTrailer = false;
    let pendingHeaderLine = '';
    const requireHeader = () => { if (!adobe || !bboxField) invalid(); };

    while (offset < bytes.length) {
        const start = offset;
        while (offset < bytes.length && bytes[offset] !== 10 && bytes[offset] !== 13) offset++;
        const length = offset - start;
        const terminator = bytes[offset++];
        const crlf = terminator === 13 && bytes[offset] === 10;
        if (crlf) offset++;
        if (!length && !pendingHeaderLine) continue;
        if (length + pendingHeaderLine.length > 255) {
            if (pendingHeaderLine.startsWith('%') || (!pendingHeaderLine && bytes[start] === 37)) invalid();
            if (inHeader) requireHeader();
            inHeader = false;
            pendingHeaderLine = '';
            continue;
        }
        const line = pendingHeaderLine + latin1.decode(bytes.subarray(start, start + length));
        pendingHeaderLine = '';
        if (inHeader) {
            if (!line.startsWith('%') || line.startsWith('%%EndComments')) {
                requireHeader();
                inHeader = false;
                // Pillow clears this line on the next delimiter. A single
                // newline leaves its prefix attached to the following line.
                if (!crlf) pendingHeaderLine = line;
                continue;
            }
            if (/^%!PS-Adobe[^:]*$/.test(line)) adobe = true;
        } else if (line.startsWith('%%EOF')) break;

        if (inHeader || inTrailer && deferredBBox) {
            const box = /^%%BoundingBox:[ \t]*(.*)$/.exec(line)?.[1];
            if (box !== undefined) {
                bboxField = true;
                if (box === '(atend)') deferredBBox = true;
                else if (!bbox || inTrailer) {
                    const values = box.trim().split(/\s+/).map(Number);
                    if (values.every(Number.isFinite)) bbox = values.map(Math.trunc);
                }
            }
        } else if (line.startsWith('%ImageData:') && !imageSize) {
            const values = line.slice(11).trim().split(/\s+/, 4);
            if (values.length < 4) {
                throw new Error(`not enough values to unpack (expected 4, got ${values.length})`);
            }
            const [columns, rows, depth, mode] = values.map(Number);
            if (depth !== 1 && depth !== 8) break;
            if (depth === 8 && ![1, 2, 3, 4].includes(mode)) invalid();
            imageSize = [columns, rows];
            initialMode = depth === 1 ? '1' : ['L','LAB','RGB','CMYK'][mode - 1];
        } else if (line.startsWith('%%Trailer')) inTrailer = true;
        else if (line.startsWith('%%BeginBinary:')) {
            const count = Number(line.slice(14));
            if (!Number.isSafeInteger(count) || count < 0) invalid();
            offset += count;
        }
    }
    if (inHeader) requireHeader();
    if (!bbox?.length) throw new Error('cannot determine EPS bounding box');
    if (bbox.length < 4) invalid();
    const [left, bottom, right, top] = bbox;
    const boxWidth = right - left, boxHeight = top - bottom;
    const [width, height] = imageSize ?? [boxWidth, boxHeight];
    if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) invalid();
    if (width * height > maxPixels) throw new Error('EPS image exceeds the maximum pixel count');
    if (!boxWidth || !boxHeight) throw new PillowRasterError('float division by zero', 'ZeroDivisionError');
    return {width, height, left, bottom, xDpi:72 * width / boxWidth, yDpi:72 * height / boxHeight, initialMode};
}

let runner;
async function loadGhostscript() {
    runner ??= import('../../../../_runtime/ghostscript/index.mjs').then(module => module.load())
        .catch(error => { runner = undefined; throw error; });
    return runner;
}

export async function decodeEPS(bytes, filename) {
    const {width, height, left, bottom, xDpi, yDpi, initialMode} = epsGeometry(bytes, filename);
    try {
        const ghostscript = await loadGhostscript();
        const input = '/input.eps', output = '/output.pnm';
        const result = await ghostscript.exec([
            '-q', `-g${width}x${height}`, `-r${xDpi.toFixed(6)}x${yDpi.toFixed(6)}`,
            '-dBATCH', '-dNOPAUSE', '-dSAFER', '-sDEVICE=pnmraw', `-sOutputFile=${output}`,
            '-c', `${-left} ${-bottom} translate`, '-f', input, '-c', 'showpage',
        ], {files:[{name:input, data:bytes}], outputs:[output], timeoutMs:15000});
        if (!result.files[0]) throw new Error('Ghostscript produced no EPS raster');
        const raster = decodeNetpbm(result.files[0].data, filename);
        if (initialMode === 'RGB' && raster.mode !== 'RGB') {
            raster.thumbnailError = `No packer found from ${raster.mode} to RGB`;
        }
        return raster;
    } catch (error) {
        const code = /^Ghostscript CLI exited with code (\d+)/.exec(error.message)?.[1];
        throw new PillowRasterError(code === undefined ? error.message : `Ghostscript exited with code ${code}`);
    }
}
