#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${WASI_SDK_PATH:?Set WASI_SDK_PATH to WASI SDK 26}"
"$WASI_SDK_PATH/bin/clang" -O2 -mexec-model=reactor -ffp-contract=off -D_DEFAULT_SOURCE \
  -Wl,--strip-all,--export=malloc,--export=free,--export=heart_mask,--export=heart_ellipse,--export=prism_path \
  -Iadapter -Iupstream upstream/{Renderer,Stroker,Helpers,Curve}.c adapter/heart-mask.c -o heart-mask.wasm
