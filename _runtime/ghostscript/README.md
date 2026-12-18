# Ghostscript browser runtime

This directory contains a build of Ghostscript 10.08.0 with the
`pnmraw` output device. It uses the unmodified JavaScript wrapper
from `@wasm-zoo/ghostscript@0.7.2`.
Function Collage loads the runtime on its first EPS import and passes
the file and command-line arguments to a per-invocation Web Worker.
The worker uses a temporary virtual filesystem.

The Ghostscript binary is covered by the [GNU Affero General Public
License v3](COPYING-AGPL-3.0.txt) or later. The [Ghostscript notice](LICENSE-Ghostscript.txt),
[MIT wrapper license](LICENSE.wasm-zoo.txt), and
[third-party notices](THIRD-PARTY-LICENSES/INDEX.txt) accompany the
distribution.

The exact corresponding Ghostscript source and browser build scripts
are available with the following pinned versions:

- [Ghostscript 10.08.0 source archive](https://github.com/ArtifexSoftware/ghostpdl-downloads/releases/download/gs10080/ghostscript-10.08.0.tar.xz)
- [WASM Zoo source and build scripts at the published build commit](https://github.com/ttomohisa/wasm-zoo/tree/b557dd168027b795bee72648c5596a751e059448/builders/ghostscript)
- [Published npm distribution](https://www.npmjs.com/package/@wasm-zoo/ghostscript/v/0.7.2)

To rebuild the binary, activate Emscripten 6.0.7, verify the Ghostscript
source archive against the hash in [build metadata](BUILDINFO.txt), and
extract it into a fresh directory. From that directory's parent, run
the build script with paths to the extracted source and an output
directory.

```sh
bash /path/to/ported/_runtime/ghostscript/build-pnm.sh ./ghostscript-10.08.0 ./output
```

The script writes `gs-core.js`, `gs-core.wasm`, and the corresponding
[configuration](ghostscript-config.txt). The [local binary checksums](manifest.json)
cover the build used by Function Collage. The [upstream provenance](upstream-provenance.json)
and [upstream SBOM](upstream-sbom.cdx.json) describe the original WASM Zoo
distribution.
