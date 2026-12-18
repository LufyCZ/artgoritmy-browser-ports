#!/usr/bin/env bash
set -euo pipefail

: "${WASI_SDK_PATH:?Set WASI_SDK_PATH to WASI SDK 26}"
source=$(cd "$(dirname "$0")" && pwd)
output=${1:-"$source/../grayraster.wasm"}
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
"$WASI_SDK_PATH/bin/clang" -Oz -fwrapv -mexec-model=reactor -mexception-handling \
    -mllvm -wasm-enable-sjlj -I"$source" "$source/bridge.c" "$source/qgrayraster.c" \
    -lsetjmp -Wl,--strip-all,--export=raster_points,--export=raster_tags,--export=raster_contours,--export=raster_mask \
    -o "$build/grayraster.wasm"
install -m 644 "$build/grayraster.wasm" "$output"
