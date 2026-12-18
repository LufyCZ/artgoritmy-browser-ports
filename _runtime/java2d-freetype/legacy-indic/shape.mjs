const fonts = new WeakMap();
// Match the pinned OpenJDK LEScripts.h enumeration.
export const legacyScriptCodes = new Map([['Beng',4], ['Taml',35], ['Telu',36], ['Thai',38]]);
let engine;
let currentRaster;

async function start() {
    const url = new URL('./layout.wasm', import.meta.url);
    let bytes;
    if (url.protocol === 'file:') {
        bytes = await (await import('node:fs/promises')).readFile(url);
    } else {
        const response = await fetch(url);
        if (!response.ok) return null;
        bytes = await response.arrayBuffer();
    }
    let api;
    const {instance} = await WebAssembly.instantiate(bytes, {
        env: {
            host_glyph: code => currentRaster.glyphFor(code),
            host_point(glyph, index, output) {
                const {api: raster, face} = currentRaster;
                const point = raster.layout_glyph_point(face, glyph, index);
                if (!point) return 0;
                const [x,y] = new Int32Array(raster.memory.buffer, point, 2);
                new Float32Array(api.memory.buffer, output, 2).set([x / 64, -y / 64]);
                return 1;
            }
        },
        wasi_snapshot_preview1: {fd_close: () => 8, fd_seek: () => 8, fd_write: () => 8}
    });
    api = instance.exports;
    api._initialize();
    return api;
}

export async function shapeLegacyText(raster, text, rtl, script) {
    // Both join controls use the composite font's zero-width primary slot.
    // The original lays out the physical spans on either side separately.
    const spans = text.split(/[\u200c\u200d]/u).filter(Boolean);
    if (rtl) spans.reverse();
    const shaped = await Promise.all(spans.map(span => shapeSpan(raster, span, rtl, script)));
    return shaped.includes(null) ? null : shaped.flat();
}

async function shapeSpan(raster, text, rtl, script) {
    const api = await (engine ??= start().catch(() => null));
    if (!api?.shape_run) return null;
    const {fontBytes} = raster;
    let font = fonts.get(raster);
    if (!font) {
        const address = api.malloc(fontBytes.byteLength);
        if (!address) return null;
        new Uint8Array(api.memory.buffer, address, fontBytes.byteLength).set(fontBytes);
        const units = api.font_units_per_em(address, fontBytes.byteLength);
        if (!units) {
            api.free(address);
            return null;
        }
        font = {address, units};
        fonts.set(raster, font);
    }
    const {address, units} = font;
    const capacity = text.length * 3;
    const textLength = text.length * 2;
    const positionsLength = (capacity + 1) * 8;
    const positionOffset = Math.ceil(textLength / 4) * 4;
    const scratch = api.malloc(positionOffset + positionsLength + capacity * 8);
    if (!scratch) return null;
    const chars = new Uint16Array(api.memory.buffer, scratch, text.length);
    for (let i = 0; i < text.length; i++) chars[i] = text.charCodeAt(i);
    const positions = scratch + positionOffset;
    const glyphs = positions + positionsLength;
    const advances = glyphs + capacity * 4;
    try {
        currentRaster = raster;
        // Anchor points are in design units. The paired rasterizer handles
        // hinting and the final pen advance at each rendered size.
        if (!raster.api.prepare_strike(raster.face, units, 1, 0, raster.syntheticItalic, raster.syntheticBold)) return null;
        const count = api.shape_run(address, fontBytes.byteLength, scratch, text.length,
            script, rtl, glyphs, positions, advances, capacity);
        if (!count) return null;
        const codes = new Uint32Array(api.memory.buffer, glyphs, count);
        const coords = new Float32Array(api.memory.buffer, positions, count * 2);
        const widths = new Float32Array(api.memory.buffer, advances, count);
        const result = [];
        let pen = 0, base = 0, adjustment = 0;
        for (let i = 0; i < count; i++) {
            const glyph = codes[i];
            if (glyph >= 0xfffe) continue;
            if (!glyph) return null;
            const width = widths[i], x = coords[i*2], y = coords[i*2+1];
            if (width) {
                if (Math.abs(y) > .001) return null;
                const delta = x - pen - adjustment;
                // Positive-width glyphs can adjust the pen through GPOS.
                // The following glyphs inherit that adjustment.
                if (Math.abs(delta) > .001) {
                    result.push({...raster.glyphEntry(glyph),penAdjustmentX:delta / units});
                    adjustment += delta;
                } else result.push(glyph);
                base = x;
                pen += width;
            } else {
                const adjustedPen = pen + adjustment;
                const fromBase = x !== adjustedPen;
                result.push({
                    ...raster.glyphEntry(glyph), markX: (x - (fromBase ? base : adjustedPen)) / units,
                    markY: y / units, offsetFromPen: !fromBase
                });
            }
        }
        return result;
    } finally {
        currentRaster = null;
        api.free(scratch);
    }
}
