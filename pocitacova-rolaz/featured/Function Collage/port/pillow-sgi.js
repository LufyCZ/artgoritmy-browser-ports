const headerSize = 512;
const modes = {1: 'L', 3: 'RGB', 4: 'RGBA'};

export function decodeSGI(bytes) {
    const invalid = () => { throw new Error('invalid SGI image'); };
    if (bytes.length < headerSize) invalid();
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const storage = bytes[2], bpc = bytes[3], dim = view.getUint16(4);
    const width = view.getUint16(6), height = view.getUint16(8), bands = view.getUint16(10);
    if (view.getUint16(0) !== 474 || !width || !height || !modes[bands] ||
        (bpc !== 1 && bpc !== 2) || (storage !== 0 && storage !== 1) ||
        (bands === 1 ? dim !== 1 && dim !== 2 : dim !== 3)) invalid();
    const rows = height * bands, length = width * rows;
    if (storage ? headerSize + 8 * rows > bytes.length : headerSize + bpc * length > bytes.length) invalid();
    const data = new Uint8Array(length);
    for (let band = 0; band < bands; band++) for (let row = 0; row < height; row++) {
        const index = band * height + row;
        // SGI stores separate bottom-up planes. Pillow uses the high byte for
        // 16-bit samples and returns ordinary 8-bit L, RGB, or RGBA.
        let dest = (height - 1 - row) * width * bands + band;
        if (storage === 0) {
            let src = headerSize + index * width * bpc;
            for (let x = 0; x < width; x++, src += bpc, dest += bands) data[dest] = bytes[src];
        } else {
            let src = view.getUint32(headerSize + 4 * index);
            const end = src + view.getUint32(headerSize + 4 * (rows + index));
            if (src < headerSize || end > bytes.length) invalid();
            let x = 0;
            while (src + bpc <= end) {
                const packet = bytes[src + bpc - 1], count = packet & 127;
                src += bpc;
                if (!count) break;
                const literal = packet & 128;
                if (x + count > width || src + (literal ? count : 1) * bpc > end) invalid();
                for (let i = 0; i < count; i++, dest += bands) {
                    data[dest] = bytes[src];
                    if (literal) src += bpc;
                }
                if (!literal) src += bpc;
                x += count;
            }
            if (x !== width) invalid();
        }
    }
    return {width, height, mode: modes[bands], data};
}

export function encodeSGI(im, filename) {
    const {width, height, mode, data} = im, bands = mode.length;
    if (mode !== modes[bands] || width < 1 || height < 1 || width > 65535 || height > 65535)
        throw new Error('unsupported SGI image');
    const bytes = new Uint8Array(headerSize + width * height * bands);
    const view = new DataView(bytes.buffer);
    view.setUint16(0, 474);
    bytes[3] = 1;
    view.setUint16(4, bands === 1 ? (height === 1 ? 1 : 2) : 3);
    view.setUint16(6, width);
    view.setUint16(8, height);
    view.setUint16(10, bands);
    view.setUint32(16, 255);
    const base = filename.split(/[\\/]/).at(-1).replace(/\.[^.]*$/, '');
    const name = base.replace(/[^\x00-\x7f]/g, '').slice(0, 79);
    bytes.set(new TextEncoder().encode(name), 24);
    let dest = headerSize;
    for (let band = 0; band < bands; band++) for (let y = height - 1; y >= 0; y--) {
        let src = y * width * bands + band;
        for (let x = 0; x < width; x++, src += bands) bytes[dest++] = data[src];
    }
    return bytes;
}
