export const jpegDecoderURL = new URL('./pillow-libjpeg-turbo.wasm', import.meta.url);
let decoderPromise;

export class JpegTruncatedError extends Error {
    constructor(unprocessedBytes) {
        super('image file is truncated');
        this.unprocessedBytes = unprocessedBytes;
    }
}

export function initializeJpegDecoder(binary) {
    decoderPromise ??= (async () => {
        if (!binary) {
            const response = await fetch(jpegDecoderURL);
            if (!response.ok) throw new Error('JPEG decoder unavailable');
            binary = await response.arrayBuffer();
        }
        const {instance} = await WebAssembly.instantiate(binary);
        instance.exports._initialize();
        return instance.exports;
    })();
    return decoderPromise;
}

export async function decodeJpeg(bytes, { boxUpsampling = false, borlandFloatIdct = false } = {}) {
    const codec = await initializeJpegDecoder();
    const source = codec.malloc(bytes.length), meta = codec.malloc(16);
    let output = 0;
    try {
        if (!source || !meta) throw new Error('out of memory');
        new Uint8Array(codec.memory.buffer, source, bytes.length).set(bytes);
        const error = codec.pillow_read_jpeg(source, bytes.length, meta, Number(boxUpsampling), Number(borlandFloatIdct));
        const view = new DataView(codec.memory.buffer, meta, 16);
        if (error === 2) throw new JpegTruncatedError(view.getUint32(0, true));
        const width = view.getUint32(0, true), height = view.getUint32(4, true);
        if (error) {
            const failure = new Error([
                '', 'broken data stream when reading image file', 'image file is truncated',
                'image exceeds the maximum pixel count', 'out of memory',
            ][error]);
            if (error === 1 && width && height) failure.missingQuantizationFrame = {width, height};
            throw failure;
        }
        const channels = view.getUint32(8, true);
        output = view.getUint32(12, true);
        return {width, height, mode: {1: 'L', 3: 'RGB', 4: 'CMYK'}[channels],
            data: new Uint8Array(codec.memory.buffer, output, width * height * channels).slice()};
    } finally {
        codec.free(output);
        codec.free(meta);
        codec.free(source);
    }
}
