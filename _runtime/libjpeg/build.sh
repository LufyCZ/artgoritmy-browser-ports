#!/bin/sh
# Usage: sh build.sh /abs/path/libjpeg-turbo-3.1.3 /abs/path/wasi-sdk-26 /abs/path/scratch-build
set -eu
src=$1
sdk=$2
build=$3
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
# Pillow's 64-bit desktop decoder prefetches entropy bytes into a 64-bit
# Huffman buffer. Use the same width so suspension leaves the same bytes
# unread on wasm32, as well as decoding complete scans identically.
mkdir -p "$build/source"
cp -R "$src/." "$build/source"
src="$build/source"
old_huffman='#elif defined(__x86_64__) && defined(__ILP32__)'
grep -Fxq "$old_huffman" "$src/src/jdhuff.h"
cp "$src/src/jdhuff.h" "$build/jdhuff-original.h"
sed 's/^#elif defined(__x86_64__) \&\& defined(__ILP32__)$/#elif defined(__wasm32__) || (defined(__x86_64__) \&\& defined(__ILP32__))/' \
  "$src/src/jdhuff.h" > "$src/src/jdhuff.h.patched"
mv "$src/src/jdhuff.h.patched" "$src/src/jdhuff.h"
cmake -S "$src" -B "$build" -DCMAKE_TOOLCHAIN_FILE="$sdk/share/cmake/wasi-sdk.cmake" \
  -DCMAKE_BUILD_TYPE=MinSizeRel -DCMAKE_C_FLAGS=-DNO_GETENV \
  -DENABLE_SHARED=OFF -DWITH_SIMD=OFF -DWITH_TURBOJPEG=OFF -DWITH_TOOLS=OFF -DWITH_TESTS=OFF
cmake --build "$build" --target jpeg-static
"$sdk/bin/clang" -Oz -mexec-model=reactor -mllvm -wasm-enable-sjlj -I"$build" -I"$src/src" \
  -ffp-contract=off "$here/bridge.c" "$here/borland-idct.c" "$build/libjpeg.a" -lsetjmp \
  -Wl,--strip-all,--export=malloc,--export=free,--export=pillow_read_jpeg \
  -o "$here/pillow-libjpeg-turbo.wasm"
chmod 644 "$here/pillow-libjpeg-turbo.wasm"

# Build the independent encoder with the original library configuration.
cp "$build/jdhuff-original.h" "$src/src/jdhuff.h"
cmake --build "$build" --target jpeg-static

# Use the same scalar floating DCT, but round the quantized coefficient
# exactly like CVTPS2DQ in turbo's Windows SIMD path (nearest, ties to even).
# Link our patched DCT manager before the unchanged static archive. The
# encoder remains a separate reactor so decoder downloads do not grow.
old='output_ptr[i] = (JCOEF)((int)(temp + (FAST_FLOAT)16384.5) - 16384);'
grep -Fq "$old" "$src/src/jcdctmgr.c"
sed 's/output_ptr\[i\] = (JCOEF)((int)(temp + (FAST_FLOAT)16384\.5) - 16384);/output_ptr[i] = (JCOEF)__builtin_nearbyintf(temp);/' \
  "$src/src/jcdctmgr.c" > "$build/float444-dctmgr.c"
"$sdk/bin/clang" -Oz -mllvm -wasm-enable-sjlj -I"$build" -I"$src/src" \
  -c "$build/float444-dctmgr.c" -o "$build/float444-dctmgr.o"
"$sdk/bin/clang" -Oz -mexec-model=reactor -mllvm -wasm-enable-sjlj -I"$build" -I"$src/src" \
  "$here/float444-bridge.c" "$build/float444-dctmgr.o" "$build/libjpeg.a" -lsetjmp \
  -Wl,--strip-all,--export=malloc,--export=free,--export=write_optimized_jpeg \
  -o "$here/float444-libjpeg-turbo.wasm"
chmod 644 "$here/float444-libjpeg-turbo.wasm"
