# Windows GDI+ memory-bitmap PNG

`MemoryBmp.mjs` encodes straight RGBA with the default GDI+ fresh-bitmap
metadata, filter zero, the measured zlib options, and the 64 KiB-aligned
IDAT boundaries. It accounts for every complete block already written by
metadata and emits Windows' empty msOD padding chunk when necessary.
The [long-metadata replay](../../../_work/test/Ascii-Art/native-png-blocks/README.md)
checks exact offsets and bytes from the original codec and app. The encoder
does not perform drawing or color management.

The indexed path keeps the supplied indices and palette, packs sub-byte
samples, and uses the packed-row compression profile measured on Windows.
See the [ASCII ART cross-format replay](../../../_work/test/Ascii-Art/native-indexed-matrix/README.md).

DronDraw's [encoder tests](../../../_work/test/DronDraw/encoder.test.mjs)
compare unchanged native PNGs byte for byte, including a multi-IDAT
Wordizer reference. `../pako/deflate.mjs` is the same pako build distributed with
Wordizer. See its accompanying [license](../pako/LICENSE.txt).

`DecodeAlpha.mjs` decodes straight RGB and alpha from the supported PNG
variants without going through Canvas. The hidden RGB is needed when
TextGesture encodes a JPEG or Astrid clones a settings tile to 24-bit RGB.
It can also expose palette indices for applications that preserve indexed
pixel formats. The Astrid replay includes an RGBA PNG and a four-bit transparent palette
PNG with per-entry alpha, compared to the native GDI+ pixel reads and
actual application exports.
