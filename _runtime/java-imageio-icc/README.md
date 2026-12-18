# Java ImageIO embedded image color profiles

This local WebAssembly module updates decoded JPEG samples using Little CMS
2.19 and Java's built-in sRGB destination profile. The color-transform
entry point receives only in-memory profiles and decoded samples. No
filesystem, network request, or user profile is available to the module.

Little CMS uses the accompanying [MIT terms](LICENSE-LittleCMS.txt).
The stock `java-srgb.pf` file comes unchanged from
[OpenJDK 8](https://github.com/openjdk/jdk8u/blob/master/jdk/src/share/lib/cmm/lcms/sRGB.pf)
under its [OpenJDK distribution terms](LICENSE-OpenJDK.txt). It matches the
Azul Java 8.0.504 profile with SHA-256
`87e382b9336e6a0417a4d860173109ab319a029cf2972e19833a3327c65bd7e4`.

Rebuild using WASI SDK 26 with `WASI_SDK_PATH=/path/to/wasi-sdk bash build.sh`.
You can pass the previously downloaded release archive as an argument
for an offline build. The script checks the archive's exact SHA-256.

The decoder follows OpenJDK's
[JPEG APP2 reader](https://github.com/openjdk/jdk8u/blob/master/jdk/src/share/native/sun/awt/image/jpeg/imageioJPEG.c)
and [ColorConvertOp](https://github.com/openjdk/jdk8u/blob/master/jdk/src/share/classes/java/awt/image/ColorConvertOp.java)
intent selection. RandomMosaic's paired native fixtures cover two RGB
profiles and the original's treatment of grayscale JPEGs.

## BMP color-model pixel reads

The second entry point models Java 8 `ICC_ColorSpace.toRGB` for RGB
profiles and eight-bit RGB source channels. Java passes unsigned 16-bit
samples to Little CMS using a format that specifies the channel count
and sample width but leaves the colorspace field unset. The explicit
`TYPE_RGB_16` format can select a different optimizer path and produce
different pixels. The transform uses perceptual intent and returns
16-bit samples, which the caller rounds to Java's eight-bit `getRGB`
components without changing alpha. It does not replace the JPEG
reader's byte-based conversion or Java2D's raw BMP drawing path.
[OpenJDK short-array transform](https://raw.githubusercontent.com/openjdk/jdk8u/master/jdk/src/share/classes/sun/java2d/cmm/lcms/LCMSTransform.java),
[RandomMosaic paired BMP fixtures](../../../_work/test/RandomMosaic/native-bmp-profile/README.md).
