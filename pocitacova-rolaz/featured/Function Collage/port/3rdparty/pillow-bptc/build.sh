#!/bin/sh
# Usage: sh build.sh /abs/path/Pillow-12.1.0 /abs/path/wasi-sdk-26
set -eu
src=$1/src/libImaging/BcnDecode.c
sdk=$2
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT HUP INT TERM
python3 - "$src" "$scratch/bptc.inc" <<'PY'
from hashlib import sha256
from pathlib import Path
import sys
source, dest = map(Path, sys.argv[1:])
raw = source.read_bytes()
expected = "cbdf2bae1d8022a75545591d099e367e92e21c253646014920fb5e68d898aa73"
if sha256(raw).hexdigest() != expected:
    raise SystemExit("Expected the pinned Pillow 12.1.0 BcnDecode.c")
text = raw.decode("utf-8")
start = text.index("/* BC6 and BC7 are described here:")
stop = text.index("static void\nput_block(", start)
dest.write_text(text[start:stop], encoding="utf-8")
PY
"$sdk/bin/clang" -Oz -mexec-model=reactor -I"$scratch" \
  "$here/bridge.c" -Wl,--strip-all,--export=malloc,--export=free,--export=pillow_decode_bptc_row \
  -o "$here/pillow-bptc.wasm"
chmod 644 "$here/pillow-bptc.wasm"
