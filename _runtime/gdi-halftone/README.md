# GDI halftone bitmap scaling

stretch.mjs bundles the stretchHalftone function from ChristopherVR's
[emf-converter](https://github.com/ChristopherVR/emf-converter) 5.0.14,
commit 383eb499733215b26348298b64071328b4e5f588, under Apache-2.0. See
LICENSE. The bundle contains the halftone scaler and its local helpers.
It does not include that project's image decoders, metafile player or
canvas adapter.

From a checkout at that commit, build with esbuild 0.24.0.

    printf '%s\n' "export { stretchHalftone } from './src/emf-gdi-stretch';" > halftone-entry.ts
    esbuild halftone-entry.ts --bundle --platform=browser --target=es2022 --format=esm --outfile=stretch.mjs --legal-comments=inline
    sed -i "1i// emf-converter 5.0.14 (Apache-2.0). See README.md and LICENSE." stretch.mjs

Ascii Art uses it to reproduce the Windows GDI+ downsampling path when
rasterizing an embedded bitmap in a metafile. ComputatorVision's VCL
target also uses it for the explicit HALFTONE display mode, with native
reference fixtures for EMF and placeable WMF.
