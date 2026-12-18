# Function Collage JPEG 2000 codec

This WebAssembly reactor uses [OpenJPEG 2.5.4](https://github.com/uclouvain/openjpeg/releases/tag/v2.5.4),
the same codec version used by the Pillow 12.1.0 reference build. The bridge
uses the reversible RGB parameters and one planar tile used by
[Pillow's JPEG 2000 writer](https://github.com/python-pillow/Pillow/blob/12.1.0/src/libImaging/Jpeg2KEncode.c).
It reads full-resolution and subsampled image planes through memory streams. Sample conversion
follows [Pillow's decoder](https://raw.githubusercontent.com/python-pillow/Pillow/12.1.0/src/libImaging/Jpeg2KDecode.c)
and distinguishes the raw and boxed 9-bit grayscale cases. Signed samples
receive a midpoint bias before conversion. Wider grayscale is returned
as a 16-bit array rather than flattened to bytes.
Subsampled color planes and explicit sYCC use tile-local unpacking and
Pillow's integer color conversion so odd tile dimensions and alpha are
handled the same way.
Boxed palette and CMYK modes follow
[Pillow's JP2 header parser](https://raw.githubusercontent.com/python-pillow/Pillow/12.1.0/src/PIL/Jpeg2KImagePlugin.py).
The bridge preserves palette indices instead of asking OpenJPEG to
expand or reorder them.

Run `build.sh` with the official OpenJPEG 2.5.4 source tree, the Linux x86-64
[WASI SDK 26](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-26)
and a scratch build directory. The source tarball SHA-256 is
`a695fbe19c0165f295a8531b1e4e855cd94d0875d2f88ec4b61080677e27188a`.
The build disables threading and replaces the unused CPU timing helper with
a constant for WASI. The JavaScript loader supplies no environment variables
or live filesystem descriptors. The resulting reactor SHA-256 is
`f63a1ff5325ea6f6536fdee135f2298dd3195f89ea4acfd1e460809d80fbd36c`.

OpenJPEG's license is retained here. The same [WASI libc notice](../pillow-zlib/WASI-LIBC-LICENSE.txt),
[WASI source notices](../pillow-zlib/wasi-libc-notices) and
[compiler-rt notice](../pillow-zlib/COMPILER-RT-LICENSE.txt) apply to the build.
