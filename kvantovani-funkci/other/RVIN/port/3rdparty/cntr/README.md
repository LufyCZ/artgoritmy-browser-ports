# RVIN’s Matplotlib contour tracer

`cntr.c` uses the GIST contour tracer, masking and path reconstruction
from `src/cntr.c` in the [Matplotlib 1.3.1 source
distribution](https://pypi.org/project/matplotlib/1.3.1/#files), the
release bundled with RVIN. See `MATPLOTLIB-LICENSE` and `YORICK-LICENSE`.
The Python and NumPy bindings are replaced by a standalone ABI.

`trace_grid` builds an integer mesh and masks nonfinite samples. It runs
the original two passes for each level (or band), preserving compound
path boundaries and the original vertex order. A callback emits each
compound as coordinates and move/line codes. The browser handles the
axis transform, collection colors and AGG drawing. The ABI checks
allocation sizes and validates output writes against the first pass.

Build with `WASI_SDK_PATH` set and run `sh build.sh`. The shipped binary
was built with WASI SDK 27 (clang 20.1.8) and has SHA-256
`feb7e759c0814898d3ef855402fcb6b2666535bfd4949e9647ab62c7a96c631d`.

Raster and all four vector backends consume the same traced contours.
The [paired SVG replay](../../../../../../../_work/test/RVIN/native-vector/README.md)
checks every serialized vertex and compound path against Windows. The
[paired raster navigation replay](../../../../../../../_work/test/RVIN/native-contour-navigation/README.md)
records the tested results and the remaining filled-contour differences.
