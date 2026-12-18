# Java2D FreeType glyph compatibility

This runtime reproduces the simple glyph pipeline of the tested
Linux Java 8 desktop with FreeType 2.14.3. It uses interpreter version 35,
26.6 font sizes, 16.16 strike transforms, premultiplied glyph coverage,
and clipped integer-mask drawing. Above 100 pixels, rotated text uses
TextLayout's flattened unhinted outline and DMarlin's 256×8 software
coverage for saves. The fast preview uses OpenJDK FillPath. The latter
compiles the same retained [OpenJDK source and Classpath license](../../digitalni-improvizace/other/PseudoPollock/port/3rdparty/java2d/LICENSE)
as the PseudoPollock runtime.

Upright large outlines keep their original curve commands. FillPath
consumes those commands for the fast preview. The Save path uses
DMarlin's subpixel forward differences for quadratics and cubics.
The clipped paths support the original finite artwork sizes up to
the pointer-derived limit. [TextCollage outline replay](../../../_work/test/TextCollage/native-large-outlines/README.md)

The simple path accepts Greek, Cyrillic and supported symbols as well as
Latin. TextCollage also shapes supported single-script combining marks
using HarfBuzz for glyph substitutions and positioned glyphs. It
resolves matching OpenType contour anchors through FreeType and
positions the resulting glyphs with Java2D's hinted advances and
single-precision anchor arithmetic.
For supported Hebrew and Arabic text, TextCollage resolves visual
run order before rasterization and maps large contours along the
rotated baseline using the run boundaries. Direction controls use
the Java 8 bidi rules and Arabic spans retain their surrounding text
for HarfBuzz joining. For logical faces with
synthetic italic glyphs, the FreeType strike applies the original shear
to the glyph outline before rotating it.
[Directional text replay](../../../_work/test/TextCollage/BIDI-PARITY.md)

TextCollage also shapes supported Devanagari text using the measured
Noto Sans, Noto Serif and FreeMono fallback slots. The FreeType module
loads FreeMono's OpenType CFF glyphs and reproduces the tested Azul Java 8
horizontal synthetic bold bitmap strike and the two-axis emboldening in
the large outline path. The original applies the design positions of the
marks before rounding the completed advance.
[Devanagari replay](../../../_work/test/TextCollage/DEVANAGARI-PARITY.md)

For Bengali, TextCollage uses the measured Noto Sans and Noto Serif Bengali
faces from Ubuntu `fonts-noto-core` version `20201225-2`, along with FreeSerif
Regular and Italic for the remaining Monospaced and DialogInput styles. A
separate OpenJDK module positions the glyphs using Java 8's original
conjunct handling.
[Noto license](fonts/LICENSE-Noto.txt) [Layout module](legacy-indic/README.md)

Tamil uses the same OpenJDK module with Noto Tamil, Noto Grantha, and GNU
FreeSerif fallback faces. The rasterizer carries fractional spacing from
advancing vowel signs through subsequent glyph positions.
[Tamil comparisons](../../../_work/test/TextCollage/native-large-outlines/README.md#tamil-layout)

Telugu uses the same OpenJDK module with Noto Sans Telugu and Noto Serif
Telugu from Ubuntu `fonts-noto-core` version `20201225-2`.
[Telugu comparisons](../../../_work/test/TextCollage/native-large-outlines/README.md#telugu-layout)

Thai uses the OpenJDK module with Noto Thai and GNU FreeSerif fallback
faces, including the measured placement of stacked vowels and tone marks.
[Thai comparisons](../../../_work/test/TextCollage/native-large-outlines/README.md#thai-layout)

`fonts/` contains unmodified DejaVu 2.37 Sans, Sans Mono and Serif in
four styles under [the DejaVu license](fonts/LICENSE), and Noto Serif
2.004 in four styles under the [SIL Open Font License](fonts/LICENSE-Noto.txt).
TextCollage also uses the 12 unmodified Liberation Sans, Serif and Mono
styles from Ubuntu `fonts-liberation` version `1:2.1.5-3`.
[Liberation license](fonts/LICENSE-Liberation.txt)
The unmodified FreeMono and FreeSerif OpenType faces come from Ubuntu
`fonts-freefont-otf` version `20211204+svn4273-2`.
[FreeFont license and corresponding source](fonts/LICENSE-FreeFont.txt)
FreeType is redistributed under `LICENSE-FreeType.txt`. A separate
[fdlibm module](fdlibm/README.md) provides rotation components independent
of a browser's Math implementation.
Compiler and libc notices are included alongside it.

Rebuild using WASI SDK 26 and CMake/Ninja with
`WASI_SDK_PATH=/path/to/wasi-sdk bash build.sh`. Pass the release archive
as an argument to build without fetching it. The script checks the exact
archive bytes before building only the required modules. The browser
provides the bytes of its selected font and gives the module no host
filesystem or environment. An unavailable WASM runtime falls back to the
browser glyph renderer.

The source pipeline references are OpenJDK's
[FreeType scaler](https://github.com/openjdk/jdk8u/blob/master/jdk/src/share/native/sun/font/freetypeScaler.c)
[GlyphList](https://github.com/openjdk/jdk8u/blob/master/jdk/src/share/classes/sun/font/GlyphList.java),
and [DMarlin scanner](https://github.com/openjdk/jdk11u/blob/master/src/java.desktop/share/classes/sun/java2d/marlin/DRenderer.java).
The [combining-mark replay](../../../_work/test/TextCollage/COMBINING-MARKS-PARITY.md)
documents the tested TextLayout behavior and the remaining differences.

Heart Generator also uses the same WASM build for the separate unhinted
JavaFX software glyph path. Its Noto Sans Regular asset is the reference
Linux System font for the verified 24-pixel text snapshots. It uses the
same OFL license notice as Noto Serif in `fonts/LICENSE-Noto.txt`.
For the paired Hebrew and Arabic runs, it adds Noto Sans Hebrew Regular
3.000 and Noto Sans Arabic Regular 2.005 from the same Noto font
distribution under that notice. The font SHA-256 values are
`436900d5ad77d33e4234247f3076eaecd25b92b9bea0519514f684140e3566a7`
for Hebrew and
`504d7407d86875acf7d04dfaa0fd7524d0b8797723bc4aa18022f29db25b0b6e`
for Arabic.
TextCollage also uses the other three Noto Sans styles from that package
as the Linux Java 8 Dialog/SansSerif primary faces. Its measured logical
fallback slots can mix several bundled faces inside one glyph run. For
directional text, SansSerif uses Noto Sans Hebrew and Noto Sans Arabic,
while Serif uses Noto Serif Hebrew and Noto Naskh Arabic. The regular and
bold faces are unmodified from `fonts-noto-core` version `20201225-2`
and use the same OFL notice.

| Additional physical face | SHA-256 |
| --- | --- |
| Noto Sans Arabic Bold | `ded6fc7359ca36d15d7aab9ef0c066e21ce48b26a069994d6602fa2cb9a1b952` |
| Noto Sans Hebrew Bold | `d3b01343f71e8a93fffb84c345a1aecbaf4694b98d0eaace916cb9eac9e6dcd3` |
| Noto Naskh Arabic Regular | `8c67eaa2f0086872628fc3f7f760386f83c8be5c5e9a1ba3a38891237b2ac7cb` |
| Noto Naskh Arabic Bold | `b5cbcb561b4b540ff11d7b6934577dbbbbb9e1d152d47f6f31f19176d58ff39c` |
| Noto Serif Hebrew Regular | `789b7e7e3ff4d95a5e105872a385db12c50c08b60ad5b773d25a3bec86621abf` |
| Noto Serif Hebrew Bold | `95150a28d438cba6c79393ef18ad06f39a8b53a7d457e61d8c9d585176ef36da` |
