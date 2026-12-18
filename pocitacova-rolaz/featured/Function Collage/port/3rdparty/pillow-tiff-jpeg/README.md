# Pillow compressed TIFF bridge for WebAssembly

The bridge uses [libtiff 4.7.1](https://libtiff.gitlab.io/libtiff/releases/v4.7.1.html)
with libjpeg-turbo 3.1.3, the versions in the Pillow 12.1.0 reference.
Deflate support uses the same zlib-ng 2.3.2 build as the port's
[PNG encoder](../pillow-zlib/README.md). Zstandard and LZMA2 use Zstd 1.5.7
and liblzma from XZ Utils 5.8.2, matching the versions in Pillow's
Linux wheel. Their notices are included as [Zstd](ZSTD-LICENSE.txt) and
[XZ Utils](XZ-LICENSE.txt). WebP strips and tiles use the same libwebp
1.6.0 source and static build as the [standalone WebP codec](../pillow-webp/README.md).
It opens the first TIFF directory from memory. It asks libtiff for RGB
on subsampled YCbCr and reads encoded strips or tiles for other modes.
The JavaScript TIFF reader applies orientation and alpha handling after
the codec returns the samples.

Old-style JPEG, separate-plane JPEG, WebP and compressed non-JPEG YCbCr
TIFFs use the libtiff adapter. For other Zstandard and LZMA2 TIFFs,
the module decompresses strips and tiles for the JavaScript reader's
sample, predictor and orientation handling.
The codec has no host file access and uses the WebAssembly
exception-handling instructions for libjpeg's setjmp/longjmp.

Build with WASI SDK 26, CMake, Ninja, and a static WASI build of
libjpeg-turbo 3.1.3 as described in the
[shared JPEG decoder](../../../../../../_runtime/libjpeg/README.md).
Use the static, zlib-compatible WASI build directory from the PNG encoder's
build script. Its [license](../pillow-zlib/ZLIB-NG-LICENSE.md)
also applies to this module.

Build Zstd and liblzma as static single-threaded libraries with the same
WASI toolchain. Set the paths for your source and scratch directories.

```sh
toolchain="$sdk/share/cmake/wasi-sdk-p1.cmake"
cmake -G Ninja -S "$xz" -B "$xz_build" -DCMAKE_TOOLCHAIN_FILE="$toolchain" \
    -DCMAKE_BUILD_TYPE=MinSizeRel -DCMAKE_C_FLAGS=-D_WASI_EMULATED_SIGNAL \
    -DXZ_THREADS=no -DXZ_NLS=OFF -DBUILD_TESTING=OFF -DBUILD_SHARED_LIBS=OFF
cmake --build "$xz_build" --target liblzma
cmake -G Ninja -S "$zstd/build/cmake" -B "$zstd_build" -DCMAKE_TOOLCHAIN_FILE="$toolchain" \
    -DCMAKE_BUILD_TYPE=MinSizeRel -DZSTD_BUILD_STATIC=ON -DZSTD_BUILD_SHARED=OFF \
    -DZSTD_BUILD_PROGRAMS=OFF -DZSTD_MULTITHREAD_SUPPORT=OFF -DZSTD_BUILD_TESTS=OFF \
    -DZSTD_LEGACY_SUPPORT=OFF
cmake --build "$zstd_build" --target libzstd_static
sh build.sh "$tiff" "$jpeg" "$jpeg_build" "$sdk" "$zlib_build" "$xz" "$xz_build" "$zstd" "$zstd_build" "$webp" "$webp_build"
```

The source and module hashes are SHA-256 values.

```sh
f698d94f3103da8ca7438d84e0344e453fe0ba3b7486e04c5bf7a9a3fabe9b69  tiff-4.7.1.tar.gz
f21fdf2c1ee004de30ca40377a273e3369186e6b7ab7b50a410eaa2e2bbefafb  xz-v5.8.2 codeload archive
37d7284556b20954e56e1ca85b80226768902e2edabd3b649e9e72c0c9012ee3  zstd-v1.5.7 codeload archive
e4ab7009bf0629fd11982d4c2aa83964cf244cffba7347ecd39019a9e38c4564  libwebp-1.6.0.tar.gz
0808b7893c497f5eb684808f9f8a6b4a68f9dab1960e223d8081e2b7a96e8345  pillow-tiff-jpeg.wasm
```
