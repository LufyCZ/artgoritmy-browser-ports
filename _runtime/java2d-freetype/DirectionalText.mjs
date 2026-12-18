import bidiFactory from '../bidi-js/bidi.mjs';
import {shapeCombiningMarks} from './CombiningMarks.mjs';
import {layoutFont} from './LayoutFont.mjs';
import {legacyScriptCodes,shapeLegacyText} from './legacy-indic/shape.mjs';

const bidi = bidiFactory();
const arabic = /\p{Script=Arabic}/u;
const hebrew = /\p{Script=Hebrew}/u;
const devanagari = /\p{Script=Devanagari}/u;
const bengali = /\p{Script=Bengali}/u;
const tamil = /\p{Script=Tamil}/u;
const thai = /\p{Script=Thai}/u;
const telugu = /\p{Script=Telugu}/u;
const mark = /\p{M}/u;
const joinControl = /[\u200c\u200d]/u;
const isolate = /[\u2066-\u2069]/u;
const legacyControl = /[\u061c\u2066-\u2069]/u;
const invisibleDirection = /[\u200e\u200f\u202a-\u202e\u206a-\u206f]/u;
const stripDirection = new RegExp(invisibleDirection,'gu');
const removedFromBidi = /[\u200c\u200d\u202a-\u202e\u2066-\u206f]/u;
const supported = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Tamil}\p{Script=Thai}\p{Script=Telugu}\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Common}\p{Script=Inherited}]/u;
const scriptTypes = [
    [arabic,'Arab'], [hebrew,'Hebr'], [devanagari,'Deva'], [bengali,'Beng'],
    [tamil,'Taml'], [thai,'Thai'], [telugu,'Telu'], [/\p{Script=Latin}/u,'Latn'],
    [/\p{Script=Greek}/u,'Grek'], [/\p{Script=Cyrillic}/u,'Cyrl'],
];

function visualRuns(text) {
    // Java 8's bidi data treats isolates as boundary neutrals and predates
    // paired-bracket resolution. Its removed characters take the next level.
    const bidiText = text.replace(/[\u2066-\u2069]/gu,'\u00ad');
    const {levels,paragraphs} = bidi.getEmbeddingLevels(bidiText, undefined, {
        resolveBracketPairs:false, maxExplicitLevel:61
    });
    for (let index = levels.length-1; index >= 0; index--) {
        if (removedFromBidi.test(text[index])) levels[index] = levels[index+1] ?? paragraphs[0].level;
    }
    if (levels.every(level => (level & 1) === paragraphs[0].level))
        return [{start:0,end:text.length,level:paragraphs[0].level}];
    const runs = [];
    let start = 0, highest = 0, lowestOdd = Infinity;
    for (let end = 1; end <= levels.length; end++) {
        const level = levels[start];
        if (levels[end] === level) continue;
        runs.push({start,end,level});
        highest = Math.max(highest,level);
        if (level & 1) lowestOdd = Math.min(lowestOdd,level);
        start = end;
    }
    for (let level = highest; level >= lowestOdd; level--) {
        for (let start = 0; start < runs.length;) {
            if (runs[start].level < level) { start++; continue; }
            let end = start+1;
            while (end < runs.length && runs[end].level >= level) end++;
            for (let left = start, right = end-1; left < right; left++, right--)
                [runs[left],runs[right]] = [runs[right],runs[left]];
            start = end;
        }
    }
    return runs;
}

function scriptRuns(text, {start,end}, rtl) {
    const groups = [{start,end:start,script:null}];
    for (let index = start; index < end; index++) {
        const char = text[index];
        const script = scriptTypes.find(([check]) => check.test(char))?.[1];
        let group = groups.at(-1);
        if (script && group.script && script !== group.script) {
            group = {start:index,end:index,script};
            groups.push(group);
        }
        group.script ??= script;
        group.end = index+1;
    }
    return rtl ? groups.reverse() : groups;
}

function physicalRuns(primary, fallback, text, {start,end}, rtl) {
    if (!fallback) return [{raster:primary,start,end}];
    const groups = [{raster:null,start,end:start}];
    for (let index = start; index < end; index++) {
        const char = text[index];
        let group = groups.at(-1);
        // Keep zero-width controls beside the text they affect during shaping.
        if (joinControl.test(char) || invisibleDirection.test(char)) {
            group.end = index+1;
            continue;
        }
        const code = char.codePointAt(0);
        const raster = fallback(code) ?? (primary.glyphFor(code) || legacyControl.test(char) ? primary : null);
        if (!raster) return null;
        if (group.raster && group.raster !== raster) {
            group = {raster,start:index,end:index};
            groups.push(group);
        }
        group.raster = raster;
        group.end = index+1;
    }
    return rtl ? groups.reverse() : groups;
}

function simpleGlyphs(raster, text, rtl) {
    const glyphs = [];
    for (const char of text) {
        if (invisibleDirection.test(char)) continue;
        if (joinControl.test(char) || mark.test(char)) return null;
        const glyph = raster.glyphFor((rtl ? bidi.getMirroredCharacter(char) ?? char : char).codePointAt(0));
        if (!glyph && !legacyControl.test(char)) return null;
        glyphs.push(glyph);
    }
    return rtl ? glyphs.reverse() : glyphs;
}

async function shapedGlyphs(raster, original, context, {start,end}, rtl, script) {
    const entry = await layoutFont(raster);
    if (!entry) return null;
    const {hb, font, units, features, buffer} = entry;
    buffer.reset();
    buffer.addText(context,start,end-start);
    buffer.setScript(script);
    buffer.setDirection(rtl ? hb.Direction.RTL : hb.Direction.LTR);
    buffer.setFlags(hb.BufferFlag.REMOVE_DEFAULT_IGNORABLES);
    hb.shape(font,buffer,features);
    const glyphs = [];
    const indic = script === 'Deva';
    let baseAdvance = 0;
    for (const item of buffer.getGlyphInfosAndPositions()) {
        if (!item.codepoint && legacyControl.test(original[item.cluster])) {
            glyphs.push(raster.glyphFor(original.charCodeAt(item.cluster)));
            continue;
        }
        if (!item.codepoint || item.yAdvance || (item.xAdvance && (item.xOffset || item.yOffset))) return null;
        if (item.xAdvance) baseAdvance = item.xAdvance;
        if (item.xOffset || item.yOffset || (indic && !item.xAdvance)) {
            // Java positions adjusted Indic marks relative to the base's
            // design advance, before rounding the finished cluster advance.
            const fromBase = indic && item.xOffset !== 0;
            glyphs.push({
                ...raster.glyphEntry(item.codepoint), markX:((fromBase ? baseAdvance : 0)+item.xOffset)/units,
                markY:-item.yOffset/units, offsetFromPen:!fromBase
            });
        } else glyphs.push(item.codepoint);
    }
    return glyphs;
}

export async function shapeDirectionalText(primary, text, fallback) {
    const hasArabic = arabic.test(text);
    const hasDevanagari = devanagari.test(text);
    const hasLegacyLayout = bengali.test(text) || tamil.test(text) || thai.test(text) || telugu.test(text);
    if (!hasArabic && !hasDevanagari && !hasLegacyLayout && !hebrew.test(text) && !invisibleDirection.test(text) && !isolate.test(text)) return null;
    for (const char of text) {
        if (invisibleDirection.test(char) || legacyControl.test(char) || ((hasArabic || hasDevanagari || hasLegacyLayout) && joinControl.test(char))) continue;
        if (char.length !== 1 || !supported.test(char) || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(char))
            return null;
    }
    const glyphs = [];
    const runStarts = new Set();
    // The old layout engine did not hide isolates or treat ALM as join
    // transparent. A noncharacter makes HarfBuzz leave a slot for
    // the original font's mapping without joining the surrounding letters.
    const context = text.replace(/[\u061c\u2066-\u2069]/gu,'\uffff');
    // The tested Java composite layout breaks Devanagari conjuncts at both
    // join controls. HarfBuzz otherwise forms a half glyph before ZWJ.
    const devanagariContext = hasDevanagari ? context.replaceAll('\u200d','\u200c') : context;
    for (const run of visualRuns(text)) {
        const runStart = glyphs.length;
        const rtl = Boolean(run.level & 1);
        for (const group of scriptRuns(text,run,rtl)) {
            const faces = physicalRuns(primary,fallback,text,group,rtl);
            if (!faces) return null;
            for (const span of faces) {
                const raster = span.raster ?? primary;
                const spanText = text.slice(span.start,span.end);
                const contextForScript = group.script === 'Deva' ? devanagariContext : context;
                const legacyScriptCode = legacyScriptCodes.get(group.script);
                const part = legacyScriptCode !== undefined ? await shapeLegacyText(raster,spanText,rtl,legacyScriptCode) :
                    group.script === 'Arab' || group.script === 'Hebr' || group.script === 'Deva' ?
                    await shapedGlyphs(raster,text,contextForScript,span,rtl,group.script) :
                    mark.test(spanText) ? await shapeCombiningMarks(raster,spanText.replace(stripDirection,''),rtl) :
                    simpleGlyphs(raster,spanText,rtl);
                if (!part) return null;
                const partStart = glyphs.length;
                for (const glyph of part) {
                    if (glyph.attachment && !glyph.beforeBase) glyph.attachment.index += partStart;
                    glyphs.push(typeof glyph === 'number' && raster !== primary ? raster.glyphEntry(glyph) : glyph);
                }
            }
        }
        if (glyphs.length > runStart) runStarts.add(runStart);
    }
    return {glyphs,runStarts};
}
