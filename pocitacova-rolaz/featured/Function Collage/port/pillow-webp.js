export const webpURL = new URL('./3rdparty/pillow-webp/pillow-libwebp.wasm', import.meta.url);
let codecPromise;

export function initializePillowWebP(binary) {
    codecPromise ??= (async () => {
        if (!binary) {
            const response = await fetch(webpURL);
            if (!response.ok) throw new Error('WebP codec unavailable');
            binary = await response.arrayBuffer();
        }
        const {instance} = await WebAssembly.instantiate(binary);
        instance.exports._initialize();
        return instance.exports;
    })();
    return codecPromise;
}

export async function encodeWebP({width, height, data}) {
    const codec = await initializePillowWebP();
    const source = codec.malloc(data.length), meta = codec.malloc(4);
    let output = 0;
    try {
        if (!source || !meta) throw new Error('out of memory');
        new Uint8Array(codec.memory.buffer, source, data.length).set(data);
        const length = codec.pillow_encode_webp(source, width, height, meta);
        if (!length) throw new Error('cannot write file as WebP (encoder returned None)');
        output = new DataView(codec.memory.buffer).getUint32(meta, true);
        return new Uint8Array(codec.memory.buffer, output, length).slice();
    } finally {
        codec.WebPFree(output);
        codec.free(meta);
        codec.free(source);
    }
}

export async function decodeWebP(bytes) {
    const codec = await initializePillowWebP();
    const source = codec.malloc(bytes.length), meta = codec.malloc(12);
    let output = 0;
    try {
        if (!source || !meta) throw new Error('out of memory');
        new Uint8Array(codec.memory.buffer, source, bytes.length).set(bytes);
        output = codec.pillow_decode_webp(source, bytes.length, meta);
        if (!output) throw new Error('could not read WebP frame');
        const [width,height,alpha] = new Uint32Array(codec.memory.buffer, meta, 3);
        const count = width * height;
        const rgba = new Uint8Array(codec.memory.buffer, output, count * 4);
        if (alpha) return {width,height,mode:'RGBA',data:rgba.slice()};
        const data = new Uint8Array(count * 3);
        for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
            data[j] = rgba[i]; data[j + 1] = rgba[i + 1]; data[j + 2] = rgba[i + 2];
        }
        return {width,height,mode:'RGB',data};
    } finally {
        codec.free(output);
        codec.free(meta);
        codec.free(source);
    }
}
