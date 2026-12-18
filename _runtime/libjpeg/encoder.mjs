export const jpeg444EncoderURL = new URL('./float444-libjpeg-turbo.wasm', import.meta.url);
let encoderPromise;

export function initializeJpeg444Encoder(binary) {
    encoderPromise ??= (async () => {
        if (!binary) {
            const response = await fetch(jpeg444EncoderURL);
            if (!response.ok) throw new Error('JPEG encoder unavailable');
            binary = await response.arrayBuffer();
        }
        const {instance} = await WebAssembly.instantiate(binary);
        instance.exports._initialize();
        return instance.exports;
    })();
    return encoderPromise;
}

export function encodeJpeg444(data, width, height, quality) {
    return encodeJpeg(data, width, height, quality, '444');
}

// Optimized floating-point JPEG from straight RGBA.
export async function encodeJpeg(data, width, height, quality, sampling = '444', progressive = false) {
    const mode = ['444','420','gray'].indexOf(sampling);
    if (!Number.isInteger(width) || !Number.isInteger(height) ||
        width < 1 || height < 1 || width > 65500 || height > 65500 ||
        !Number.isInteger(quality) || quality < 1 || quality > 100 ||
        data.length !== width * height * 4 || data.length > 0xffffffff || mode < 0) {
        throw new Error('Invalid JPEG size, quality or sampling');
    }
    if (mode === 2) {
        const gray = new Uint8Array(width * height);
        for (let i=0;i<gray.length;i++) gray[i]=data[i*4];
        data=gray;
    }
    const codec = await initializeJpeg444Encoder();
    const source = codec.malloc(data.length), meta = codec.malloc(8);
    let output = 0;
    try {
        if (!source || !meta) throw new Error('Out of memory encoding JPEG');
        new Uint8Array(codec.memory.buffer, source, data.length).set(data);
        if (codec.write_optimized_jpeg(source, data.length, width, height, quality, mode, Number(progressive), meta)) {
            throw new Error('JPEG encoding failed');
        }
        const view = new DataView(codec.memory.buffer, meta, 8);
        output = view.getUint32(0, true);
        return new Uint8Array(codec.memory.buffer, output, view.getUint32(4, true)).slice();
    } finally {
        codec.free(output);
        codec.free(meta);
        codec.free(source);
    }
}
