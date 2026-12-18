# Shared libjpeg codecs

This WebAssembly reactor uses [libjpeg-turbo 3.1.3](https://github.com/libjpeg-turbo/libjpeg-turbo/releases/tag/3.1.3),
the version identified by Function Collage's original Windows Pillow extension.
The shared JavaScript wrapper also supplies stored-raster RGB and grayscale
decoding to Grandphics. Grandphics rejects CMYK at its own app boundary.
The decoder uses libjpeg-turbo's default chroma upsampling unless a caller
explicitly opts into `boxUpsampling`. JCollage does so for vertical-only
4:4:0 JPEGs to reproduce the original Java 8 ImageIO reader. The default
decoded pixels were unchanged on 17 baseline, progressive and profiled
inputs from the existing project fixtures.
The decoder uses a 64-bit Huffman bit buffer on WebAssembly to match the
desktop library's read-ahead behavior. When decoding suspends, the bridge
returns the unprocessed byte count, which Function Collage includes in its
Pillow-style truncation diagnostic. A missing quantization table in the first
scan carries the completed header's dimensions with the decode error so
Rollage can reproduce the transparent raster published by Java AWT.
Letterist and ComputatorVision use the
separate [IJG 6a decoder](../ijg/IJG-6A.md).
It loads on the first JPEG import. It uses no browser image API and
imports no host functions. WASM exception handling lets libjpeg return
decoding errors through the C bridge and release allocations.

Quantizer uses a separate, lazily loaded encoder reactor with optimized
Huffman tables and the floating-point DCT. Standalone JPEG uses one
grayscale component or 4:4:4 color. PJPEG uses the encoder's standard
progressive scan script. JNG uses grayscale or 4:2:0 color and stores alpha separately.
The encoder takes straight samples without compositing alpha. The build recompiles only the DCT
manager with round-to-nearest, ties-to-even coefficient quantization, matching
the Windows x86 SIMD conversion in the original encoder. The decoder and
encoder remain separate reactors.

Run `build.sh` with that source tree, the Linux x86-64 binary release
of [WASI SDK 26](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-26),
and a scratch directory. The checked-in files have these SHA-256 hashes:

- Decoder: `2d03eff7be05c6ba82f83fde60cedb0554ebf7684f77c165c5b79de4fd0a353d`
- Encoder: `098ac482e13aed8b1587d97e0c7738ed34b4a7a329d4803c052b0647c4da0759`

This directory contains the JPEG library's licensing and attribution.
For the SDK runtime notices also distributed with this build, see the
[WASI](WASI-LIBC-LICENSE.txt) and [compiler-rt](COMPILER-RT-LICENSE.txt) notices in this directory.

This software is based in part on the work of the Independent JPEG Group.
