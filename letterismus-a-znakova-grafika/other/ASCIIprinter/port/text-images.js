import { x11Colors } from './x11-colors.js';

const space = n => n === 32 || (n >= 9 && n <= 13);
const digit = n => n >= 48 && n <= 57;
const ascii = new TextDecoder('windows-1252');
const image = (width, height) => {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > 64 * 1024 * 1024)
        throw Error('Invalid image dimensions');
    return { width, height, data: new Uint8Array(width * height * 4) };
};

export function decodePnm(bytes) {
    const kind = bytes[1] - 48;
    if (bytes[0] !== 80 || kind < 1 || kind > 6 || !space(bytes[2])) return null;
    let at = 2;
    function number() {
        while (at < bytes.length) {
            if (space(bytes[at])) at++;
            else if (bytes[at] === 35) {
                while (at < bytes.length && bytes[at] !== 10) at++;
            } else break;
        }
        if (!digit(bytes[at])) throw Error('Missing Netpbm sample');
        let n = 0;
        while (digit(bytes[at])) {
            n = n * 10 + bytes[at++] - 48;
            if (n > 0x7fffffff) throw Error('Invalid Netpbm integer');
        }
        return n;
    }
    const width = number(), height = number();
    const mono = kind === 1 || kind === 4, rgb = kind === 3 || kind === 6;
    const max = mono ? 1 : number();
    if (max < 1 || max > 65535) throw Error('Invalid Netpbm range');
    const binary = kind >= 4, widePpm = kind === 6 && max > 255, stride = Math.ceil(width / 8);
    if (binary) {
        // Only the header delimiter is consumed. The first raster byte may be whitespace.
        if (!space(bytes[at])) throw Error('Missing Netpbm raster delimiter');
        at++;
        const row = mono ? stride : width * (widePpm ? 6 : rgb ? 3 : 1);
        if (row * height > bytes.length - at) throw Error('Truncated Netpbm raster');
    }
    const result = image(width, height);
    // The old QRgb conversion of a 16-bit PPM channel wraps -1 to 255.
    // Raw PGM, unlike raw PPM, still reads bytes when maxval exceeds 255.
    const scale = widePpm ? n => (Math.floor((n + 1) * 256 / (max + 1)) - 1) & 255
        : (kind === 2 || (kind === 5 && max < 255))
            ? n => Math.floor((n & 65535) * 255 / max) & 255 : n => n & 255;
    const sample = widePpm ? () => bytes[at++] * 256 + bytes[at++]
        : binary ? () => bytes[at++] : number;
    for (let y = 0, out = 0; y < height; y++) {
        for (let x = 0; x < width; x++, out += 4) {
            const r = mono ? ((binary ? bytes[at + (x >> 3)] >> (7 - (x & 7)) : sample()) & 1 ? 0 : 255)
                : scale(sample());
            result.data[out] = r;
            result.data[out + 1] = rgb ? scale(sample()) : r;
            result.data[out + 2] = rgb ? scale(sample()) : r;
            result.data[out + 3] = 255;
        }
        if (kind === 4) at += stride;
    }
    return result;
}

export function decodeXbm(bytes) {
    const source = ascii.decode(bytes);
    const headers = /^#define[ \t]+\w+[ \t]+(\d+)\s*\r?\n#define[ \t]+\w+[ \t]+(\d+)[ \t]*\r?\n/.exec(source);
    if (!headers) return null;
    const width = +headers[1], height = +headers[2], stride = Math.ceil(width / 8);
    if (width > 32767 || height > 32767) throw Error('Invalid XBM dimensions');
    const tokens = source.slice(headers[0].length).matchAll(/0x([0-9a-f]{2})/gim);
    const result = image(width, height);
    for (let y = 0; y < height; y++) {
        for (let column = 0; column < stride; column++) {
            const token = tokens.next();
            if (token.done) throw Error('Missing XBM bytes');
            const bits = parseInt(token.value[1], 16);
            for (let bit = 0; bit < 8 && column * 8 + bit < width; bit++) {
                const out = (y * width + column * 8 + bit) * 4, grey = bits & (1 << bit) ? 0 : 255;
                result.data.fill(grey, out, out + 3);
                result.data[out + 3] = 255;
            }
        }
    }
    return result;
}

function xpmColor(name) {
    if (name === 'none') return [0, 0, 0, 0];
    if (name[0] === '#') {
        let hex = name.slice(1);
        if (hex.length % 3) hex = hex.slice(0, Math.floor(hex.length / 4) * 3);
        if (![3, 6, 9, 12].includes(hex.length) || !/^[0-9a-f]+$/.test(hex)) throw Error('Invalid XPM color');
        const step = hex.length / 3;
        const component = n => step === 1 ? parseInt(hex[n], 16) * 17 : parseInt(hex.slice(n * step, n * step + 2), 16);
        return [component(0), component(1), component(2), 255];
    }
    const rgb = x11Colors[name];
    if (rgb === undefined) throw Error('Unknown XPM color');
    return [rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255];
}

export function decodeXpm(bytes) {
    const source = ascii.decode(bytes);
    if (!/^\/\*\s*XPM\s*\*\//.test(source)) return null;
    const lines = source.matchAll(/"([^"\r\n]*)"/g);
    const read = () => lines.next().value?.[1];
    const head = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)(?:\s|$)/.exec(read() || '');
    if (!head) throw Error('Invalid XPM header');
    const [width, height, size, cpp] = head.slice(1).map(Number);
    if (size < 1 || size > bytes.length || cpp < 1 || cpp > 15) throw Error('Invalid XPM palette size');
    const result = image(width, height), colors = new Map(), keys = ['c', 'g', 'g4', 'm', 's'];
    let first;
    for (let i = 0; i < size; i++) {
        const line = read() || '', tokens = line.slice(cpp).trim().toLowerCase().split(/\s+/);
        const key = keys.slice(0, 4).find(k => tokens.includes(k));
        if (!key) throw Error('Missing XPM color definition');
        let spec = '';
        for (let j = tokens.indexOf(key) + 1; j < tokens.length && !keys.includes(tokens[j]); j++) spec += tokens[j];
        const color = xpmColor(spec);
        first ??= color;
        colors.set(line.slice(0, cpp), color);
    }
    for (let y = 0, out = 0; y < height; y++) {
        const row = read();
        if (row === undefined) throw Error('Missing XPM row');
        for (let x = 0; x < width; x++, out += 4)
            result.data.set(colors.get(row.slice(x * cpp, (x + 1) * cpp)) || (size <= 256 ? first : [0, 0, 0, 0]), out);
    }
    return result;
}
