// Grayscale coverage of individual GDI+ DrawString cells from the stock
// Windows renderer. These are output measurements, not fonts or outlines.
const FONTSIZES = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50];
const SIZE_OFFSETS = new Map();
// Match the size-major ranges in probe-unicode-coverage.ps1.
const UNICODE_RANGES = [[0x0100,0x017f], [0x0370,0x03ff], [0x0400,0x04ff]];
const ART_RANGES = [[0x2000,0x206f], [0x2500,0x25ff]];
const ADDITIONAL_RANGES = [[0x2190,0x22ff], [0x2700,0x27bf], [0x2800,0x28ff]];
const EXTENDED_SCRIPT_RANGES = [[0x0180,0x036f], [0x0500,0x052f], [0x0590,0x06ff], [0x1e00,0x1fff]];
const countCodes = ranges => ranges.reduce((sum,[first,last]) => sum + last-first+1, 0);
const EXTENDED_COUNT = countCodes(UNICODE_RANGES);
const ART_COUNT = countCodes(ART_RANGES);
const ADDITIONAL_COUNT = countCodes(ADDITIONAL_RANGES);
const EXTENDED_SCRIPT_COUNT = countCodes(EXTENDED_SCRIPT_RANGES);
let squareSum = 0;
for (const size of FONTSIZES) {
    SIZE_OFFSETS.set(size, squareSum);
    squareSum += size * size;
}

async function loadMasks(name, count) {
    const response = await fetch(new URL(name, import.meta.url));
    if (!response.ok || !response.body) throw new Error('Unable to load native glyph coverage');
    const body = response.body.pipeThrough(new DecompressionStream('gzip'));
    const coverage = new Uint8Array(await new Response(body).arrayBuffer());
    if (coverage.length !== squareSum * count) throw new Error('Invalid native glyph coverage');
    return coverage;
}

export async function loadGdiCoverage() {
    const [base, extended, art, additional, extendedScripts] = await Promise.all([
        loadMasks('./gdi-coverage.bin.gz', 256),
        loadMasks('./gdi-unicode-coverage.bin.gz', EXTENDED_COUNT),
        loadMasks('./gdi-art-symbols.bin.gz', ART_COUNT),
        loadMasks('./gdi-additional-symbols.bin.gz', ADDITIONAL_COUNT),
        loadMasks('./gdi-extended-scripts.bin.gz', EXTENDED_SCRIPT_COUNT),
    ]);
    return {base, extended, art, additional, extendedScripts};
}

function rangeCoverage(bytes, ranges, count, code, offset, area) {
    let slot = 0;
    for (const [first,last] of ranges) {
        if (code >= first && code <= last) {
            const begin = offset * count + (slot + code-first) * area;
            return bytes.subarray(begin, begin + area);
        }
        slot += last-first+1;
    }
    return null;
}

export function glyphCoverage(coverage, size, code) {
    if (!coverage || !SIZE_OFFSETS.has(size) || !Number.isInteger(code) || code < 0) return null;
    const area = size * size, offset = SIZE_OFFSETS.get(size);
    if (code < 256) {
        const begin = offset * 256 + code * area;
        return coverage.base.subarray(begin, begin + area);
    }
    return rangeCoverage(coverage.extended, UNICODE_RANGES, EXTENDED_COUNT, code, offset, area)
        ?? rangeCoverage(coverage.art, ART_RANGES, ART_COUNT, code, offset, area)
        ?? rangeCoverage(coverage.additional, ADDITIONAL_RANGES, ADDITIONAL_COUNT, code, offset, area)
        ?? rangeCoverage(coverage.extendedScripts, EXTENDED_SCRIPT_RANGES, EXTENDED_SCRIPT_COUNT, code, offset, area);
}

export function stampCoverage(data, width, height, ink, mask, size) {
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const coverage = mask[y * size + x];
        if (!coverage) continue;
        const offset = (y * width + x) * 4;
        for (let c = 0; c < 3; c++)
            data[offset + c] = Math.round(ink[c] * coverage / 255) +
                Math.round(data[offset + c] * (255 - coverage) / 255);
    }
}
