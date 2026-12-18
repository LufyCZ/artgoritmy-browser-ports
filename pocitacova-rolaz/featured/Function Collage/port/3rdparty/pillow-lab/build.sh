#!/usr/bin/env bash
set -euo pipefail

: "${WASI_SDK_PATH:?Set WASI_SDK_PATH to WASI SDK 26}"
out=$(cd "$(dirname "$0")" && pwd)
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
if [[ $# -gt 0 ]]; then
    cp "$1" "$stage/lcms.tar.gz"
else
    curl -fsSL https://codeload.github.com/mm2/Little-CMS/tar.gz/refs/tags/lcms2.17 -o "$stage/lcms.tar.gz"
fi
printf '%s  %s\n' 6e6f6411db50e85ae8ff7777f01b2da0614aac13b7b9fcbea66dc56a1bc71418 "$stage/lcms.tar.gz" | sha256sum -c -
mkdir "$stage/source"
tar -xzf "$stage/lcms.tar.gz" -C "$stage/source" --strip-components=1
LC_ALL=C SOURCE_DATE_EPOCH=0 "$WASI_SDK_PATH/bin/clang" -O2 -ffp-contract=off -DCMS_NO_PTHREADS=1 -mexec-model=reactor \
    -ffile-prefix-map="$stage/source=/lcms-src" -ffile-prefix-map="$out=/lab-bridge" \
    -I"$stage/source/include" "$out/bridge.c" "$stage"/source/src/cms*.c \
    -Wl,--strip-all,--export=malloc,--export=free,--export=initialize_lab,--export=lab_to_rgb \
    -o "$stage/pillow-lab.wasm"
install -m 644 "$stage/pillow-lab.wasm" "$out/pillow-lab.wasm"
