import {deflate} from '../pako/deflate.mjs';

const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const table = Uint32Array.from({length: 256}, (_, n) => {
    for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
});
export function crc32(bytes) {
    let crc = -1;
    for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ table[(crc ^ bytes[i]) & 255];
    return (crc ^ -1) >>> 0;
}
function chunk(type, payload) {
    const bytes = new Uint8Array(12 + payload.length), view = new DataView(bytes.buffer);
    view.setUint32(0, payload.length);
    for (let i = 0; i < 4; i++) bytes[i + 4] = type.charCodeAt(i);
    bytes.set(payload, 8);
    view.setUint32(bytes.length - 4, crc32(bytes.subarray(4, bytes.length - 4)));
    return bytes;
}

// Java 8 ImageIO's default PNG output for an 8-bit straight ARGB image.
// Under alpha, samples are passed through as supplied, not color managed.
export function encodeImageIORGBA({width, height, data}) {
    const stride = width * 4, raw = new Uint8Array((stride + 1) * height);
    for (let y = 0; y < height; y++) raw.set(data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
    return encodePNG(width, height, raw, 6);
}

// Java 8's opaque TYPE_INT_RGB writer also uses filter None, with three
// samples per pixel. The caller supplies RGBA read back from an opaque canvas.
export function encodeImageIORGB({width, height, data}) {
    const stride = width * 3, raw = new Uint8Array((stride + 1) * height);
    for (let y = 0, i = 0; y < height; y++) {
        for (let x = 0, p = y * (stride + 1) + 1; x < width; x++, i += 4) {
            raw[p++] = data[i]; raw[p++] = data[i + 1]; raw[p++] = data[i + 2];
        }
    }
    return encodePNG(width, height, raw, 2);
}

function encodePNG(width, height, raw, colorType) {
    const bytes = deflate(raw, {level: 9});
    const ihdr = new Uint8Array(13), view = new DataView(ihdr.buffer);
    view.setUint32(0, width); view.setUint32(4, height); ihdr[8] = 8; ihdr[9] = colorType;
    const blocks = [signature, chunk('IHDR', ihdr)];
    for (let i = 0; i < bytes.length; i += 32768) blocks.push(chunk('IDAT', bytes.subarray(i, i + 32768)));
    blocks.push(chunk('IEND', []));
    return new Blob(blocks, {type: 'image/png'});
}
