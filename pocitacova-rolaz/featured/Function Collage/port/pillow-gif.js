export const gifEncoderURL = new URL('./3rdparty/pillow-gif/pillow-gif.wasm', import.meta.url);
let encoderPromise;

export function initializePillowGif(binary) {
    encoderPromise ??= (async () => {
        if (!binary) {
            const response = await fetch(gifEncoderURL);
            if (!response.ok) throw new Error('GIF encoder unavailable');
            binary = await response.arrayBuffer();
        }
        const imports = {wasi_snapshot_preview1: {
            proc_exit() { throw new Error('GIF encoder terminated'); },
        }};
        const {instance} = await WebAssembly.instantiate(binary, imports);
        instance.exports._initialize();
        return instance.exports;
    })();
    return encoderPromise;
}

export async function encodeGifRGB({width, height, data}) {
    const codec = await initializePillowGif();
    // GIF LZW uses at most 12 bits per code. Allow extra for subblocks,
    // dictionary resets and the palette.
    const capacity = width * height * 2 + 1024;
    const source = codec.malloc(data.length), output = codec.malloc(capacity);
    try {
        if (!source || !output) throw new Error('out of memory');
        new Uint8Array(codec.memory.buffer, source, data.length).set(data);
        const length = codec.pillow_encode_gif(source, width, height, output, capacity);
        if (!length) throw new Error('GIF encoding failed');
        return new Uint8Array(codec.memory.buffer, output, length).slice();
    } catch (error) {
        // A trap or an upstream exit may leave scratch allocations alive.
        // Discard the instance after failure so it cannot affect another save.
        encoderPromise = undefined;
        throw error;
    } finally {
        codec.free(output);
        codec.free(source);
    }
}
