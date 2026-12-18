# Quantizer WebP encoder

This export-only WebAssembly module builds [libwebp 0.6.0](https://chromium.googlesource.com/webm/libwebp/+/v0.6.0).
Quantizer's August 2017 ImageMagick module imports `libwebp-7.dll`, the ABI
provided by that release. The native archive omits the DLL. The paired test
uses the unchanged module with a locally built Windows copy of 0.6.0.

ImageMagick feeds the compressor straight ARGB at the default lossy quality 75,
method 4 and alpha quality 100. The bridge follows that path, including
libwebp's normal handling of fully transparent pixels. It does not expose
image decoding or use canvas. No host APIs are imported by the module.
The browser fetches it only when saving WebP.

Run `build.sh` with that source tree, the Linux x86-64 binary release of
[WASI SDK 26](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-26),
and a scratch directory. The script refreshes `config.sub` in a temporary
source copy because the 2017 version predates the WASI target. The optional
fourth argument specifies a recent copy of that script.

SHA-256 of `quantizer-libwebp.wasm`:
`30cfd43caac18337c0d7985d8a5a7fddad0d16eb14576c07a97e853384dbda16`.

See [COPYING](COPYING), [PATENTS](PATENTS), and the build runtime notices for
[WASI libc](../../../../../../_runtime/libjpeg/WASI-LIBC-LICENSE.txt) and
[compiler-rt](../../../../../../_runtime/libjpeg/COMPILER-RT-LICENSE.txt).
