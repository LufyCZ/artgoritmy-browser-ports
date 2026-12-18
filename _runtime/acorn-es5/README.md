# Acorn script grammar for Heart Generator

This directory contains the unmodified `dist/acorn.mjs` and MIT license
from the `acorn@8.18.0` package. Heart Generator uses the parser in ES5
script mode before evaluating an equation so Chromium does not silently
accept newer syntax that the archived Java 8 Nashorn engine rejects.
The parser does not execute scripts or provide a sandbox.

The module SHA-256 is
`953573b8fdab71599749ea5f2b33d3e760c2116178f9423ee7458dbe39d59453`.
[Upstream source and license](https://github.com/acornjs/acorn/tree/8.18.0/acorn).
