# RVIN's AGG WebAssembly module

This uses the Anti-Grain Geometry 2.4 sources carried by Matplotlib 1.3.1, the renderer shipped with RVIN. The original C++ implements clipping, joins, caps, cubic subdivision and scanline coverage. The portable Matplotlib path cleanup templates use the original default simplification threshold of 1/9 and the 128-vertex eligibility rule for individual lines. Raster contour collections use their own path snapping and bypass individual-line simplification and preliminary clipping. PGF contours use the same clipping and simplification templates to emit cleaned vector vertices in display units.

- `include/` and `upstream/` are the transitive subset of Matplotlib 1.3.1's `agg24/include` and `agg24/src` used by the build. Trailing whitespace is normalized. `AGG-LICENSE` contains the vendor license.
- `path_converters.h` extracts EmbeddedQueue, PathClipper, PathSnapper and PathSimplifier from Matplotlib's `src/path_converters.h` without its Python/NumPy-dependent declarations. The tiny rounding helper is equivalent to the original for the bounded linewidth inputs. See `MATPLOTLIB-LICENSE`.
- `raster.cpp` is the browser ABI. It accepts float64 coordinates, starts a new path after a separator, and sends coverage spans to the JavaScript color compositor or cleaned vertices to the PGF writer. RVIN still computes coordinates and axes in JavaScript.
- `build.sh` uses clang with ordinary IEEE floating-point operations and no host toolchain SIMD. The cell-limit exception maps to a Wasm trap so the browser can discard that allocation arena and report the limit.

Set `WASI_SDK_PATH` and run `sh build.sh`. The shipped binary was built with the WASI SDK's clang 20.1.8. Its SHA-256 is `8ccf65f9af602990f56f0bcf2b20598ae5e9d8c67e16fa6035b4f4e9539926ed`.

See the [Windows dense-stroke replay](../../../../../../../_work/test/RVIN/native-agg-dense/README.md). Same source does not imply identical x87 arithmetic, layout, sampling, or upstream numerical behavior.
