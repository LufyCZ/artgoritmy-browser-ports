import {encodeJPEG} from './pillow.js';

const textEncoder = new TextEncoder();
const utf8 = text => textEncoder.encode(text);

function concat(parts, length = parts.reduce((total, part) => total + part.length, 0)) {
    const bytes = new Uint8Array(length);
    let at = 0;
    for (const part of parts) {
        bytes.set(part, at);
        at += part.length;
    }
    return bytes;
}

function pdfTitle(title) {
    // The Pillow PDF driver writes a UTF-16BE literal string with a byte-order mark.
    const bytes = [40, 254, 255];
    const append = n => {
        if (n === 40 || n === 41 || n === 92) bytes.push(92);
        bytes.push(n);
    };
    for (let i = 0; i < title.length; i++) {
        const unit = title.charCodeAt(i);
        append(unit >> 8);
        append(unit & 255);
    }
    bytes.push(41);
    return Uint8Array.from(bytes);
}

export function encodePDF(im, filename, date = new Date()) {
    const {width, height} = im;
    const jpeg = encodeJPEG(im);
    const parts = [], offsets = new Array(7);
    let length = 0;
    function write(part) {
        const bytes = typeof part === 'string' ? utf8(part) : part;
        parts.push(bytes);
        length += bytes.length;
    }
    function object(id, fields, stream) {
        offsets[id] = length;
        write(id + ' 0 obj<<\n');
        for (const [key, value] of Object.entries(fields)) {
            write('/' + key + ' ');
            write(value);
            write('\n');
        }
        if (stream) {
            write('/Length ' + stream.length + '\n>>stream\n');
            write(stream);
            write('\nendstream\n');
        } else write('>>');
        write('endobj\n');
    }
    write('%PDF-1.4\n% created by Pillow PDF driver\n');
    object(4, {Type: '/Catalog', Pages: '5 0 R'});
    object(5, {Type: '/Pages', Count: '1', Kids: '[ 2 0 R ]'});
    object(1, {Type: '/XObject', Subtype: '/Image', Width: String(width), Height: String(height),
        Filter: '/DCTDecode', BitsPerComponent: '8', ColorSpace: '/DeviceRGB'}, jpeg);
    object(2, {Resources: '<<\n/ProcSet [ /PDF /ImageC ]\n/XObject <<\n/image 1 0 R\n>>\n>>',
        MediaBox: '[ 0 0 ' + width + '.0 ' + height + '.0 ]', Contents: '3 0 R',
        Type: '/Page', Parent: '5 0 R'});
    object(3, {}, utf8('q ' + width + '.000000 0 0 ' + height + '.000000 0 0 cm /image Do Q\n'));
    const title = filename.split(/[\\/]/).at(-1).replace(/^(.+)\.pdf$/i, '$1');
    const utc = date.toISOString().slice(0, 19).replace(/\D/g, '');
    const time = '(D:' + utc + 'Z)';
    object(6, {...(title ? {Title: pdfTitle(title)} : {}), CreationDate: time, ModDate: time});
    const xref = length;
    write('xref\n0 7\n0000000000 65536 f \n');
    for (let i = 1; i < offsets.length; i++) write(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    write('trailer\n<<\n/Root 4 0 R\n/Size 7\n/Info 6 0 R\n>>\nstartxref\n' + xref + '\n%%EOF');
    return concat(parts, length);
}

export function encodeEPS({width, height, data}) {
    const header = utf8([
        '%!PS-Adobe-3.0 EPSF-3.0', '%%Creator: PIL 0.1 EpsEncode',
        '%%BoundingBox: 0 0 ' + width + ' ' + height, '%%Pages: 1', '%%EndComments', '%%Page: 1 1',
        '%ImageData: ' + width + ' ' + height + ' 8 3 0 1 1 "false 3 colorimage"',
        'gsave', '10 dict begin', '/buf ' + (width * 3) + ' string def',
        width + ' ' + height + ' scale', width + ' ' + height + ' 8',
        '[' + width + ' 0 0 -' + height + ' 0 ' + height + ']',
        '{ currentfile buf readhexstring pop } bind', 'false 3 colorimage', '',
    ].join('\n'));
    const footer = utf8('\n%%%%EndBinary\ngrestore end\n');
    const hex = utf8('0123456789abcdef');
    const bytes = new Uint8Array(header.length + data.length * 2 + Math.floor((data.length - 1) / 39) + footer.length);
    bytes.set(header);
    let at = header.length;
    for (let i = 0; i < data.length; i++) {
        if (i && i % 39 === 0) bytes[at++] = 10;
        bytes[at++] = hex[data[i] >> 4];
        bytes[at++] = hex[data[i] & 15];
    }
    bytes.set(footer, at);
    return bytes;
}
