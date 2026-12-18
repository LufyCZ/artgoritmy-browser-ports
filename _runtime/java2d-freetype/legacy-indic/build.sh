#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "$0")" && pwd)
: "${WASI_SDK_PATH:?Set WASI_SDK_PATH to WASI SDK 26}"
archive="$root/openjdk-layout-059c51ca136ef88717c490f886f4f94f7ecf6a05.tar.gz"
sha256sum --check <<< "d2267195a9f94c10e17b40dc008fc543a3c343af566521a319cb9a0efa24f5e4  $archive"
build=$(mktemp -d)
trap 'rm -rf -- "$build"' EXIT
tar -xzf "$archive" -C "$build"
source="$build/layout"
mapfile -d '' -t files < <(find "$source" -maxdepth 1 -name '*.cpp' ! -name 'SunLayoutEngine.cpp' -print0 | sort -z)
"$WASI_SDK_PATH/bin/clang++" -Oz -std=c++11 -DLE_STANDALONE -I"$source" \
    -Wno-c++11-narrowing -Wno-invalid-source-encoding -Wno-delete-non-abstract-non-virtual-dtor \
    -mexec-model=reactor -Wl,--strip-all -Wl,--export=malloc -Wl,--export=free \
    -Wl,--export=font_units_per_em -Wl,--export=shape_run \
    "${files[@]}" "$root/bridge.cpp" -o "$build/layout.wasm"
install -m 644 "$build/layout.wasm" "$root/layout.wasm"
