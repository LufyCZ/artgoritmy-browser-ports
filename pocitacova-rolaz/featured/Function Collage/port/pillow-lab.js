const url = new URL('./3rdparty/pillow-lab/pillow-lab.wasm', import.meta.url);
let api, ready;

export function prepareLab() {
    return ready ??= (async () => {
        const noFile = () => 8; // WASI EBADF, no files or environment are available.
        const imports = {wasi_snapshot_preview1: {
            clock_time_get(id, precision, out) {
                new DataView(api.memory.buffer).setBigUint64(out, 0n, true);
                return 0;
            },
            fd_close: noFile, fd_fdstat_get: noFile, fd_fdstat_set_flags: noFile,
            fd_prestat_get: noFile, fd_prestat_dir_name: noFile, fd_read: noFile,
            fd_seek: noFile, fd_write: noFile, path_open: noFile,
            path_remove_directory: noFile, path_unlink_file: noFile,
            proc_exit(code) { throw new Error('Little CMS exited: ' + code); }
        }};
        let binary;
        if (url.protocol === 'file:' && typeof process !== 'undefined' && process.versions?.node) {
            binary = await (await import('node:fs/promises')).readFile(url);
        } else {
            const response = await fetch(url);
            if (!response.ok) throw new Error('Pillow Lab runtime unavailable');
            binary = await response.arrayBuffer();
        }
        const {instance} = await WebAssembly.instantiate(binary, imports);
        api = instance.exports;
        api._initialize();
        if (!api.initialize_lab()) throw new Error('Cannot initialize Lab color conversion');
    })();
}

export function labToRGB(data) {
    if (!api) throw new Error('Pillow Lab runtime unavailable');
    const count = data.length / 3, rgb = new Uint8Array(data.length);
    const capacity = Math.min(count, 65536);
    if (!capacity) return rgb;
    const buffer = api.malloc(capacity*4);
    if (!buffer) throw new Error('Cannot allocate Lab image');
    try {
        for (let start=0; start<count; start+=capacity) {
            const length = Math.min(capacity,count-start), stop = (start+length)*3;
            const rgba = new Uint8Array(api.memory.buffer, buffer, length*4);
            for (let i=start*3, j=0; i<stop; i+=3,j+=4) {
                rgba[j]=data[i]; rgba[j+1]=data[i+1]; rgba[j+2]=data[i+2]; rgba[j+3]=255;
            }
            api.lab_to_rgb(buffer,length);
            const converted = new Uint8Array(api.memory.buffer, buffer, length*4);
            for (let i=start*3,j=0; i<stop; i+=3,j+=4) {
                rgb[i]=converted[j]; rgb[i+1]=converted[j+1]; rgb[i+2]=converted[j+2];
            }
        }
        return rgb;
    } finally { api.free(buffer); }
}
