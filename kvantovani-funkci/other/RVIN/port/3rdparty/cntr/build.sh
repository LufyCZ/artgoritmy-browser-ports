#!/bin/sh
set -eu
cd "$(dirname "$0")"
: "${WASI_SDK_PATH:?Set WASI_SDK_PATH to a WASI SDK installation}"
"$WASI_SDK_PATH/bin/clang" -std=c17 -O3 -ffp-contract=off -mexec-model=reactor \
  -Wl,--export=trace_grid -Wl,--export=malloc -Wl,--export=free \
  -Wl,--strip-all cntr.c -o contours.wasm
chmod 644 contours.wasm
