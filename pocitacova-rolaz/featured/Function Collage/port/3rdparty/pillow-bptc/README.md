# Pillow BC6H and BC7 decoder

This WebAssembly module uses the CC0 BC6H and BC7 block routines from
Pillow 12.1.0's `src/libImaging/BcnDecode.c`. The build verifies the
source SHA-256, extracts the block routines without changing them, and
compiles them with a scanline adapter. The adapter clips the final
block column and row and writes RGB for BC6H or RGBA for BC7. It works
one four-line group at a time without allocating an entire image in
WebAssembly memory.

Build with WASI SDK 26:

```sh
sh build.sh /abs/path/Pillow-12.1.0 /abs/path/wasi-sdk-26.0-x86_64-linux
```

The paired Windows executable and the Pillow source version are pinned
by the [paired DDS reference](../../../../../../../_work/test/Function%20Collage/native/dds-bptc/README.md).
The source file declares a [CC0 dedication](https://creativecommons.org/publicdomain/zero/1.0/).

The WASI SDK 26 output has SHA-256
`219817e71942316cbcb4a9532020cbf757071f19a677317d71214c1518ddcd9b`.
