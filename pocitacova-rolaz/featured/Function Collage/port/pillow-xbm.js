// Pillow 12.1.0 identifies the prologue in 16 bytes, then reads up to
// 512 bytes for width, height, optional cursor hotspot and the bit array.
const prefix = /^[\t\n\v\f\r ]*#define/;
const header = /^[\t\n\v\f\r ]*#define[ \t]+[^\n]*_width[ \t]+([0-9]+)[\r\n]+#define[ \t]+[^\n]*_height[ \t]+([0-9]+)[\r\n]+(?:#define[ \t]+[^_]*_x_hot[ \t]+([0-9]+)[\r\n]+#define[ \t]+[^_]*_y_hot[ \t]+([0-9]+)[\r\n]+)?[\s\S]*_bits\[\]/;
const text = bytes => String.fromCharCode(...bytes);
export const isXBM = bytes => prefix.test(text(bytes.subarray(0, 16)));

function nibble(code) {
    if (code >= 48 && code <= 57) return code - 48;
    code |= 32;
    return code >= 97 && code <= 102 ? code - 87 : 0;
}

export function decodeXBM(bytes, filename) {
    const match = header.exec(text(bytes.subarray(0, 512)));
    if (!match) throw new Error(`cannot identify image file '${filename}'`);
    const width = Number(match[1]), height = Number(match[2]);
    if (!width || !height || width * height > 64 * 1024 * 1024) throw new Error('invalid XBM dimensions');
    let pos = match[0].length;
    const data = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x += 8) {
            // The original scans for a lower-case x, not a C numeric
            // token. It reads two nibbles and maps non-hex digits to zero.
            pos = bytes.indexOf(120, pos);
            if (pos < 0 || pos + 2 >= bytes.length) {
                const left = pos < 0 ? 0 : bytes.length - pos;
                throw new Error(`image file is truncated (${left} bytes not processed)`);
            }
            const value = (nibble(bytes[pos + 1]) << 4) | nibble(bytes[pos + 2]);
            pos += 3;
            for (let i = 0; i < Math.min(width - x, 8); i++) {
                data[y * width + x + i] = ((value >>> i) & 1) * 255;
            }
        }
    }
    const hotspot = match[3] === undefined ? undefined : [Number(match[3]), Number(match[4])];
    return {width, height, mode: '1', data, hotspot};
}
