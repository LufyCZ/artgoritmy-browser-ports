# Porting guide: desktop art tools → browser (shared by all port agents)

Goal: a **faithful, line-by-line translation** of one desktop tool into a static web page.
**No behavior modification**: same features, same defaults, same ranges, same UI text (keep the original
language: Czech/Slovak/English verbatim), same file formats, same output for the same input,
including bugs and quirks. Don't fix, simplify, "modernize" or add features. If something truly cannot
be reproduced in a browser, reproduce it as closely as possible and document it.

## Layout (per tool)
- Source and original files (read-only, never modify): `_work/extracted/<section>/<featured|other>/<tool>/`
  (this is the same content as `ported/<...>/<tool>/app/`, the copy the web server serves).
- Your output: `ported/<section>/<featured|other>/<tool>/`
  - `index.html`: entry point (replace whatever placeholder is there).
  - `port/`: your JS/CSS modules. Mirror the original source structure: one JS module per original source
    file/class where practical, same function/method/variable names, same order.
  - `PORTING.md`: see "Report" below.
  - Leave `app/`, `launch.json`, `cheerpj.html`, `_cp/` alone.
- Bundled data the program reads at runtime (presets, templates, example files, images): load it with
  `fetch('app/<original relative path>')`. Where the original *lists* a directory, generate a static
  `port/manifest.json` from the files that exist (directory listing isn't available over HTTP).
- Files the original *writes* next to itself (presets, config.ini, saved projects): persist them in
  IndexedDB/localStorage and merge them with the bundled ones, so they behave like the original.
- Opening user files → `<input type=file>` / drag & drop. Saving → download with the same default
  filename, extension and format as the original. Keep every format the original offers.

## Technical constraints
- Plain static HTML + vanilla JS (ES modules OK) + CSS. No build step, no npm, no CDN, no frameworks,
  no external downloads. If you need a library the original used (OpenCV, libnoise, numpy, Qt
  widgets, …), reimplement *exactly the functions that are used*, matching that library's semantics.
- Must work when served by `ported/serve.mjs` (static server). A server is usually running at
  http://localhost:8765/; if not, start your own: `node ported/serve.mjs <random port 20000-60000>`.
- Must not depend on the tool's URL depth: use relative URLs only.

## UI fidelity
- Reproduce the original window layout: same controls, in the same arrangement and grouping, same
  labels, tooltips, menus and menu items, dialogs, shortcuts, enabled/disabled states, default values,
  slider/spinner min/max/step, combobox items and order. Use `.ui`, `.dfm`, `.form`, `.fxml`,
  `.Designer.cs`, `.resx`, `.glade`, `.wxform` files when present: they hold the exact geometry and properties.
- A visual imitation of the native toolkit is fine (you don't need pixel-identical Win32 chrome), but
  sizes and positions should follow the original geometry.
- Modal dialogs → in-page modal dialogs with the same fields. Message boxes → same text.
- Help/About content: same text.

## Primitive-level differences (read carefully; this is where "same behavior" usually breaks)
Every library or language call that does "roughly the same thing" in JS must be checked for edge cases.
Look for and handle at least:
- **Integer arithmetic**: 32-bit wraparound (`|0`, `Math.imul`, `>>>0`), integer division truncation
  (`Math.trunc(a/b)` for Java/C/C#/Delphi `div`; but **Python `//` floors**), modulo sign (**Python `%`
  floors**, Java/C/C#/JS truncate), int64/long (use BigInt where values can exceed 2^53), unsigned types,
  shifts on negative numbers, byte/char signedness (`(byte)` in Java is signed; C `char` usually signed
  on MSVC), overflow in `short`/`byte` casts (wrap, don't clamp).
- **Float vs double**: C# `float`, Java `float`, C++ `float`, GLSL → `Math.fround` after each operation
  where precision affects output. Delphi `Real`/`Extended` precision. Float→int casts truncate toward
  zero (and Java saturates NaN→0 and ±inf→MIN/MAX; C is undefined, MSVC gives 0x80000000).
- **Rounding**: C# `Math.Round`, Delphi `Round`, Python 3 `round`, numpy `round` use **banker's rounding**
  (half to even). Java `Math.round` = floor(x+0.5). JS `Math.round` = floor(x+0.5) too, but check negatives.
  C `round()` rounds half away from zero. Qt `qRound` rounds half away from zero. `Uint8ClampedArray`
  **rounds half to even and clamps**, which is often wrong: write `& 0xFF` / explicit clamping as the original does.
- **Random numbers**: implement the original RNG exactly when it's seedable or seeded (java.util.Random
  48-bit LCG incl. `nextInt(bound)`/`nextDouble`/`nextGaussian`/`nextFloat` algorithms; .NET
  `System.Random` (Knuth subtractive; .NET Framework version) incl. `Next(min,max)`/`NextDouble`;
  Delphi `Random` (RandSeed*134775813+1) and `Random(n)`; MSVC `rand()` (214013/2531011, `RAND_MAX`
  32767); glibc/MinGW `rand()` per the toolchain used; Python `random` (MT19937, `random()`,
  `randint`, `uniform`, `choice`, `shuffle` algorithms); Qt `qrand` = C `rand`; `Math.random()` in
  Java = `new Random()`). Keep the same seeding (time-seeded stays time-seeded; fixed seeds stay fixed)
  and the *same call order*, so seeded output matches the original.
- **Math functions**: `atan2` argument order, degrees vs radians, `Math.Floor` on negatives, `fmod` vs `%`,
  `pow` edge cases, `sqrt` of negatives (NaN propagation), trig in float precision.
- **Colors**: HSB/HSV/HSL conversions exactly as the original library implements them (Java
  `Color.HSBtoRGB`, .NET `Color.GetHue/GetSaturation/GetBrightness` (that's HSL!), Qt `QColor::fromHsv`
  integer math, Delphi helpers), ARGB packing/byte order (BGR in GDI/Win32 DIBs, `COLORREF` = 0x00BBGGRR),
  alpha premultiplication: **canvas `getImageData`/`putImageData` premultiplies and loses precision with
  alpha < 255**, so keep your own `Uint8Array`/`Uint32Array` pixel buffers for any pixel math and only blit
  to the canvas at the end. Grayscale weights (0.299/0.587/0.114 vs others), gamma.
- **Rasterization**: Canvas 2D always antialiases shapes and uses its own pixel-centre convention.
  Java2D default is aliased (unless `RenderingHints.KEY_ANTIALIASING` is on), GDI is aliased, GDI+ has
  `SmoothingMode`/`PixelOffsetMode`, Qt has `QPainter::Antialiasing`. When the original draws aliased
  lines/ellipses/polygons/flood fills, or the pixels matter for later processing, rasterize them
  yourself (Bresenham, midpoint ellipse, scanline polygon fill with the original's fill rule
  (even-odd vs nonzero), the original's stroke widths, caps and joins). Half-pixel offsets: Java2D/GDI+ coords
  hit pixel corners; canvas `lineTo(x,y)` with an odd width needs a +0.5 offset to match.
- **Image ops**: resampling (nearest/bilinear/bicubic: exact kernel and edge handling of
  `Image.getScaledInstance`, `drawImage` with hints, GDI+ `InterpolationMode` default bilinear with
  its own edge behavior, OpenCV `cvResize`, Qt `scaled(... SmoothTransformation)`, PIL `resize` filters);
  convolution (`ConvolveOp` EDGE_ZERO_FILL vs EDGE_NO_OP, kernel orientation, clamping); dithering; JPEG/PNG
  decoding (browser decoding may differ slightly from ImageIO/GDI+/PIL, so document it) and encoding
  quality defaults.
- **Text**: font families (map to the closest web font; fall back to the same generic family),
  font metrics (baseline vs top-left anchors: Java `drawString` uses the baseline, GDI+
  `DrawString` uses the top-left with padding, Qt depends on the overload), rotation direction, text
  measuring APIs. Fonts are the one thing allowed to differ, so document it.
- **Strings/locale**: decimal separators (Czech locale shows `,`), number formatting (`%.2f`, `ToString("F2")`),
  parsing (e.g. `int.Parse` throws, `atoi` returns 0, `parseInt` is lenient), character encodings of bundled
  text files (cp1250 or UTF-8? decode with `TextDecoder('windows-1250')` when needed), line endings.
- **Collections/sorting**: stable vs unstable sort (Java `Collections.sort` is stable; .NET `List.Sort`
  and `Array.Sort` are **unstable** (introsort); C++ `std::sort` unstable; JS sort is stable).
  Reproduce the original's ordering for ties if it can affect output. Hash map iteration order (Java
  `HashMap`, .NET `Dictionary`, Python dict insertion order) when iteration order is observable.
- **Events/timing**: timers (`javax.swing.Timer`, WinForms `Timer` (~15.6 ms granularity), `QTimer`,
  Delphi `TTimer`) and animation steps: keep the same tick interval and the same work per tick.
  Mouse coordinates relative to the right component, button and modifier semantics,
  `mouseDragged` vs `mouseMoved`, double-click, wheel deltas. Repaint order.
- **Threads**: a background worker becomes async chunks or a Web Worker, but keep the same results
  and progress reporting.

Don't silently accept a difference. Either reproduce the original semantics or list the difference
in PORTING.md with the reason it's unavoidable.

## Safety
- Never run the original executables, jars, Python scripts or build files on the host. Don't download
  anything or install packages. Read sources as text only.
- `cheerpj.html` (Java tools only) runs the *original* jar sandboxed in the browser via CheerpJ: you may
  open it in headless Chromium to compare behaviour/screenshots with your port.

## Verification (required)
- Test in headless Chromium with Playwright:
  `import { chromium } from '/home/lufy/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs'`.
  Put test scripts and screenshots in `_work/test/<tool-name>/`, not in `ported/`.
- Load the page, fail on any console error, exercise the main features (generate, change parameters,
  load a bundled example, open an image via `setInputFiles`, save/export), and screenshot.
- For pure algorithms, write Node tests that check your port against values you derive by hand from the
  original code (e.g. the first outputs of java.util.Random(42) are known: `nextInt()` = -1170105035).

## Report: `PORTING.md`
1. What the tool does, original language/toolkit, the source files and how they map to `port/` modules.
2. Feature checklist (every menu item/control/option): ported ✔ / partially / not, each with a note.
3. Primitive-level issues found and how you handled each (RNG, rounding, rasterization, …).
4. Remaining unavoidable differences.
5. How you verified it (tests run, screenshots taken).
