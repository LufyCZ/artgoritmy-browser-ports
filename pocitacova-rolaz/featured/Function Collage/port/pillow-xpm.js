import {byteLiteral} from './pillow-errors.js';

// Pillow's XPM reader treats the C source as quoted byte rows, not C strings.
export function isXPM(bytes) {
    return bytes.length >= 9 && String.fromCharCode(...bytes.subarray(0, 9)) === '/* XPM */';
}

const whitespace = /[\t\n\v\f\r ]+/;
const rstrip = text => text.replace(/[\t\n\v\f\r ]+$/, '');
const trim = text => rstrip(text).replace(/^[\t\n\v\f\r ]+/, '');

export function decodeXPM(bytes, filename) {
    let text = '';
    for (let i = 9; i < bytes.length; i += 8192) {
        text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }
    const lines = text.split('\n');
    let header, pos = 0;
    for (; pos < lines.length; pos++) {
        header = /^"([0-9]*) ([0-9]*) ([0-9]*) ([0-9]*)/.exec(lines[pos]);
        if (header) break;
    }
    if (!header) throw new Error(`cannot identify image file '${filename}'`);
    const [width, height, count, cpp] = header.slice(1).map(Number);
    if (!width || !height || !cpp || !Number.isSafeInteger(cpp) || width * height > 64 * 1024 * 1024) {
        throw new Error('invalid XPM dimensions');
    }
    const paletteError = () => { throw new Error('cannot read this XPM file'); };
    const colors = new Map();
    ++pos;
    for (let i = 0; i < count; i++) {
        const line = rstrip(lines[pos++] ?? '');
        const key = line.slice(1, cpp + 1);
        const fields = trim(line.slice(cpp + 1, -2)).split(whitespace);
        let value, found = false;
        for (let j = 0; j < fields.length; j += 2) {
            if (fields[j] === 'c') {
                found = true;
                value = fields[j + 1];
                break;
            }
        }
        if (found && value === undefined) throw new Error('list index out of range');
        if (value === 'None') continue;
        const hex = value && /^#([+-]?)(?:0x_?)?([0-9a-f](?:_?[0-9a-f])*)$/i.exec(value);
        if (!hex) {
            if (value?.startsWith('#')) {
                throw new Error('invalid literal for int() with base 16: ' + byteLiteral(value.slice(1)));
            }
            paletteError();
        }
        const number = parseInt(hex[2].replaceAll('_', '').slice(-6), 16) * (hex[1] === '-' ? -1 : 1);
        colors.set(key, number);
    }
    const indexed = count <= 256, data = new Uint8Array(width * height * (indexed ? 1 : 3));
    const palette = indexed ? new Uint8Array(768) : null;
    const indices = new Map();
    if (indexed) {
        for (const [key, rgb] of colors) {
            const index = indices.size;
            indices.set(key, index);
            palette.set([rgb >>> 16, rgb >>> 8, rgb], index * 3);
        }
    }
    let offset = 0;
    for (; offset < data.length && pos < lines.length; pos++) {
        const row = lines[pos].split('"').slice(1, -1).join('"');
        for (let i = 0; i < row.length; i += cpp) {
            const key = row.slice(i, i + cpp);
            if (!colors.has(key)) {
                throw new Error(indexed ? 'tuple.index(x): x not in tuple' : byteLiteral(key));
            }
            if (indexed) data[offset++] = indices.get(key);
            else {
                const rgb = colors.get(key);
                data[offset++] = rgb >>> 16;
                data[offset++] = rgb >>> 8;
                data[offset++] = rgb;
            }
        }
    }
    if (offset < data.length) throw new Error('not enough image data');
    return {width, height, mode: indexed ? 'P' : 'RGB', data, palette};
}
