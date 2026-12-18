#!/bin/sh
# Usage: sh build-ijg6a.sh /path/to/jpeg-6a /path/to/wasi-sdk-26 /path/to/output.wasm
# Run ./configure in the pristine IJG source directory first.
set -eu
src=$1
sdk=$2
output=$3
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

units='jcomapi jutils jmemmgr jmemnobs jdapimin jdapistd jdmaster jdinput
    jdmarker jdhuff jdphuff jdmainct jdcoefct jdpostct jddctmgr jidctfst
    jidctint jidctred jdsample jdcolor jquant1 jquant2 jdmerge'
set --
for unit in $units; do
    set -- "$@" "$src/$unit.c"
done
"$sdk/bin/clang" -Oz -mexec-model=reactor -mllvm -wasm-enable-sjlj \
    -ffp-contract=off -DNO_GETENV -I"$src" "$here/ijg6a-bridge.c" \
    "$here/../libjpeg/borland-idct.c" "$@" -lsetjmp \
    -Wl,--strip-all,--export=malloc,--export=free,--export=read_ijg6a -o "$output"
