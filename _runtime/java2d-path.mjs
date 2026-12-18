// Java2D span and thin-path primitives. The WASM artifact stays with its vendor sources.
const wasmURL = new URL('../digitalni-improvizace/other/PseudoPollock/port/3rdparty/java2d/raster.wasm', import.meta.url);
const bytes = wasmURL.protocol === 'file:' && typeof process !== 'undefined' && process.versions?.node
  ? await (await import('node:fs/promises')).readFile(wasmURL)
  : await fetch(wasmURL).then(response => {
    if (!response.ok) throw new Error('Java2D rasterizer unavailable');
    return response.arrayBuffer();
  });
const { instance } = await WebAssembly.instantiate(bytes);
export const pathRaster = instance.exports;
pathRaster._initialize();
