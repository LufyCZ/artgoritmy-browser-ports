import {readMarkAnchors} from './MarkAnchors.mjs';
import {layoutFont} from './LayoutFont.mjs';

const marks = /\p{M}/u;
const scriptChecks = [
    /\p{Script=Latin}/u,
    /\p{Script=Greek}/u,
    /\p{Script=Cyrillic}/u,
];
const common = /[\p{Script=Common}\p{Script=Inherited}]/u;
const control = /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u;
export async function shapeCombiningMarks(raster, text, rtl = false) {
    if (!marks.test(text) || control.test(text)) return null;
    const scripts = scriptChecks.filter(check => check.test(text));
    if (scripts.length !== 1) return null;
    for (const char of text) {
        if (!(scripts[0].test(char) || common.test(char)) || !raster.glyphFor(char.codePointAt(0)))
            return null;
    }

    const entry = await layoutFont(raster);
    if (!entry) return null;
    const {hb, font, units, features, buffer} = entry;
    const anchors = entry.anchors ??= readMarkAnchors(raster.fontBytes);
    buffer.reset();
    // Keep explicit marks separate as Java 8's layout engine does. The
    // grapheme joiner prevents composition and is removed after shaping.
    const shapingText = text.replace(/(\p{L})(?=\p{M})/gu, '$1\u034f');
    buffer.addText(shapingText);
    buffer.setFlags(hb.BufferFlag.REMOVE_DEFAULT_IGNORABLES);
    buffer.guessSegmentProperties();
    if (rtl) {
        buffer.setDirection(hb.Direction.RTL);
        buffer.setClusterLevel(hb.ClusterLevel.CHARACTERS);
    }
    hb.shape(font, buffer, features);

    const glyphs = [], offsets = [];
    const clusterStarts = [], sourceOffsets = [];
    let cluster, advance, clusterStart;
    for (const item of buffer.getGlyphInfosAndPositions()) {
        if (!item.codepoint) return null;
        if (rtl) sourceOffsets.push(item.cluster);
        if (rtl ? item.xAdvance !== 0 : item.cluster !== cluster) {
            if (!item.xAdvance || item.xOffset || item.yOffset) return null;
            if (rtl && marks.test(shapingText[item.cluster])) return null;
            cluster = item.cluster;
            advance = item.xAdvance;
            clusterStart = glyphs.length;
            if (rtl) clusterStarts.push(clusterStart);
            glyphs.push(item.codepoint);
            offsets.push([0,0]);
        } else {
            if (clusterStart === undefined || item.xAdvance) return null;
            const x = advance + item.xOffset, y = -item.yOffset;
            const choices = new Map();
            for (let index=clusterStart;index<glyphs.length;index++) {
                const parent = glyphs[index], baseIsMark = index !== clusterStart;
                const [parentX,parentY] = offsets[index];
                for (const pair of anchors(baseIsMark ? parent.glyph : parent,item.codepoint,baseIsMark)) {
                    if (pair.base.x-pair.mark.x !== x-parentX || pair.base.y-pair.mark.y !== y-parentY) continue;
                    choices.set(JSON.stringify([index,pair]),{index,units,baseIsMark,...pair});
                }
            }
            const attachment = choices.size === 1 ? choices.values().next().value : undefined;
            const glyph = {...raster.glyphEntry(item.codepoint), markX:x/units, markY:y/units, attachment};
            if (rtl) {
                glyph.beforeBase = true;
                if (attachment?.baseIsMark) glyph.parentMark = glyphs[attachment.index];
            }
            glyphs.push(glyph);
            offsets.push([x,y]);
        }
    }
    if (!rtl || !glyphs.length) return glyphs.length ? glyphs : null;
    // HarfBuzz resolves attachments with the base first. Java 8 draws
    // the same positioned glyphs in reverse input order within the cluster.
    return clusterStarts.flatMap((start,index) => {
        const end = clusterStarts[index+1] ?? glyphs.length;
        const order = Array.from({length:end-start},(_,i) => start+i);
        order.sort((a,b) => sourceOffsets[b]-sourceOffsets[a]);
        return order.map(i => glyphs[i]);
    });
}
