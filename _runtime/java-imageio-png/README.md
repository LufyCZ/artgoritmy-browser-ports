# Java 8 PNG input boundaries

The row inflater preserves data already returned by previous inflater
reads but discards a read that encounters an error. It models the
512-byte input reads and 8192-byte output buffering used by Java 8.
The caller chooses whether incomplete raster data is fatal.

The ImageIO chunk reader exposes consecutive IDAT payloads and skips
their CRC fields without validating them. A caller can stop once all
required rows have inflated without forcing the trailer to be read.
Rollage's AWT Toolkit path keeps its separate chunk parser, with CRC
checks before exposing a chunk, and publishes completed rows or passes.
These behaviors are paired in the [Collage PNG replay](../../../_work/test/Collage/native-png-recovery/README.md)
and [Rollage PNG replay](../../../_work/test/Rollage/native-png-recovery/README.md).
