# IJG 6a decoder

This software is based in part on the work of the Independent JPEG Group.
ComputatorVision and Letterist use the IJG 6a decoder for the original
Windows JPEG stream recovery and native error numbers. Letterist selects
the shared Borland floating-point inverse DCT from
[borland-idct.c](../libjpeg/borland-idct.c). ComputatorVision uses the integer
transform. The bridge
supplies end markers to the in-memory source at EOF, normalizes CMYK output
for the shared VCL raster converter, and reproduces the VCL bitmap's
red/blue swap when the codec passes stored RGB components straight through.

The decoder links the shared Borland transform in place of IJG's floating
transform. It is built from the unmodified
[IJG 6a release](https://www.ijg.org/files/) using WASI SDK 26.0. The archive
`jpegsrc.v6a.tar.gz` has SHA-256
`0e963fdd29d5049f61f3dc137bdc9437473a0ad505dbcfc8925f0fcad46c5929`.
The original terms are in [README.ijg-6a](README.ijg-6a). See the
[WASI libc notices](../libjpeg/WASI-LIBC-LICENSE.txt) and
[compiler runtime license](../libjpeg/COMPILER-RT-LICENSE.txt).

Run `./configure` in the extracted IJG source directory to generate
`jconfig.h`, then build the decoder from this directory.

```sh
sh build-ijg6a.sh /path/to/jpeg-6a /path/to/wasi-sdk-26.0-x86_64-linux ijg6a-decoder.wasm
```
