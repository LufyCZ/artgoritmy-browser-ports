import {instantiateMemoryCodec} from './memory-codec.js';

export const avifURL = new URL('./3rdparty/pillow-avif/pillow-avif.wasm', import.meta.url);

const avifBrands = new Set(['avif', 'avis', 'mif1', 'msf1']);
export const isAVIF = bytes => bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(4, 8)) === 'ftyp' &&
    avifBrands.has(String.fromCharCode(...bytes.subarray(8, 12)));

let codecPromise;
export function initializePillowAVIF(binary) {
    codecPromise ??= (async () => {
        if (!binary) {
            const response = await fetch(avifURL);
            if (!response.ok) throw new Error('AVIF codec unavailable');
            binary = await response.arrayBuffer();
        }
        return instantiateMemoryCodec(binary,'AVIF');
    })().catch(error => {
        codecPromise = undefined;
        throw error;
    });
    return codecPromise;
}

async function convert(sourceBytes, metaSize, run, finish) {
    const codec = await initializePillowAVIF();
    let source = 0, meta = 0, output = 0;
    try {
        source = codec.malloc(sourceBytes.length);
        meta = codec.malloc(metaSize);
        if (!source || !meta) throw new Error('out of memory');
        new Uint8Array(codec.memory.buffer, source, sourceBytes.length).set(sourceBytes);
        output = run(codec, source, meta);
        if (!output) throw new Error('could not process AVIF image');
        return finish(codec.memory.buffer, output, meta);
    } finally {
        if (output) codec.pillow_avif_free(output);
        codec.free(meta);
        codec.free(source);
    }
}

export function decodeAVIF(bytes) {
    return convert(bytes, 16, (codec,source,meta) => codec.pillow_avif_decode(source,bytes.length,meta),
        (memory,output,meta) => {
            const [width,height,channels,stride] = new Uint32Array(memory,meta,4);
            const mode = channels === 4 ? 'RGBA' : 'RGB';
            const rows = new Uint8Array(memory,output,stride * height);
            const packed = width * channels;
            if (stride === packed) return {width,height,mode,data:rows.slice()};
            const data = new Uint8Array(packed * height);
            for (let y = 0; y < height; y++) data.set(rows.subarray(stride*y,stride*y + packed),packed*y);
            return {width,height,mode,data};
        });
}

export function encodeAVIF({width,height,data}) {
    if (!width || !height || width * height * 3 !== data.length) throw new Error('invalid RGB image dimensions');
    return convert(data, 4, (codec,source,meta) => codec.pillow_avif_encode(source,width,height,meta),
        (memory,output,meta) => new Uint8Array(memory,output,new DataView(memory).getUint32(meta,true)).slice());
}
