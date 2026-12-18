// Pillow 12.1.0 uses the merged composite when the caller never seeks a layer.
const modes = new Map([
    ['0:1', '1'], ['0:8', 'L'], ['1:8', 'L'], ['2:8', 'P'], ['3:8', 'RGB'],
    ['4:8', 'CMYK'], ['7:8', 'L'], ['8:8', 'L'], ['9:8', 'LAB'],
]);

export function isPSD(bytes) {
    return bytes[0] === 56 && bytes[1] === 66 && bytes[2] === 80 && bytes[3] === 83;
}

export function decodePSD(bytes, filename) {
    const invalid = () => { throw new Error(`cannot identify image file '${filename}'`); };
    const truncated = () => { throw new Error('image file is truncated'); };
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (bytes.length < 26 || view.getUint16(4) !== 1) invalid();
    const storedChannels = view.getUint16(12), height = view.getUint32(14), width = view.getUint32(18);
    const depth = view.getUint16(22);
    let mode = modes.get(`${view.getUint16(24)}:${depth}`);
    if (!mode) invalid();
    if (mode === 'RGB' && storedChannels === 4) mode = 'RGBA';
    const channels = mode.length;
    if (storedChannels < channels) throw new Error('not enough channels');
    if (!width || !height || width * height > 64 * 1024 * 1024) throw new Error('invalid PSD dimensions');

    let pos = 26;
    function section() {
        if (pos + 4 > bytes.length) truncated();
        const n = view.getUint32(pos), start = pos + 4;
        pos = start + n;
        if (pos > bytes.length) truncated();
        return bytes.subarray(start, pos);
    }
    const color = section();
    let palette = null;
    if (mode === 'P' && color.length === 768) {
        palette = new Uint8Array(768);
        for (let i = 0; i < 256; i++) {
            for (let c = 0; c < 3; c++) palette[i * 3 + c] = color[i + c * 256];
        }
    }
    section(); // image resources, including ICC, do not transform the composite
    section(); // layer and mask data are not interpreted unless seeking layers
    if (pos + 2 > bytes.length) truncated();
    const compression = view.getUint16(pos);
    pos += 2;
    if (compression !== 0 && compression !== 1) throw new Error('cannot load this image');
    const stride = depth === 1 ? Math.ceil(width / 8) : width;
    const offsets = [];
    if (compression === 0) {
        for (let c = 0; c < channels; c++) offsets.push(pos + c * stride * height);
    } else {
        // Pillow counts only the channels used by its mode. In RGB files
        // with 5+ bands the unused count entries remain ahead of the raster.
        let next = pos + 2 * height * channels;
        if (next > bytes.length) truncated();
        for (let c = 0; c < channels; c++) {
            offsets.push(next);
            for (let y = 0; y < height; y++, pos += 2) next += view.getUint16(pos);
        }
    }
    const data = new Uint8Array(width * height * channels);
    const row = new Uint8Array(stride);
    for (let c = 0; c < channels; c++) {
        let p = offsets[c];
        for (let y = 0; y < height; y++) {
            if (compression === 0) {
                if (p + stride > bytes.length) truncated();
                row.set(bytes.subarray(p, p + stride));
                p += stride;
            } else {
                // Pillow's PackBits decoder adds complete commands until
                // the row fills. It discards command output past that row.
                for (let x = 0; x < stride;) {
                    if (p >= bytes.length) truncated();
                    const opcode = bytes[p++];
                    if (opcode === 128) continue;
                    if (opcode < 128) {
                        const count = opcode + 1, use = Math.min(stride - x, count);
                        if (p + count > bytes.length) truncated();
                        row.set(bytes.subarray(p, p + use), x);
                        x += use;
                        p += count;
                    } else {
                        if (p >= bytes.length) truncated();
                        const end = Math.min(x + 257 - opcode, stride);
                        row.fill(bytes[p++], x, end);
                        x = end;
                    }
                }
            }
            for (let x = 0; x < width; x++) {
                let value = depth === 1 ? ((row[x >>> 3] >> (7 - (x & 7))) & 1) * 255 : row[x];
                if (mode === 'CMYK') value ^= 255;
                data[(y * width + x) * channels + c] = value;
            }
        }
    }
    return {width, height, mode, data, palette};
}
