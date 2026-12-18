const adam7 = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4],
    [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];

function paeth(a, b, c) {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

// Decode only the on-disk samples. Color, palette and error policy belong to
// each application's original reader.
export async function pngScanlines(parts, width, height, channels, depth, interlaced) {
    const passes = (interlaced ? adam7 : [[0, 0, 1, 1]]).map(([x, y, dx, dy]) => ({
        x, y, dx, dy, w: Math.ceil((width - x) / dx), h: Math.ceil((height - y) / dy),
    })).filter(pass => pass.w > 0 && pass.h > 0);
    const rowBytes = w => Math.ceil(w * channels * depth / 8);
    const bpp = Math.ceil(channels * depth / 8);
    const expected = passes.reduce((sum, pass) => sum + (rowBytes(pass.w) + 1) * pass.h, 0);
    const raw = new Uint8Array(expected);
    const reader = new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    let written = 0;
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (written + value.length > expected) return null;
            raw.set(value, written);
            written += value.length;
        }
    } finally { await reader.cancel(); }
    if (written !== expected) return null;

    // Each Adam7 pass starts a new filter history. Run this once before
    // constructing the iterator so an invalid filter rejects the whole image.
    let pos = 0;
    for (const { w, h } of passes) {
        const stride = rowBytes(w);
        for (let row = 0; row < h; row++, pos += stride) {
            const filter = raw[pos++];
            if (filter > 4) return null;
            if (!filter) continue;
            for (let i = 0; i < stride; i++) {
                const a = i >= bpp ? raw[pos + i - bpp] : 0;
                const prev = pos + i - stride - 1;
                const b = row ? raw[prev] : 0, c = row && i >= bpp ? raw[prev - bpp] : 0;
                raw[pos + i] += filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >>> 1 : paeth(a, b, c);
            }
        }
    }
    return (function* () {
        let start = 0;
        for (const { x, y, dx, dy, w, h } of passes) {
            const stride = rowBytes(w);
            for (let row = 0; row < h; row++) {
                start++;
                yield { x, y: y + row * dy, dx, w, bytes: raw.subarray(start, start + stride) };
                start += stride;
            }
        }
    })();
}
