# Quantizer JPEG 2000 writer

`quantizer-openjpeg.wasm` is an OpenJPEG 2.5.4 reactor that writes only
to memory. Its bridge uses the settings measured in the restored
Quantizer writer, including four 16-bit components with straight alpha,
one lossless layer and no multi-component transform. The archived
ImageMagick module runs with the same OpenJPEG release in the native
reference tests.

Build with the [OpenJPEG 2.5.4 release](https://github.com/uclouvain/openjpeg/releases/tag/v2.5.4)
and [WASI SDK 26](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-26).
Run `sh build.sh /abs/path/openjpeg-2.5.4 /abs/path/wasi-sdk-26 /abs/path/scratch-build`.
The source tarball SHA-256 is
`a695fbe19c0165f295a8531b1e4e855cd94d0875d2f88ec4b61080677e27188a`.
The expected WebAssembly SHA-256 is
`b694fadc0d19f2af1a7ad88f68a28680cb7a41b9eebc4743de8bd2ffc13219a9`.

The [OpenJPEG license](OPENJPEG-LICENSE.txt) and the existing
[WASI libc license](../../../../../../pocitacova-rolaz/featured/Function%20Collage/port/3rdparty/pillow-zlib/WASI-LIBC-LICENSE.txt),
[WASI source notices](../../../../../../pocitacova-rolaz/featured/Function%20Collage/port/3rdparty/pillow-zlib/wasi-libc-notices)
and [compiler-rt license](../../../../../../pocitacova-rolaz/featured/Function%20Collage/port/3rdparty/pillow-zlib/COMPILER-RT-LICENSE.txt)
apply.
