#!/bin/sh
# Usage: sh build.sh /abs/path/openjpeg-2.5.4 /abs/path/wasi-sdk-26 /abs/path/scratch-build
set -eu
src=$1
sdk=$2
build=$3
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
stage="${build%/}-source"
mkdir -p "$stage"
cp -R "$src/." "$stage/"
# The codec's unused CPU timing helper assumes getrusage is available on UNIX.
sed -i '/^OPJ_FLOAT64 opj_clock(void)/,$s/^#ifdef _WIN32$/#if defined(__wasi__)\n    return 0.0;\n#elif defined(_WIN32)/' \
  "$stage/src/lib/openjp2/opj_clock.c"
sed -i '/^#include <windows.h>/{n;s/^#else$/#elif !defined(__wasi__)/;}' \
  "$stage/src/lib/openjp2/opj_clock.c"
src=$stage
cmake -S "$src" -B "$build" -DCMAKE_TOOLCHAIN_FILE="$sdk/share/cmake/wasi-sdk.cmake" \
  -DCMAKE_BUILD_TYPE=MinSizeRel -DBUILD_SHARED_LIBS=OFF -DOPJ_USE_THREAD=OFF \
  -DBUILD_CODEC=OFF -DBUILD_TESTING=OFF
cmake --build "$build" --target openjp2
"$sdk/bin/clang" -Oz -mexec-model=reactor -I"$src/src/lib/openjp2" -I"$build/src/lib/openjp2" \
  "$here/bridge.c" "$build/bin/libopenjp2.a" \
  -Wl,--strip-all,--export=malloc,--export=free,--export=pillow_encode_jp2,--export=pillow_decode_jp2 \
  -o "$here/pillow-openjpeg.wasm"
chmod 644 "$here/pillow-openjpeg.wasm"
