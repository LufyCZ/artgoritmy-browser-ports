# TexGen TIFF raster reader

The module builds the libtiff 3.6.1 sources shipped in the
[wxWidgets 2.8.10 source tag](https://github.com/wxWidgets/wxWidgets/tree/v2.8.10/src/tiff).
Use the matching source archive, SHA-256
`4c25e70beaf2980110a3b0eb887ca74e0bd060b4d9c2e7e5a3acb4f2225bcf95`,
and WASI SDK 26.0.

```sh
sh build.sh /path/to/wxWidgets-2.8.10 /path/to/wasi-sdk-26.0
```

The output WASM SHA-256 is
`65f4ab02ab4bb8901ce1111404f38284d1f801ebd655caf1d780636972522e0f`.
This build leaves the optional JPEG and ZIP compression codecs out,
matching the archived TexGen executable's codec table and paired
rejection behavior. The bridge uses a bounded in-memory source and
the original wx first-directory `TIFFReadRGBAImage` call. The browser
creates a fresh WASM instance for each file and provides no
filesystem imports. Linear memory is capped at 256 MiB.

See [libtiff notices](LIBTIFF-LICENSE.txt) and the shared
[WASI libc notices](../../../../../../_runtime/libjpeg/WASI-LIBC-LICENSE.txt).
