# EMF+ raster playback

This is a browser bundle of the raw raster renderer in
[ChristopherVR/emf-converter](https://github.com/ChristopherVR/emf-converter)
5.0.14 at commit 383eb499733215b26348298b64071328b4e5f588. The author
distributes it under Apache-2.0. See LICENSE and THIRD_PARTY_NOTICES for
the licenses of the upstream renderer and the bundled codecs.

The entry point exposes only conversion to RGBA and software canvas
selection. Ascii Art and Wordizer call it through the GDI+ Bitmap adapter, which
supplies the physical recording frame and converts the resulting
transparent pixels to its Windows BGRA layout. The shared metafile
dispatcher loads the bundle only when the file contains EMF+ records.
Plain EMF and WMF use the GDI playback path.

Genforms passes an explicit tile size and a transform computed from the
physical EMF+ frame. The build forwards that transform to the existing
EMF+ replay state and allocates the requested raster surface. Embedded
bitmap draws preserve Half pixel offsets in the recording's coordinate
space when replay scales the image. The resized x86 HighQualityBicubic
path uses the far edges of the unsnapped parallelogram on a 1/512-pixel
coverage grid for axis-aligned draws with Half offsets and truncates
vertical enlargement weights to 14 fractional bits. For draws
specified by destination points with positive horizontal and vertical
scales, the x86 bilinear span rounds the inverse sampling transform
to 16.16 before selecting the eight-bit source fractions. The native
captures cover None and Half offsets and include shear. The Genforms size sweep and
the Wordizer Bitmap capture both verify this path. Native exports for
normal and split grids are under
`_work/test/Genforms/native-reference/alphabet-emf-plus/`.

The build applies `ascii-art-playback.mjs` to the upstream renderer.
It adapts half-pixel source sampling without changing destination
coverage. It also reproduces the premultiplied brush blend and
straight-color intermediate storage of the Windows GDI+ Bitmap target
used by Ascii Art. The Windows GUI sampling and compositing replays
document the verified cases under `_work/test/Ascii-Art/`.
Wordizer selects the 32-bit row phase for unit-scale nearest-neighbor
draws with Half offsets and the eight-bit fractions and intermediate
rounding for its bilinear draws. The x86 bitmap import takes differences
between successive cumulative horizontal bicubic weights after rounding
them down to 14 fractional bits for Half enlargement. It also rounds
down the individual vertical enlargement weights.
The paired x86 and x64 Bitmap captures
are under `_work/test/Wordizer/native-emf-architecture/` and
`_work/test/Wordizer/native-emf-bilinear/`.

To rebuild from a clean checkout of the pinned upstream commit, install
the build dependencies into a temporary directory, then run build.mjs.

    npm install --ignore-scripts --prefix /tmp/emf-deps esbuild@0.24.0 jpeg-js@0.4.4 gifuct-js@2.1.2 utif@3.1.0 js-binary-schema-parser@2.0.3 pako@1.0.11
    node ported/_runtime/emf-plus/build.mjs /path/to/emf-converter /tmp/emf-deps /tmp/emf-plus-output

Replace render.js and chunks/ with the resulting files. The locally
bundled runtime does not contact external services. The split chunks load
from relative URLs as needed.
