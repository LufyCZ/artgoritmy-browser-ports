#!/usr/bin/env bash
set -euo pipefail

: "${WASI_SDK_PATH:?Set WASI_SDK_PATH to WASI SDK 26}"
out=$(cd "$(dirname "$0")" && pwd)
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
source_url=https://codeload.github.com/freetype/freetype/tar.gz/refs/tags/VER-2-14-3
source_hash=dc49de6b01a266eef4876a4dd34d9842c475d3e28ff2eff63bd2fb760ab56261
if [ "$#" -gt 0 ]; then
    cp "$1" "$build/release.tar.gz"
else
    curl -fsSL "$source_url" -o "$build/release.tar.gz"
fi
printf '%s  %s\n' "$source_hash" "$build/release.tar.gz" | sha256sum -c -
mkdir "$build/source"
tar -xzf "$build/release.tar.gz" -C "$build/source" --strip-components=1
# Keep TrueType and OpenType CFF, their helpers, and the bitmap renderers.
sed -i '/^FT_USE_MODULE( /{ /autofit_module_class\|tt_driver_class\|cff_driver_class\|psaux_module_class\|pshinter_module_class\|psnames_module_class\|sfnt_module_class\|ft_smooth_renderer_class\|ft_raster1_renderer_class/!d; }' \
    "$build/source/include/freetype/config/ftmodule.h"
cmake -S "$build/source" -B "$build/wasm" -G Ninja -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_TOOLCHAIN_FILE="$WASI_SDK_PATH/share/cmake/wasi-sdk.cmake" -DWASI_SDK_PREFIX="$WASI_SDK_PATH" \
    -DFT_DISABLE_ZLIB=ON -DFT_DISABLE_BZIP2=ON -DFT_DISABLE_PNG=ON -DFT_DISABLE_HARFBUZZ=ON -DFT_DISABLE_BROTLI=ON \
    "-DCMAKE_C_FLAGS=-ffp-contract=off -mexception-handling -mllvm -wasm-enable-sjlj"
cmake --build "$build/wasm"
awt="$out/../../digitalni-improvizace/other/PseudoPollock/port/3rdparty/java2d/source/native"
"$WASI_SDK_PATH/bin/clang" -O2 -ffp-contract=off -mexec-model=reactor -mexception-handling -mllvm -wasm-enable-sjlj \
    -I"$build/source/include" -I"$build/wasm/include" -I"$awt" -fwrapv \
    "$out/bridge.c" "$out/mono.c" "$awt/ProcessPath.c" "$build/wasm/libfreetype.a" -lsetjmp \
    -Wl,--strip-all,--export=malloc,--export=free,--export=open_face,--export=glyph_index,--export=prepare_strike,--export=raster_glyph,--export=prism_glyph,--export=glyph_buffer,--export=layout_glyph_point,--export=outline_glyph,--export=mono_outline \
    -o "$build/java2d-ft.wasm"
install -m 644 "$build/java2d-ft.wasm" "$out/java2d-ft.wasm"
