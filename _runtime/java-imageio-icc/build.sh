#!/usr/bin/env bash
set -euo pipefail

: "${WASI_SDK_PATH:?Set WASI_SDK_PATH to WASI SDK 26}"
out=$(cd "$(dirname "$0")" && pwd)
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
source_url=https://codeload.github.com/mm2/Little-CMS/tar.gz/refs/tags/lcms2.19
source_hash=6acc3eb5fac194acc85331194133ad1d4a60419dad16b3bc225a7d27380a5b3a
if [ "$#" -gt 0 ]; then
    cp "$1" "$build/release.tar.gz"
else
    curl -fsSL "$source_url" -o "$build/release.tar.gz"
fi
printf '%s  %s\n' "$source_hash" "$build/release.tar.gz" | sha256sum -c -
mkdir "$build/source"
tar -xzf "$build/release.tar.gz" -C "$build/source" --strip-components=1
LC_ALL=C SOURCE_DATE_EPOCH=0 "$WASI_SDK_PATH/bin/clang" -O2 -ffp-contract=off -DCMS_NO_PTHREADS=1 -mexec-model=reactor \
    -ffile-prefix-map="$build/source=/lcms-src" -ffile-prefix-map="$out=/icc-runtime" \
    -I"$build/source/include" "$out/bridge.c" "$build"/source/src/cms*.c \
    -Wl,--strip-all,--export=malloc,--export=free,--export=convert_jpeg_rgb,--export=convert_getrgb \
    -o "$build/java-imageio-icc.wasm"
install -m 644 "$build/java-imageio-icc.wasm" "$out/java-imageio-icc.wasm"
