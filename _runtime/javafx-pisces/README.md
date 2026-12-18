# JavaFX software shape rasterizer

`upstream/` contains OpenJFX native Pisces sources (with trailing blank lines removed from headers) from tag
[`jdk-9+181`](https://github.com/openjdk/jfx/tree/jdk-9%2B181/modules/javafx.graphics/src/main/native-prism).
They retain their copyright headers and GPLv2 with Classpath Exception terms
in `LICENSE`. The shipped WebAssembly contains those sources and the
small C adapter in `adapter/`. The adapter uses Pisces's 8×8 sample grid
for nonzero polygon fills, centered strokes, and elliptical paths with
JavaFX's four cubic segments. Its curve-path entry point also renders
transformed FreeType outlines and oblique text decorations. Text layout,
effects, and hardware Prism are separate. It does not require JNI or Java.

Rebuild with WASI SDK 26 by running `WASI_SDK_PATH=/path/to/wasi-sdk bash build.sh`.
Floating-point contraction is disabled to keep single-precision operations
separate. Heart Generator's normal and independent Windows JavaFX 8 software
Save-dialog captures validate the derived implementation in Chromium.
