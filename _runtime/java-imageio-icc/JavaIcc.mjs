let enginePromise;
const local = url => url.protocol === 'file:' && typeof process !== 'undefined' && process.versions?.node;
async function resource(name) {
    const url = new URL(name, import.meta.url);
    if (local(url)) return (await import('node:fs/promises')).readFile(url);
    const response = await fetch(url);
    if (!response.ok) throw new Error('Java ImageIO ICC runtime unavailable');
    return response.arrayBuffer();
}

async function start() {
    // All profiles come from memory. Nothing is mounted for file access.
    let api;
    const noFile = () => 8; // WASI EBADF
    const [binary, srgb] = await Promise.all([
        resource('./java-imageio-icc.wasm'), resource('./java-srgb.pf')
    ]);
    const { instance } = await WebAssembly.instantiate(binary, {
        wasi_snapshot_preview1: {
            clock_time_get(id, precision, out) {
                new DataView(api.memory.buffer).setBigUint64(out, 0n, true);
                return 0;
            },
            fd_close: noFile, fd_fdstat_get: noFile, fd_fdstat_set_flags: noFile,
            fd_prestat_get: noFile, fd_prestat_dir_name: noFile, fd_read: noFile,
            fd_seek: noFile, fd_write: noFile, path_open: noFile,
            path_remove_directory: noFile, path_unlink_file: noFile,
            proc_exit(code) { throw new Error('Little CMS exited: ' + code); }
        }
    });
    api = instance.exports;
    api._initialize();
    const target = api.malloc(srgb.byteLength);
    if (!target) throw new Error('Cannot allocate Java sRGB profile');
    new Uint8Array(api.memory.buffer, target, srgb.byteLength).set(new Uint8Array(srgb));
    return { api, target, targetLength: srgb.byteLength };
}

export async function toJavaSrgb(rgb, profile) {
    const { api, target, targetLength } = await (enginePromise ??= start());
    const pixels = api.malloc(rgb.length), source = api.malloc(profile.length);
    try {
        if (!pixels || !source) throw new Error('Cannot allocate ICC conversion input');
        new Uint8Array(api.memory.buffer, pixels, rgb.length).set(rgb);
        new Uint8Array(api.memory.buffer, source, profile.length).set(profile);
        const result = api.convert_jpeg_rgb(pixels, rgb.length / 3, source, profile.length, target, targetLength);
        if (result === -1) throw new RangeError('Profile channel count differs from RGB');
        if (result) {
            rgb.set(new Uint8Array(api.memory.buffer, pixels, rgb.length));
        }
        // Unusable embedded profiles leave the original JPEG samples unchanged.
        return rgb;
    } finally {
        api.free(source);
        api.free(pixels);
    }
}

export async function toJavaGetRgb(argb, profile, packedSamples) {
    const { api, target, targetLength } = await (enginePromise ??= start());
    const colors = api.malloc(argb.length * 6), source = api.malloc(profile.length);
    try {
        if (!colors || !source) throw new Error('Cannot allocate ICC conversion input');
        new Uint8Array(api.memory.buffer, source, profile.length).set(profile);
        let samples = new Uint16Array(api.memory.buffer, colors, argb.length * 3);
        if (packedSamples) {
            samples.set(packedSamples);
        } else {
            for (let i=0, j=0; i<argb.length; i++) {
                const v=argb[i];
                samples[j++]=(v>>>16&255)*257;
                samples[j++]=(v>>>8&255)*257;
                samples[j++]=(v&255)*257;
            }
        }
        if (!api.convert_getrgb(colors, argb.length, source, profile.length, target, targetLength))
            throw new Error('Cannot transform ICC color space');
        samples = new Uint16Array(api.memory.buffer, colors, argb.length * 3);
        const out = new Uint32Array(argb.length);
        const u8 = value => Math.trunc(Math.fround(Math.fround(Math.fround(value/65535)*255)+.5));
        for (let i=0, j=0; i<out.length; i++)
            out[i]=argb[i]&0xff000000 | u8(samples[j++])<<16 | u8(samples[j++])<<8 | u8(samples[j++]);
        return out;
    } finally {
        api.free(source);
        api.free(colors);
    }
}
