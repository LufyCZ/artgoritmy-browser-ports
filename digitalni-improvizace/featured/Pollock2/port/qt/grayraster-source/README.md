# Pollock2 Qt grayscale rasterizer

`qgrayraster.c` and the two private headers come from Qt 4.8.1
(`src/gui/painting`). Qt's gray raster is derived from FreeType by David
Turner, Robert Wilhelm and Werner Lemberg. The original source notices and
the [LGPL](LICENSE.LGPL), [Qt LGPL exception](LGPL_EXCEPTION.txt) and
[FreeType license](FTL.TXT) are included. The linked toolchain notices are
in the catalog's [WASI libc](../../../../../../_runtime/java2d-freetype/WASI-LIBC-LICENSE.txt) and
[compiler-rt](../../../../../../_runtime/java2d-freetype/COMPILER-RT-LICENSE.txt) files.

`bridge.c` converts each grayscale span into a small coverage mask. The
browser supplies Qt's 26.6 outline points and composites the mask over the
gradient stop strip and the 176×176 geometry preview. The module has no
host imports.

Build the browser module with [WASI SDK 26](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-26).
Set `WASI_SDK_PATH` to the unpacked SDK and run `./build.sh`. The script
writes `../grayraster.wasm` by default and accepts an alternate output path
as its first argument. The complete sources needed to rebuild the
module are in this directory.

[Qt 4.8.1 painting sources](https://github.com/qt/qt/tree/v4.8.1/src/gui/painting)
