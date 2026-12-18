#!/usr/bin/env bash
set -euo pipefail

: "${WASI_SDK_PATH:?Set WASI_SDK_PATH to WASI SDK 26}"
src=$(cd "$(dirname "$0")" && pwd)
"$WASI_SDK_PATH/bin/clang" -O2 -ffp-contract=off -fno-strict-aliasing -fwrapv -fno-builtin \
    -D__LITTLE_ENDIAN -Dsin=rotate_sin -Dcos=rotate_cos -nostartfiles \
    -Wl,--no-entry,--strip-all,--export=rotate_cos,--export=rotate_sin \
    "$src/"*.c -lm -o "$src/../rotation.wasm"
chmod 644 "$src/../rotation.wasm"
