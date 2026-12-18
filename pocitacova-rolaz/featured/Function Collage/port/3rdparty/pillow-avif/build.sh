#!/bin/sh
# Usage: sh build.sh /abs/path/libavif-1.3.0 /abs/path/libaom-3.12.1 /abs/path/libyuv /abs/path/wasi-sdk-26
set -eu
avif=$1
aom=$2
yuv=$3
sdk=$4
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT HUP INT TERM
cmake -G Ninja -S "$avif" -B "$scratch" -DCMAKE_TOOLCHAIN_FILE="$sdk/share/cmake/wasi-sdk-p1.cmake" \
  -DCMAKE_BUILD_TYPE=MinSizeRel -DBUILD_SHARED_LIBS=OFF -DAVIF_CODEC_AOM=LOCAL -DAVIF_LIBYUV=LOCAL \
  -DAVIF_LIBSHARPYUV=OFF -DAOM_TARGET_CPU=generic -DCONFIG_MULTITHREAD=0 -DENABLE_NASM=OFF \
  -DFETCHCONTENT_SOURCE_DIR_LIBAOM="$aom" -DFETCHCONTENT_SOURCE_DIR_LIBYUV="$yuv" -DFETCHCONTENT_FULLY_DISCONNECTED=ON \
  -DCMAKE_C_FLAGS='-fwasm-exceptions -mllvm -wasm-enable-sjlj'
cmake --build "$scratch" --target avif --parallel "${AVIF_BUILD_JOBS:-6}"
"$sdk/bin/clang" -Os -I"$avif/include" -c "$here/bridge.c" -o "$scratch/bridge.o"
"$sdk/bin/clang++" -Os -fwasm-exceptions -mexec-model=reactor -Wl,-z,stack-size=4194304 \
  -Wl,--strip-all,--export=malloc,--export=free,--export=pillow_avif_free,--export=pillow_avif_encode,--export=pillow_avif_decode \
  "$scratch/bridge.o" "$scratch/libavif_internal.a" "$scratch/_deps/libyuv-build/libyuv.a" "$scratch/_deps/aom-build/libaom.a" \
  -lsetjmp -o "$here/pillow-avif.wasm"
chmod 644 "$here/pillow-avif.wasm"
