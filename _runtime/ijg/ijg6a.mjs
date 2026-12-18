export const ijg6aDecoderURL = new URL('./ijg6a-decoder.wasm', import.meta.url);
let decoder;

export function initializeIjg6a(binary) {
  decoder ??= (async () => {
    if (!binary) {
      const response = await fetch(ijg6aDecoderURL);
      if (!response.ok) throw new Error('JPEG decoder unavailable');
      binary = await response.arrayBuffer();
    }
    const {instance} = await WebAssembly.instantiate(binary);
    instance.exports._initialize();
    return instance.exports;
  })();
  return decoder;
}

export async function decodeIjg6a(bytes, {borlandFloatIdct = false} = {}) {
  const codec = await initializeIjg6a();
  const source = codec.malloc(bytes.length || 1), meta = codec.malloc(16);
  let output = 0;
  try {
    if (!source || !meta) throw new Error('Out of memory.');
    new Uint8Array(codec.memory.buffer, source, bytes.length).set(bytes);
    const status = codec.read_ijg6a(source, bytes.length, meta, Number(borlandFloatIdct));
    if (status > 0) throw new Error(`JPEG error #${status}.`);
    if (status === -1) throw new Error('Out of memory.');
    if (status === -2) throw new Error('JPEG image exceeds the maximum pixel count.');
    if (status < 0) throw new Error('Unsupported JPEG components.');
    const view = new DataView(codec.memory.buffer, meta, 16);
    const width = view.getUint32(0, true), height = view.getUint32(4, true);
    const channels = view.getUint32(8, true);
    output = view.getUint32(12, true);
    return {
      width, height, mode: {1: 'L', 3: 'RGB', 4: 'CMYK'}[channels],
      data: new Uint8Array(codec.memory.buffer, output, width * height * channels).slice(),
    };
  } finally {
    codec.free(output);
    codec.free(meta);
    codec.free(source);
  }
}
