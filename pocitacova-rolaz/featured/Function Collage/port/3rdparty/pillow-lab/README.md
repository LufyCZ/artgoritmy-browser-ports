# Pillow-compatible Lab conversion

The local WASM module implements the color transform used by Pillow
12.1.0 when converting an 8-bit Lab image to RGB. It uses Little CMS 2.17
with its built-in Lab v2 and sRGB profiles, perceptual rendering intent,
and Pillow's four-byte LabX and RGBX layouts. The browser only requests
the module after opening a supported CIELAB TIFF. Separately, Sinus mode
copies the stored Lab channel values without using the transform.

Build with WASI SDK 26 and `WASI_SDK_PATH=/path/to/wasi-sdk bash build.sh`.
The script pins the [Little CMS 2.17 release](https://github.com/mm2/Little-CMS/releases/tag/lcms2.17)
by SHA-256. Pass the release archive as the sole argument for an offline
build. The [license](LICENSE-LittleCMS.txt) and the WASI and compiler
runtime notices accompany the binary.

The bridge accepts only the caller's in-memory samples and uses only
built-in profiles. No file, network, or OS color-profile access is exposed.
