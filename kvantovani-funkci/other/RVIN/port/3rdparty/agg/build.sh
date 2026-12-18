#!/bin/sh
set -eu
cd "$(dirname "$0")"
: "${WASI_SDK_PATH:?Set WASI_SDK_PATH to a WASI SDK installation}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT HUP INT TERM
cp include/*.h "$work/"
# Native AGG throws std::overflow_error on its cell-allocation limit.
# Leave the upstream header intact and turn that exceptional path into
# a Wasm trap so we can build without a C++ exception runtime.
sed 's/throw std::overflow_error("Allocated too many blocks");/__builtin_trap();/' \
  include/agg_rasterizer_cells_aa.h > "$work/agg_rasterizer_cells_aa.h"
"$WASI_SDK_PATH/bin/clang++" -std=c++14 -Wno-deprecated-register -O3 -ffp-contract=off -fno-exceptions \
  -mexec-model=reactor -I "$work" raster.cpp upstream/agg_vcgen_stroke.cpp upstream/agg_curves.cpp \
  -Wl,--export=render_coverage -Wl,--export=clean_polyline -Wl,--export=malloc -Wl,--export=free \
  -Wl,--strip-all -o raster.wasm
chmod 644 raster.wasm
