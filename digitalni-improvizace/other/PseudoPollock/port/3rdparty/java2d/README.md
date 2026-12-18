# OpenJDK 8 software rasterizer
Two local runtime modules reproduce the application's aliased Java2D stroke pipeline.
Opaque widths through 1 use the Java 8 fixed-point cubic DrawPath and Bresenham
line clipper. Wider and translucent BasicStrokes use Pisces' normalized square-cap
miter stroker and OpenJDK's software span iterator. Translucent pixels composite
with Java2D's two separately rounded 8-bit source-over terms.
The span bridge intersects the path bounds with the destination like the
desktop software FillSpans loop. Coordinate conversions in the span iterator
use the desktop x86 overflow result for nonfinite or out-of-range values.
No Java VM, network service or browser-native path drawing is used.

The Java2D code is from [OpenJDK 8u202 build 08](https://github.com/openjdk/jdk8u/tree/jdk8u202-b08/jdk/src/share).
The C source is retained under `source/native`. The build removes JNI entry
points from DrawLine and ShapeSpanIterator, then uses ordinary function calls.
The Java files retain their original source notices. The package and path
consumer interface were adapted to run the stroker independently of AWT.
The build instruments only the scratch Java sources using `source/FloatRound.java`.
It uses the Java compiler's expression types to round float operations and
float casts with `Math.fround`, while keeping Java doubles and integers untouched.
TeaVM otherwise performs both kinds of floating-point arithmetic as JS Number.

The original OpenJDK files are under GPL v2 with the Classpath exception as
specified by their headers. See [LICENSE](LICENSE) and
[ASSEMBLY_EXCEPTION](ASSEMBLY_EXCEPTION). The JavaScript build also includes
TeaVM runtime code under the [Apache license](TEAVM-LICENSE.txt) with its
[notice](TEAVM-NOTICE.txt). WASI and LLVM runtime notices are included alongside.

From a shell with Maven, a JDK 17+ and Python 3, rebuild with the WASI SDK 26 and
a Java 8 JRE:

```sh
sh source/build.sh /abs/path/wasi-sdk-26 /abs/path/java8-jre /abs/path/scratch-build
```

The build produces matching files in scratch and does not overwrite the shipped
artifacts. Verified with Maven 3.9.9, Temurin 8u514, and Java 21.
The version pins for Eclipse JDT (3.26.0) and TeaVM (0.12.3) are in the build
script and Maven project.

| Artifact | SHA-256 |
| --- | --- |
| `raster.wasm` | `cc5d97e97efe683f8e09953683b73c0f0b7fe05cbf3815b5a5e89ddc6e27ec1d` |
| `stroker.mjs` | `47504f0fd201b30d7da621bb79a908bd5e1ff82e1301e77c5512f352b84af533` |
