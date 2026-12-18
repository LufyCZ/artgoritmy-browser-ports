export function isSunRaster(bytes) {
    return bytes[0] === 0x59 && bytes[1] === 0xa6 && bytes[2] === 0x6a && bytes[3] === 0x95;
}

export function decodeSunRaster(bytes, filename) {
    const invalid = () => { throw new Error(`cannot identify image file '${filename}'`); };
    const truncated = remaining => { throw new Error(`image file is truncated (${remaining} bytes not processed)`); };
    if (bytes.length < 32) invalid();
    const header = new DataView(bytes.buffer, bytes.byteOffset, 32);
    const width = header.getUint32(4), height = header.getUint32(8), depth = header.getUint32(12);
    const kind = header.getUint32(20), mapType = header.getUint32(24), mapLength = header.getUint32(28);
    if (!width || !height || ![1, 4, 8, 24, 32].includes(depth) || kind > 5 ||
        mapLength > 1024 || (mapLength && mapType !== 1)) invalid();
    if (width * height > 64 * 1024 * 1024) throw new Error('invalid Sun Raster dimensions');

    const channels = depth >= 24 ? 3 : 1;
    const mode = channels === 3 ? 'RGB' : depth === 1 ? '1' : mapLength ? 'P' : 'L';
    let palette = null;
    const offset = 32 + mapLength;
    if (mapLength) {
        if (mode !== 'P') throw new Error('unrecognized image mode');
        const colors = Math.floor(Math.min(mapLength, bytes.length - 32) / 3);
        if (colors > 256) throw new Error('invalid palette size');
        palette = new Uint8Array(768);
        for (let i = 0; i < colors; i++) {
            for (let c = 0; c < 3; c++) palette[3*i+c] = bytes[32+c*colors+i];
        }
    }

    const rowBytes = Math.ceil(width * depth / 8);
    let rows = bytes.subarray(offset), stride = rowBytes + (rowBytes % 2);
    if (kind === 2) {
        // Pillow's RLE decoder emits packed rows. Runs can cross row boundaries.
        stride = rowBytes;
        const expanded = new Uint8Array(stride * height);
        for (let i = 0, pos = 0; pos < expanded.length;) {
            if (i === rows.length) truncated(0);
            let value = rows[i++], count = 1;
            if (value === 128) {
                if (i === rows.length) truncated(1);
                const extra = rows[i++];
                if (extra) {
                    if (i === rows.length) truncated(2);
                    count += extra;
                    value = rows[i++];
                }
            }
            const end = Math.min(pos + count, expanded.length);
            if (count === 1) expanded[pos] = value;
            else expanded.fill(value, pos, end);
            pos = end;
        }
        rows = expanded;
    } else if (rows.length < (height - 1) * stride + rowBytes) {
        // A complete last row needs no alignment byte.
        truncated(rows.length % stride);
    }

    const rgb = kind === 3, data = new Uint8Array(width * height * channels);
    for (let y = 0, dst = 0; y < height; y++) {
        const row = y * stride;
        for (let x = 0; x < width; x++) {
            if (depth === 1) data[dst++] = rows[row + (x >> 3)] & (128 >> (x & 7)) ? 0 : 255;
            else if (depth === 4) {
                const index = (rows[row + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15;
                data[dst++] = mode === 'P' ? index : index * 17;
            } else if (depth === 8) data[dst++] = rows[row + x];
            else {
                const src = row + x * (depth / 8);
                data[dst++] = rows[src + (rgb ? 0 : 2)];
                data[dst++] = rows[src + 1];
                data[dst++] = rows[src + (rgb ? 2 : 0)];
            }
        }
    }
    return {width, height, mode, data, palette};
}
