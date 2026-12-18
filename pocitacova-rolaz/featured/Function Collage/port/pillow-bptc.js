export const bptcURL = new URL('./3rdparty/pillow-bptc/pillow-bptc.wasm', import.meta.url);
let codecPromise;

export function initializePillowBptc(binary) {
    codecPromise ??= (async () => {
        if (!binary) {
            const response = await fetch(bptcURL);
            if (!response.ok) throw new Error('DDS BC6H/BC7 codec unavailable');
            binary = await response.arrayBuffer();
        }
        const {instance} = await WebAssembly.instantiate(binary);
        instance.exports._initialize();
        return instance.exports;
    })().catch(error => {
        codecPromise = undefined;
        throw error;
    });
    return codecPromise;
}

export async function decodeBptc(payload, width, height, dxgi) {
    const bc7 = dxgi >= 97;
    const mode = bc7 ? 'RGBA' : 'RGB', stride = width * mode.length;
    const rowBytes = Math.ceil(width / 4) * 16;
    const rowHeight = Math.min(4, height);
    if (rowBytes > 0xffffffff || stride * rowHeight > 0xffffffff) throw new Error('DDS row too large for codec');
    const data = new Uint8Array(stride * height);
    const codec = await initializePillowBptc();
    const source = codec.malloc(rowBytes), output = codec.malloc(stride * rowHeight);
    try {
        if (!source || !output) throw new Error('out of memory');
        const input = new Uint8Array(codec.memory.buffer, source, rowBytes);
        const raster = new Uint8Array(codec.memory.buffer, output, stride * rowHeight);
        for (let top = 0, offset = 0; top < height; top += 4, offset += rowBytes) {
            const rows = Math.min(4, height - top);
            input.set(payload.subarray(offset, offset + rowBytes));
            codec.pillow_decode_bptc_row(source, output, width, rows, bc7 ? 7 : dxgi);
            data.set(raster.subarray(0, rows * stride), top * stride);
        }
        return {width, height, mode, data};
    } finally {
        codec.free(output);
        codec.free(source);
    }
}
