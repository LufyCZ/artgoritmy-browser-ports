# Function Collage PNG compressor

The browser loads this WebAssembly module locally when exporting PNG. It
combines the app's small C bridge with [zlib-ng 2.3.2](https://github.com/zlib-ng/zlib-ng/releases/tag/2.3.2).
The build turns off CPU-specific optimizations and does not import any host APIs.
The bridge feeds one filtered row at a time and refills its output at the
same bounds as Pillow's PNG writer. An unbounded output buffer produces
different compressed bytes for some images with multiple IDAT chunks.

Use `build.sh` with that zlib-ng source tree, the Linux x86-64 binary release
of [WASI SDK 26](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-26),
and a scratch directory. The SDK packages wasi-libc revision
`3f7eb4c7d6ede4dde3c4bffa6ed14e8d656fe93f` and LLVM 20.1.8.
The SHA-256 of the resulting binary is
`f7394cea939eaa1295726347ef214d4bdd7f6c2f0883d083ba1ed2d50a2df4c9`.
The accompanying notices cover zlib-ng, wasi-libc and compiler-rt.
