# HarfBuzz WebAssembly

These are the unchanged runtime files from `harfbuzzjs@1.6.4`, wrapper
revision `3f162fa2c6ba68b40839fe2c11502a26632e20df`. The shipped binary
reports HarfBuzz 15.0.0 and uses source revision
`35f656a1a2bab548ea7f54a6dd3fba2b09680d14`. Heart Generator supplies
its bundled Noto Sans font to this runtime. It loads from the same
origin as the port. [harfbuzzjs package](https://www.npmjs.com/package/harfbuzzjs/v/1.6.4)

To reproduce the vendor files, unpack the pinned npm archive and copy
`dist/index.mjs`, `dist/harfbuzz.js`, and `dist/harfbuzz.wasm`.
The archive SHA-256 is
`79451cab97566a87d0d9ed21127bea01e87361f8d8dbf76256cb018b05fdcfd0`.
The WASM SHA-256 is
`6eeed8e1bc9ad7773038e48ff8f9e07e0ad228572c594b45e5357e9c2f7a0b2e`.

The [wrapper notice](LICENSE-harfbuzzjs.txt),
[HarfBuzz notice](LICENSE-HarfBuzz.txt), and
[Unicode notice](LICENSE-Unicode.txt) accompany the runtime.
