# fdlibm rotation

The six C short files and header come from [Netlib fdlibm](https://netlib.org/fdlibm/).
Their original redistribution notices are retained in every file. Trailing whitespace and mixed
indentation were normalized. The source symbols for sine and cosine are renamed
at compile time to keep this subset separate from the WASI math library.

Rebuild the adjacent rotation module with WASI SDK 26 by running
`WASI_SDK_PATH=/path/to/wasi-sdk bash build.sh` from this directory.
