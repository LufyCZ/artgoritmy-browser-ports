const url = new URL('./quantizer-openjpeg.wasm', import.meta.url);
let codecPromise;

async function loadCodec() {
  const response = await fetch(url);
  if (!response.ok) throw new Error('JPEG 2000 encoder unavailable');
  // The encoder writes to memory only. Do not expose host environment or files.
  let memory;
  const closed = () => 8; // WASI EBADF
  const {instance} = await WebAssembly.instantiate(await response.arrayBuffer(), {
    wasi_snapshot_preview1: {
      environ_get: () => 0,
      environ_sizes_get: (count, size) => {
        const view = new DataView(memory.buffer);
        view.setUint32(count, 0, true);
        view.setUint32(size, 0, true);
        return 0;
      },
      fd_close: closed, fd_fdstat_get: closed, fd_prestat_get: closed,
      fd_prestat_dir_name: closed, fd_seek: closed, fd_write: closed,
      proc_exit: code => { throw new Error(`JPEG 2000 encoder exited (${code})`); },
    },
  });
  memory = instance.exports.memory;
  instance.exports._initialize();
  return instance.exports;
}

export async function encodeJp2(rgba, width, height, codestream = false) {
  if (!Number.isInteger(width) || !Number.isInteger(height) ||
      width < 1 || height < 1 || width * height > 0x0fffffff ||
      rgba.length !== width * height * 4) {
    throw new Error('Invalid JPEG 2000 dimensions');
  }
  const codec = await (codecPromise ??= loadCodec().catch(error => {
    codecPromise = undefined;
    throw error;
  }));
  const input = codec.malloc(rgba.length), length = codec.malloc(4);
  let output = 0;
  try {
    if (!input || !length) throw new Error('Out of memory encoding JPEG 2000');
    new Uint8Array(codec.memory.buffer, input, rgba.length).set(rgba);
    output = codec.encode_quantizer_jp2(input, width, height, Number(codestream), length);
    if (!output) throw new Error('JPEG 2000 encoding failed');
    const bytes = new DataView(codec.memory.buffer, length, 4).getUint32(0, true);
    return new Uint8Array(codec.memory.buffer, output, bytes).slice();
  } finally {
    codec.free(output);
    codec.free(length);
    codec.free(input);
  }
}
