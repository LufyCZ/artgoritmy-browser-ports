#!/bin/sh
# Usage: sh build.sh /abs/path/Pillow-12.1.0 /abs/path/wasi-sdk-26
set -eu
src=$1/src/libImaging
sdk=$2
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
"$sdk/bin/clang" -Oz -mexec-model=reactor -I"$here" -I"$src" \
  "$here/bridge.c" "$src/Quant.c" "$src/QuantHash.c" "$src/QuantHeap.c" "$src/QuantOctree.c" "$src/GifEncode.c" \
  -Wl,--strip-all,--export=malloc,--export=free,--export=pillow_encode_gif \
  -o "$here/pillow-gif.wasm"
