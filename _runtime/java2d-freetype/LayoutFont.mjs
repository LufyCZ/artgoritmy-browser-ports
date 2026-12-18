const fontCache = new WeakMap();
let harfBuzz;

export async function layoutFont(raster) {
    const hb = await (harfBuzz ??= import('../harfbuzz/index.mjs').catch(() => null));
    if (!hb) return null;
    let entry = fontCache.get(raster);
    if (!entry) {
        const face = new hb.Face(new hb.Blob(raster.fontBytes.slice().buffer), 0);
        const font = new hb.Font(face);
        font.setScale(face.upem, face.upem);
        const features = ['kern=0', 'liga=0', 'clig=0'].map(setting => hb.Feature.fromString(setting));
        entry = {hb, font, units:face.upem, features, buffer:new hb.Buffer()};
        fontCache.set(raster, entry);
    }
    return entry;
}
