#!/bin/sh
# Usage: sh build.sh /abs/path/wxWidgets-2.8.10 /abs/path/wasi-sdk-26
set -eu
wx_tiff=$1/src/tiff
sdk=$2
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT HUP INT TERM
mkdir "$scratch/wx"
: >"$scratch/wx/setup.h"
cd "$wx_tiff"
"$sdk/bin/clang" -D__unix -std=gnu99 -Wno-incompatible-function-pointer-types -Oz -mexec-model=reactor \
  -I"$scratch" -I"$wx_tiff" "$here/bridge.c" \
  tif_aux.c tif_close.c tif_codec.c tif_color.c tif_compress.c tif_dir.c tif_dirinfo.c \
  tif_dirread.c tif_dirwrite.c tif_dumpmode.c tif_error.c tif_extension.c tif_fax3.c \
  tif_fax3sm.c tif_flush.c tif_getimage.c tif_luv.c tif_lzw.c tif_next.c tif_open.c \
  tif_packbits.c tif_predict.c tif_print.c tif_read.c tif_strip.c tif_swab.c tif_thunder.c \
  tif_tile.c tif_warning.c tif_write.c \
  -Wl,--strip-all,--max-memory=268435456,--export=malloc,--export=decode_tiff \
  -Wl,--export=tiff_width,--export=tiff_height,--export=tiff_has_alpha,--export=tiff_diagnostic \
  -Wl,--export=tiff_failure_kind \
  -o "$here/wx-libtiff.wasm"
chmod 644 "$here/wx-libtiff.wasm"
