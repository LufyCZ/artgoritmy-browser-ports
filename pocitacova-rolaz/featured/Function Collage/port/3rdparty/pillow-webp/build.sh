#!/bin/sh
# Usage: sh build.sh /abs/path/libwebp-1.6.0 /abs/path/wasi-sdk-26 /abs/path/scratch-build
set -eu
src=$1
sdk=$2
build=$3
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cmake -S "$src" -B "$build" -DCMAKE_TOOLCHAIN_FILE="$sdk/share/cmake/wasi-sdk.cmake" \
  -DCMAKE_BUILD_TYPE=MinSizeRel -DWEBP_ENABLE_SIMD=OFF -DWEBP_USE_THREAD=OFF \
  -DWEBP_BUILD_ANIM_UTILS=OFF -DWEBP_BUILD_CWEBP=OFF -DWEBP_BUILD_DWEBP=OFF \
  -DWEBP_BUILD_GIF2WEBP=OFF -DWEBP_BUILD_IMG2WEBP=OFF -DWEBP_BUILD_VWEBP=OFF \
  -DWEBP_BUILD_WEBPINFO=OFF -DWEBP_BUILD_WEBPMUX=OFF -DWEBP_BUILD_EXTRAS=OFF \
  -DWEBP_BUILD_LIBWEBPMUX=OFF
cmake --build "$build" --target webp webpdemux
"$sdk/bin/clang" -Oz -mexec-model=reactor -I"$src/src" \
  "$here/bridge.c" "$build/libwebpdemux.a" "$build/libwebp.a" "$build/libsharpyuv.a" \
  -Wl,--strip-all,--export=malloc,--export=free,--export=pillow_encode_webp,--export=pillow_decode_webp,--export=WebPFree \
  -o "$here/pillow-libwebp.wasm"
