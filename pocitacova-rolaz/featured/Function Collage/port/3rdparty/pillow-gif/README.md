# Function Collage GIF encoder

This module uses the median-cut quantizer and GIF LZW encoder from
[Pillow 12.1.0](https://github.com/python-pillow/Pillow/tree/12.1.0/src/libImaging),
the version embedded in the unchanged Function Collage executable.
The bridge adapts the app's RGB pixels to Pillow's internal image types
and writes the single-frame, default GIF87a container. The Python.h file
is a type shim. The binary does not embed a Python runtime and its only
host import reports fatal codec errors.

Run `build.sh` with that Pillow source tree and the Linux x86-64 binary
release of [WASI SDK 26](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-26).
The binary SHA-256 is
`423b7efb2bbe9c98e2672bb684569fe0067401685e6a751530c1d1c87561f867`.

The quantizer, hash tables and heap were written by Toby J Sargeant
(copyright 1998), with additions by Secret Labs AB (1998–2004).
The GIF encoder is copyright Secret Labs AB (1997–1999) and Fredrik
Lundh (1997). See [Pillow's license](PILLOW-LICENSE.txt), the
[octree quantizer notice](OCTREE-NOTICE.txt), and the
[WASI and compiler-rt notices](../pillow-zlib/).
