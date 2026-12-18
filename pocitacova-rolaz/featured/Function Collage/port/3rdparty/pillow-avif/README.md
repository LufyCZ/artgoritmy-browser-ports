# Pillow AVIF bridge for WebAssembly

The bridge follows Pillow 12.1.0's AVIF still-image defaults and
first-frame RGB conversion. It uses [libavif 1.3.0](https://github.com/AOMediaCodec/libavif/tree/v1.3.0),
[libaom 3.12.1](https://aomedia.googlesource.com/aom/+/refs/tags/v3.12.1),
and [libyuv at the commit pinned by libavif 1.3.0](https://chromium.googlesource.com/libyuv/libyuv/+/4db2af62dab48895226be6b52737247e898ebe36).
The Windows Pillow build uses dav1d for decoding. This module uses
libaom for both directions and uses libyuv for decode color conversion.
For encoding, the bridge explicitly reproduces x86 libyuv's full-range
BT.601 conversion, including vertical-then-horizontal rounded chroma
averaging, and applies Pillow's color tags. Setting two logical threads
selects the measured Pillow AOM settings without spawning threads in
WebAssembly. Recorded Windows saves and the measured Pillow holdouts
match byte for byte.

Build offline from those source directories with WASI SDK 26, CMake,
and Ninja:

```sh
sh build.sh /abs/path/libavif-1.3.0 /abs/path/libaom-3.12.1 /abs/path/libyuv /abs/path/wasi-sdk-26.0-x86_64-linux
```

The AOM code uses WebAssembly exception handling for setjmp/longjmp
and a four-MiB stack. The default stack was too small for consecutive
widescreen encodes in the matching AOM mode. The browser supplies clocks
but gives the codec no file access. See the [paired AVIF workflows](../../../../../../../_work/test/Function%20Collage/native/avif/README.md).
