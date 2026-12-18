#!/bin/sh
# Usage: sh build.sh /abs/path/wasi-sdk-26 /abs/path/java8-jre /abs/path/scratch-build
# Requires Java 17+, Maven and Python 3 in PATH.
set -eu
sdk=$(CDPATH= cd -- "$1" && pwd)
jre=$(CDPATH= cd -- "$2" && pwd)
mkdir -p "$3"
build=$(CDPATH= cd -- "$3" && pwd)
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cp -R "$here/native" "$build/"
mkdir -p "$build/target/classes"
cp -R "$here/java" "$build/"
cp "$here/pom.xml" "$build/"
cd "$build"
deps=org.apache.maven.plugins:maven-dependency-plugin:3.8.1:copy
mvn -B "$deps" -Dartifact=org.eclipse.jdt:ecj:3.26.0 -DoutputDirectory="$build"
mvn -B "$deps" -Dartifact=org.teavm:teavm-jso:0.12.3 -DoutputDirectory="$build"
java "$here/FloatRound.java" "$build/java/ppg/pisces" "$build/teavm-jso-0.12.3.jar"
java -jar ecj-3.26.0.jar -1.8 -proc:none -bootclasspath "$jre/lib/rt.jar" \
  -classpath teavm-jso-0.12.3.jar -d target/classes java/ppg/pisces/*.java
mvn -B org.teavm:teavm-maven-plugin:0.12.3:compile
cd "$build/native"
python3 extract-c.py
"$sdk/bin/clang" -Oz -fwrapv -ffp-contract=off -mexec-model=reactor -I. bridge.c ProcessPath.c \
  -Wl,--strip-all,--export=malloc,--export=free,--export=draw_thin,--export=paint_poly,--export=begin_wide,--export=path_cmd,--export=end_wide \
  -o "$build/raster.wasm"
chmod 644 "$build/raster.wasm"
printf "%s\n" "Built $build/out/stroker.mjs and $build/raster.wasm"
