#!/bin/sh
# Usage: sh build.sh /abs/path/zlib-ng-2.3.2 /abs/path/wasi-sdk-26.0-x86_64-linux /abs/path/scratch-build
set -eu
zlib_src=$1
wasi_sdk=$2
build=$3
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cmake -S "$zlib_src" -B "$build" -DCMAKE_TOOLCHAIN_FILE="$wasi_sdk/share/cmake/wasi-sdk.cmake" \
  -DCMAKE_BUILD_TYPE=MinSizeRel -DZLIB_COMPAT=ON -DBUILD_TESTING=OFF \
  -DWITH_GZFILEOP=OFF -DWITH_OPTIM=OFF -DBUILD_SHARED_LIBS=OFF
cmake --build "$build"
"$wasi_sdk/bin/clang" -Oz -mexec-model=reactor -I"$build" -I"$zlib_src" \
  "$here/bridge.c" "$build/libz.a" \
  -Wl,--strip-all,--export=malloc,--export=free,--export=png_zlib_bound,--export=png_zlib_rows \
  -o "$here/pillow-zlib-ng.wasm"
