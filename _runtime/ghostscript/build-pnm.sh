#!/usr/bin/env bash
# Based on the pinned WASM Zoo browser-full build (LICENSE.wasm-zoo.txt).
# Add the PBM driver group for Pillow's pnmraw output device.
set -euo pipefail

source_dir=$(realpath "${1:?Pass the extracted Ghostscript 10.08.0 source directory}")
output_dir=$(realpath -m "${2:?Pass an output directory}")
jobs=${GHOSTSCRIPT_BUILD_JOBS:-$(nproc)}
test "$(emcc -dumpversion)" = 6.0.7
emcc --version | grep -q '4483d70a78098ed5d860dff2dc21f3025b2da2ee'
mkdir -p "$output_dir"
cd "$source_dir"

optimization='-Os -g0 -flto -ffunction-sections -fdata-sections'
drivers='BMP,JPEG,PNG,PS,TIFF,PBM'
emconfigure ./configure \
    --host="$(emcc -dumpmachine)" --build="$(./config.guess)" \
    --disable-contrib --disable-cups --disable-dbus --disable-fontconfig \
    --disable-gtk --without-libpaper --without-libidn --without-pdftoraster \
    --without-ijs --without-x --with-drivers="$drivers" \
    CFLAGS="$optimization" CXXFLAGS="$optimization" LDFLAGS="$optimization"

# Apply browser-specific flags after the compiler probes, which use native
# auxiliary executables separately from the WebAssembly target.
final_link="$optimization -sDEFAULT_TO_CXX=1 -sFILESYSTEM=1 -sFORCE_FILESYSTEM=1 -sEXPORTED_RUNTIME_METHODS=FS,callMain -sMODULARIZE=1 -sEXPORT_NAME=createGhostscriptCore -sINVOKE_RUN=0 -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=134217728 -sMAXIMUM_MEMORY=2147483648 -sENVIRONMENT=web,worker -sINCOMING_MODULE_JS_API=wasmBinary,print,printErr"
python3 - "$final_link" <<'PY'
from pathlib import Path
import re
import sys

makefile = Path("Makefile")
text, count = re.subn(r"^LDFLAGS\s*=.*$", f"LDFLAGS={sys.argv[1]}", makefile.read_text(),
                      count=1, flags=re.MULTILINE)
if count != 1:
    raise SystemExit("Generated Ghostscript Makefile has no LDFLAGS assignment")
makefile.write_text(text)
PY
emmake make -j"$jobs"

launcher=bin/gs
if [[ ! -s "$launcher" ]]; then launcher=bin/gs.js; fi
wasm=${launcher%.js}.wasm
test -s "$launcher" && test -s "$wasm"
install -m 644 "$launcher" "$output_dir/gs-core.js"
install -m 644 "$wasm" "$output_dir/gs-core.wasm"
{
    printf '# Ghostscript 10.08.0 WebAssembly build\n# Driver groups: %s\n' "$drivers"
    grep -E '^(CC|CFLAGS|LDFLAGS|DEVICE_DEVS[0-9]*|FEATURE_DEVS|GS_LIB_DEFAULT)[[:space:]]*=' Makefile
} > "$output_dir/ghostscript-config.txt"
cd "$output_dir"
sha256sum gs-core.js gs-core.wasm
