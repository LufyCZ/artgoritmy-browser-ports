# Function Collage WebP codec

The original uses Pillow's default lossy RGB WebP output. This module
uses [libwebp 1.6.0](https://github.com/webmproject/libwebp/releases/tag/v1.6.0)
at quality 80, method 4, with no embedded metadata. Both Windows
holdouts match the resulting file bytes. The browser only loads the
module on WebP open or save. It imports no host APIs. The decoder uses
libwebp’s animation API for both still and animated WebP, as Pillow does.
The app consumes the first decoded canvas without premultiplying its alpha.

Use `build.sh` with that libwebp source tree, the Linux x86-64 binary
release of [WASI SDK 26](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-26),
and a scratch directory. The binary SHA-256 is
`1e5b799a5f1876e9b8e6eb8ee74a9119a0127c73429194d0786b829c4475ed88`.
See [COPYING](COPYING), [PATENTS](PATENTS) and the
[WASI and compiler-rt notices](../pillow-zlib/).
