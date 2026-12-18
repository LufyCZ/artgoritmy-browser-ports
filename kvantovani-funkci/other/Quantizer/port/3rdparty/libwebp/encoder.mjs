const url = new URL('./quantizer-libwebp.wasm', import.meta.url);
let codecPromise;

function initialize() {
  codecPromise ??= (async () => {
    const response = await fetch(url);
    if (!response.ok) throw new Error('WebP encoder unavailable');
    const {instance} = await WebAssembly.instantiate(await response.arrayBuffer());
    instance.exports._initialize();
    return instance.exports;
  })();
  return codecPromise;
}

export async function encodeWebp(rgba, width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) ||
      width < 1 || width > 16383 || height < 1 || height > 16383 ||
      rgba.length !== width * height * 4) {
    throw new Error('Invalid WebP dimensions');
  }

  const codec = await initialize();
  const input = codec.malloc(rgba.length), meta = codec.malloc(8);
  let output = 0;
  try {
    if (!input || !meta) throw new Error('Out of memory encoding WebP');
    const argb = new Uint32Array(codec.memory.buffer, input, width * height);
    for (let i = 0, j = 0; i < rgba.length; i += 4, j++) {
      argb[j] = (rgba[i + 3] << 24) | (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
    }
    if (!codec.encode_quantizer_webp(input, width, height, meta)) throw new Error('WebP encoding failed');
    const result = new DataView(codec.memory.buffer, meta, 8);
    output = result.getUint32(0, true);
    return new Uint8Array(codec.memory.buffer, output, result.getUint32(4, true)).slice();
  } finally {
    codec.WebPFree(output);
    codec.free(meta);
    codec.free(input);
  }
}
