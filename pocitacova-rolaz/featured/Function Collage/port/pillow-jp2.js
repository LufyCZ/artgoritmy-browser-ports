export const jp2URL = new URL('./3rdparty/pillow-jp2/pillow-openjpeg.wasm', import.meta.url);
let ready;

async function install(binary) {
    // The library uses memory streams only. Provide an empty process
    // environment and no accessible descriptors or host filesystem.
    let memory;
    const closed = () => 8; // WASI EBADF
    const {instance} = await WebAssembly.instantiate(binary, {wasi_snapshot_preview1: {
        environ_get: () => 0,
        environ_sizes_get: (count, size) => {
            const view = new DataView(memory.buffer);
            view.setUint32(count, 0, true);
            view.setUint32(size, 0, true);
            return 0;
        },
        fd_close: closed, fd_fdstat_get: closed, fd_prestat_get: closed,
        fd_prestat_dir_name: closed, fd_seek: closed, fd_write: closed,
        proc_exit: code => { throw new Error('JPEG 2000 codec exited (' + code + ')'); },
    }});
    memory = instance.exports.memory;
    instance.exports._initialize();
    return instance.exports;
}

export function initializePillowJp2(bytes) {
    ready ??= install(bytes);
    return ready;
}

function codec() {
    ready ??= (async () => {
        const response = await fetch(jp2URL);
        if (!response.ok) throw new Error('JPEG 2000 codec unavailable');
        return install(await response.arrayBuffer());
    })();
    return ready;
}

function rawCodestream(bytes) {
    return bytes[0] === 255 && bytes[1] === 79 && bytes[2] === 255 && bytes[3] === 81;
}

const signature = [0, 0, 0, 12, 106, 80, 32, 32, 13, 10, 135, 10];
export function isJPEG2000(bytes) {
    return rawCodestream(bytes) || signature.every((v, i) => bytes[i] === v);
}

function* boxes(view, start, end) {
    for (let pos = start; pos < end;) {
        if (end - pos < 8) throw new Error('incomplete JP2 box');
        let length = view.getUint32(pos), header = 8;
        const type = view.getUint32(pos + 4);
        if (length === 1) {
            if (end - pos < 16) throw new Error('incomplete JP2 box');
            const large = view.getBigUint64(pos + 8);
            if (large > BigInt(end - pos)) throw new Error('invalid JP2 box length');
            length = Number(large);
            header = 16;
        } else if (length === 0) length = end - pos;
        if (length < header || length > end - pos) throw new Error('invalid JP2 box length');
        yield {type, start:pos + header, end:pos + length};
        pos += length;
    }
}

function colorMetadata(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (const header of boxes(view, 0, bytes.length)) {
        if (header.type !== 0x6a703268) continue; // jp2h
        let bands, mode, palette, transparency;
        for (const {type,start,end} of boxes(view, header.start, header.end)) {
            if (type === 0x69686472 && end - start >= 11) { // ihdr
                bands = view.getUint16(start + 8);
                mode = bands === 1 && (view.getUint8(start + 10) & 127) > 8 ? 'I16' : ['','L','LA','RGB','RGBA'][bands];
            } else if (type === 0x636f6c72 && bands === 4 && end - start >= 7 && // colr
                       view.getUint8(start) === 1 && view.getUint32(start + 3) === 12) {
                mode = 'CMYK';
            } else if (type === 0x70636c72 && (mode === 'L' || mode === 'LA') && end - start >= 3) { // pclr
                const rows = view.getUint16(start), cols = view.getUint8(start + 2);
                if (cols !== 3 && cols !== 4) continue;
                let offset = start + 3 + cols;
                if (offset > end) throw new Error('incomplete JP2 palette');
                if (bytes.subarray(start + 3, offset).some(depth => depth > 8)) continue;
                if (offset + rows * cols > end) throw new Error('incomplete JP2 palette');
                palette = new Uint8Array(256 * 3);
                transparency = cols === 4 ? new Uint8Array(256).fill(255) : undefined;
                const seen = new Set();
                for (let row = 0; row < rows; row++, offset += cols) {
                    // Pillow inserts each distinct palette tuple, while the
                    // codestream's stored index values remain unchanged.
                    const entry = bytes.subarray(offset, offset + cols);
                    const key = String.fromCharCode(...entry);
                    if (seen.has(key)) continue;
                    if (seen.size === 256) throw new Error('too many JP2 palette colors');
                    palette.set(entry.subarray(0, 3), seen.size * 3);
                    if (transparency) transparency[seen.size] = entry[3];
                    seen.add(key);
                }
                mode = mode === 'L' ? 'P' : 'PA';
            }
        }
        return {mode,palette,transparency};
    }
    return {};
}

export async function encodeJP2({width, height, data}, filename) {
    const opj = await codec();
    const input = opj.malloc(data.length), meta = opj.malloc(4);
    let output = 0;
    try {
        if (!input || !meta) throw new Error('out of memory');
        new Uint8Array(opj.memory.buffer, input, data.length).set(data);
        // Pillow's plugin tests the original suffix case-sensitively.
        output = opj.pillow_encode_jp2(input, width, height, filename.endsWith('.j2k'), meta);
        if (!output) throw new Error('JPEG 2000 encoder error');
        const length = new DataView(opj.memory.buffer).getUint32(meta, true);
        return new Uint8Array(opj.memory.buffer, output, length).slice();
    } finally {
        opj.free(output);
        opj.free(meta);
        opj.free(input);
    }
}

export async function decodeJP2(bytes) {
    const raw = rawCodestream(bytes);
    const {mode: boxedMode, palette, transparency} = raw ? {} : colorMetadata(bytes);
    const options = palette ? 1 : boxedMode === 'I16' ? 2 : boxedMode === 'CMYK' ? 4 : 0;
    const opj = await codec();
    const input = opj.malloc(bytes.length), meta = opj.malloc(16);
    let output = 0;
    try {
        if (!input || !meta) throw new Error('out of memory');
        new Uint8Array(opj.memory.buffer, input, bytes.length).set(bytes);
        output = opj.pillow_decode_jp2(input, bytes.length, raw, options, meta);
        if (!output) throw new Error('cannot decode this JPEG 2000 image');
        const view = new DataView(opj.memory.buffer);
        const width = view.getUint32(meta, true), height = view.getUint32(meta + 4, true);
        const channels = view.getUint32(meta + 8, true);
        const bits = view.getUint32(meta + 12, true);
        const mode = palette || boxedMode === 'CMYK' ? boxedMode : bits === 16 ? 'I16' : ['','L','LA','RGB','RGBA'][channels];
        const ArrayType = bits === 16 ? Uint16Array : Uint8Array;
        const data = new ArrayType(opj.memory.buffer, output, width * height * channels).slice();
        const decoded = {width, height, mode, data};
        if (palette) decoded.palette = palette;
        if (transparency) decoded.transparency = transparency;
        return decoded;
    } finally {
        opj.free(output);
        opj.free(meta);
        opj.free(input);
    }
}
