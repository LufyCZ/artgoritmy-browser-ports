# OpenJDK legacy text shaping

Java 8 uses the original ICU Indic layout for Bengali, Tamil, and Telugu.
Its layout factory chooses the `beng`, `taml`, and `telu` scripts and reserves
Indic v2 processing for Devanagari. Thai uses the original factory's Thai script support.
The compiled engine retains the original syllable reordering, substitutions
and positioning. [OpenJDK layout factory](https://github.com/openjdk/jdk8u/blob/059c51ca136ef88717c490f886f4f94f7ecf6a05/jdk/src/share/native/sun/font/layout/LayoutEngine.cpp)

The bridge supplies metrics and the font tables of the bundled physical
face to the layout engine. FreeType resolves character mappings and contour
anchors. The main Java2D renderer handles the output glyphs, strike sizes,
transforms and compositing. TextCollage fetches this module when Bengali,
Tamil, Telugu, or Thai needs shaping. An unavailable module uses the browser renderer.
[TextCollage Bengali comparisons](../../../../_work/test/TextCollage/native-large-outlines/README.md#bengali-layout)
[TextCollage Tamil comparisons](../../../../_work/test/TextCollage/native-large-outlines/README.md#tamil-layout)
[TextCollage Telugu comparisons](../../../../_work/test/TextCollage/native-large-outlines/README.md#telugu-layout)
[TextCollage Thai comparisons](../../../../_work/test/TextCollage/native-large-outlines/README.md#thai-layout)

The pinned archive contains the unchanged OpenJDK layout source from
revision `059c51ca136ef88717c490f886f4f94f7ecf6a05`. The custom bridge and
build script accompany the compiled module. The build excludes the Java
JNI adapter. [OpenJDK GPLv2 and Classpath exception](LICENSE-OpenJDK.txt)
[Original source tree](https://github.com/openjdk/jdk8u/tree/059c51ca136ef88717c490f886f4f94f7ecf6a05/jdk/src/share/native/sun/font/layout)
[WASI libc license](../WASI-LIBC-LICENSE.txt)
[LLVM runtime license](../wasi-libc-notices/LICENSE-APACHE-LLVM)

Rebuild with WASI SDK 26 and Bash.

```sh
WASI_SDK_PATH=/path/to/wasi-sdk bash build.sh
```
