// These codecs access their input in memory. WASI's descriptor imports
// cannot read host files, and the host environment is not exposed.
export async function instantiateMemoryCodec(binary, name) {
    let codec;
    const badFD = () => 8; // WASI EBADF
    const wasi = {
        environ_get:() => 0,
        environ_sizes_get(count, size) {
            const view = new DataView(codec.memory.buffer);
            view.setUint32(count,0,true);
            view.setUint32(size,0,true);
            return 0;
        },
        fd_close:badFD, fd_fdstat_get:badFD, fd_fdstat_set_flags:badFD,
        fd_prestat_get:badFD, fd_prestat_dir_name:badFD,
        fd_read:badFD, fd_write:badFD, fd_seek:badFD, path_open:() => 76,
        clock_time_get(id, _precision, address) {
            if (id !== 0 && id !== 1) return 28;
            const time = id === 0 ? BigInt(Date.now()) * 1_000_000n : BigInt(Math.floor(performance.now() * 1_000_000));
            new DataView(codec.memory.buffer).setBigUint64(address,time,true);
            return 0;
        },
        proc_exit(code) { throw new Error(`${name} codec exited with status ${code}`); },
    };
    const {instance} = await WebAssembly.instantiate(binary,{wasi_snapshot_preview1:wasi});
    codec = instance.exports;
    codec._initialize();
    return codec;
}
