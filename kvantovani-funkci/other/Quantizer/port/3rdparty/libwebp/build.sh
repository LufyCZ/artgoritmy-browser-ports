#!/bin/sh
# Usage: sh build.sh /abs/path/libwebp-0.6.0 /abs/path/wasi-sdk /abs/path/build [/path/to/modern/config.sub]
set -eu
src=$1
sdk=$2
build=$3
config_sub=${4:-/usr/share/misc/config.sub}
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
mkdir -p "$build"
work=$(mktemp -d "$build/webp-wasi.XXXXXX")
cp -pR "$src" "$work/source"
# The upstream 2017 config.sub doesn't recognize the WASI target.
cp "$config_sub" "$work/source/config.sub"
mkdir "$work/objects"
cd "$work/objects"
CC="$sdk/bin/clang" AR="$sdk/bin/llvm-ar" RANLIB="$sdk/bin/llvm-ranlib" \
  CFLAGS="-Oz -DNDEBUG -ffp-contract=off" \
  ../source/configure --host=wasm32-unknown-wasi --disable-shared --enable-static \
    --disable-threading --disable-avx2 --disable-sse4.1 --disable-sse2 --disable-neon \
    --disable-png --disable-jpeg --disable-tiff --disable-gif --disable-wic --disable-gl
make -C src -j "${JOBS:-4}"
"$sdk/bin/clang" -Oz -mexec-model=reactor -I"$work/source/src" \
  "$here/bridge.c" src/.libs/libwebp.a \
  -Wl,--strip-all,--export=malloc,--export=free,--export=WebPFree,--export=encode_quantizer_webp \
  -o "$here/quantizer-libwebp.wasm"
chmod 644 "$here/quantizer-libwebp.wasm"
