import {instantiateMemoryCodec} from './memory-codec.js';

export const tiffJpegURL = new URL('./3rdparty/pillow-tiff-jpeg/pillow-tiff-jpeg.wasm',import.meta.url);
let codecPromise;

export function initializePillowTiffJpeg(binary) {
    codecPromise ??= (async () => {
        if (!binary) {
            const response = await fetch(tiffJpegURL);
            if (!response.ok) throw new Error('TIFF JPEG codec unavailable');
            binary = await response.arrayBuffer();
        }
        return instantiateMemoryCodec(binary,'TIFF JPEG');
    })().catch(error => {
        codecPromise = undefined;
        throw error;
    });
    return codecPromise;
}

export async function decodeTiffWithLibtiff(bytes, width, height, bands, pillowDecoderError) {
    const codec = await initializePillowTiffJpeg();
    const source = codec.malloc(bytes.length);
    let output = 0;
    try {
        if (!source) throw new Error('out of memory');
        new Uint8Array(codec.memory.buffer,source,bytes.length).set(bytes);
        output = codec.pillow_tiff_jpeg_decode(source,bytes.length,width,height,bands);
        if (!output) throw new Error(pillowDecoderError ? 'decoder error -2' : 'unsupported or invalid TIFF JPEG image');
        return new Uint8Array(codec.memory.buffer,output,width*height*bands).slice();
    } finally {
        codec.free(output);
        codec.free(source);
    }
}

export async function unpackTiffCompression(method, bytes, length) {
    const codec = await initializePillowTiffJpeg();
    const source = codec.malloc(bytes.length), target = codec.malloc(length);
    try {
        if (!source || !target) throw new Error('out of memory');
        new Uint8Array(codec.memory.buffer, source, bytes.length).set(bytes);
        if (!codec.pillow_tiff_unpack(method, source, bytes.length, target, length))
            throw new Error('decoder error -2');
        return new Uint8Array(codec.memory.buffer, target, length).slice();
    } finally {
        codec.free(target);
        codec.free(source);
    }
}
