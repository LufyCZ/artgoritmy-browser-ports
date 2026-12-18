#!/bin/sh
# Usage: sh build.sh TIFF JPEG JPEG_BUILD SDK ZLIB_NG_BUILD XZ XZ_BUILD ZSTD ZSTD_BUILD WEBP WEBP_BUILD
set -eu
tiff=$1
jpeg=$2
jpeg_build=$3
sdk=$4
zlib_build=$5
xz=$6
xz_build=$7
zstd=$8
zstd_build=$9
shift 9
webp=$1
webp_build=$2
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT HUP INT TERM
mkdir "$scratch/jpeg-include" "$scratch/zlib-include"
cp "$jpeg/src/jpeglib.h" "$jpeg/src/jmorecfg.h" "$jpeg/src/jerror.h" "$jpeg_build/jconfig.h" "$scratch/jpeg-include/"
cp "$zlib_build/zlib.h" "$zlib_build/zconf.h" "$zlib_build/zlib_name_mangling.h" "$scratch/zlib-include/"
cmake -G Ninja -S "$tiff" -B "$scratch/tiff" -DCMAKE_TOOLCHAIN_FILE="$sdk/share/cmake/wasi-sdk-p1.cmake" \
  -DCMAKE_BUILD_TYPE=MinSizeRel -DBUILD_SHARED_LIBS=OFF -Dtiff-tools=OFF -Dtiff-tests=OFF -Dtiff-contrib=OFF \
  -Dtiff-docs=OFF -Dtiff-cxx=OFF -Dtiff-opengl=OFF -Dzlib=ON -Dlibdeflate=OFF \
  -Dwebp=ON -DWebP_INCLUDE_DIR="$webp/src" -DWebP_LIBRARY="$webp_build/libwebp.a" \
  -Dzstd=ON -DZSTD_INCLUDE_DIR="$zstd/lib" -DZSTD_LIBRARY_RELEASE="$zstd_build/lib/libzstd.a" \
  -Dlzma=ON -DLIBLZMA_INCLUDE_DIR="$xz/src/liblzma/api" -DLIBLZMA_LIBRARY_RELEASE="$xz_build/liblzma.a" \
  -DZLIB_INCLUDE_DIR="$scratch/zlib-include" -DZLIB_LIBRARY="$zlib_build/libz.a" \
  -Dlerc=OFF -Djbig=OFF -Djpeg=ON -Dold-jpeg=ON -DJPEG_INCLUDE_DIR="$scratch/jpeg-include" \
  -DJPEG_LIBRARY="$jpeg_build/libjpeg.a" -Dld-version-script=OFF \
  -DCMAKE_C_FLAGS='-fwasm-exceptions -mllvm -wasm-enable-sjlj'
cmake --build "$scratch/tiff" --target tiff --parallel "${TIFF_BUILD_JOBS:-6}"
"$sdk/bin/clang" -Os -fwasm-exceptions -mexec-model=reactor -I"$tiff/libtiff" -I"$scratch/tiff/libtiff" \
  -I"$xz/src/liblzma/api" -I"$zstd/lib" \
  "$here/bridge.c" "$scratch/tiff/libtiff/libtiff.a" "$jpeg_build/libjpeg.a" "$zlib_build/libz.a" \
  "$xz_build/liblzma.a" "$zstd_build/lib/libzstd.a" "$webp_build/libwebp.a" "$webp_build/libsharpyuv.a" -lsetjmp \
  -Wl,--strip-all,--export=malloc,--export=free,--export=pillow_tiff_jpeg_decode,--export=pillow_tiff_unpack \
  -o "$here/pillow-tiff-jpeg.wasm"
chmod 644 "$here/pillow-tiff-jpeg.wasm"
