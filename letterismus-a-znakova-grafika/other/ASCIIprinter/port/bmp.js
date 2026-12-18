// Qt 5.0.2's BMP reader left-aligns 16-bit channel samples instead of
// replicating their high bits. QImage::pixel also exposes RGB even when
// an input has an alpha field. Decode those paths without a browser surface.
export function decodeQtBmp(bytes) {
    if (bytes[0] !== 0x42 || bytes[1] !== 0x4d || bytes.length < 54) return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const u32 = offset => view.getUint32(offset, true);
    const header = u32(14), bits = view.getUint16(28, true), compression = u32(30);
    if (![40, 108, 124].includes(header) ||
        !(bits === 16 && compression === 0 || (bits === 16 || bits === 32) && compression === 3))
        return null;

    const origin = u32(10);
    const width = view.getInt32(18, true);
    const signedHeight = view.getInt32(22, true), height = Math.abs(signedHeight);
    const stride = Math.ceil(width * bits / 32) * 4;
    const minimum = 14 + header + (header === 40 && compression === 3 ? 12 : 0);
    if (width <= 0 || !height || width * height > 0x1fffffff ||
        view.getUint16(26, true) !== 1 || origin < minimum || stride * height > bytes.length - origin)
        throw new Error('Invalid BMP raster');

    const masks = compression === 3 ? [u32(54), u32(58), u32(62)] : [0x7c00, 0x03e0, 0x001f];
    if (masks[0] & masks[1] || masks[0] & masks[2] || masks[1] & masks[2]) return null;
    const channels = [];
    for (const mask of masks) {
        if (!mask || bits === 16 && mask > 0xffff) return null;
        const shift = 31 - Math.clz32(mask & -mask), field = mask >>> shift;
        const size = 32 - Math.clz32(field);
        if (size > 8 || field !== (1 << size) - 1) return null;
        channels.push({ mask, shift, expand: 8 - size });
    }

    const data = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) {
        const row = origin + (signedHeight < 0 ? y : height - 1 - y) * stride;
        for (let x = 0; x < width; x++) {
            const raw = bits === 16 ? view.getUint16(row + x * 2, true) : u32(row + x * 4);
            const dest = (y * width + x) * 4;
            for (let c = 0; c < 3; c++) {
                const { mask, shift, expand } = channels[c];
                data[dest + c] = ((raw & mask) >>> shift) << expand;
            }
            data[dest + 3] = 255; // ASCIIprinter averages RGB only.
        }
    }
    return { width, height, data };
}
