import { loadFace } from "../../../../_runtime/java2d-freetype/JavaGlyphRaster.mjs";

const extraWinAnsi = new Map([...new TextDecoder("windows-1252").decode(
    Uint8Array.from({ length: 32 }, (_, i) => 0x80 + i)
)].map((ch, i) => [ch, 0x80 + i]).filter(([ch]) => ch.codePointAt(0) > 0x9f));

export function winAnsiByte(ch) {
    const code = ch.codePointAt(0);
    if ((code >= 32 && code < 127) || (code >= 160 && code <= 255)) return code;
    return extraWinAnsi.get(ch);
}

const hex = value => value.toString(16).padStart(4, "0").toUpperCase();
const unicodeHex = ch => Array.from({ length: ch.length }, (_, i) => hex(ch.charCodeAt(i))).join("");
const stream = (value, dictionary = "") =>
    `<< /Length ${value.length}${dictionary} >>\nstream\n${value}\nendstream`;

function fontMetrics(bytes) {
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const tables = new Map();
    for (let i = 0; i < data.getUint16(4); i++) {
        const offset = 12 + i * 16;
        const name = String.fromCharCode(...bytes.subarray(offset, offset + 4));
        tables.set(name, data.getUint32(offset + 8));
    }
    const head = tables.get("head"), hhea = tables.get("hhea"), advances = tables.get("hmtx");
    const scale = value => Math.round(value * 1000 / data.getUint16(head + 18));
    const count = data.getUint16(hhea + 34);
    return {
        box: [36, 38, 40, 42].map(offset => scale(data.getInt16(head + offset))),
        ascent: scale(data.getInt16(hhea + 4)),
        descent: scale(data.getInt16(hhea + 6)),
        advance: glyph => scale(data.getUint16(advances + 4 * Math.min(glyph, count - 1))),
    };
}

export async function embedUnicodeFont(objects, chars, baseFont) {
    if (!chars.size) return null;
    const monospace = baseFont === "Courier-Bold";
    const name = monospace ? "DejaVuSansMono-Bold" :
        baseFont === "Times-Bold" ? "DejaVuSerif-Bold" : "DejaVuSans-Bold";
    const face = await loadFace(name);
    if (!face) throw new Error("Cannot load the PDF font.");

    const add = body => objects.push(body) + " 0 R";
    const bytes = face.fontBytes;
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }
    const fontFile = add(stream(binary, ` /Length1 ${bytes.length}`));
    const metrics = fontMetrics(bytes);
    const descriptor = add(`<< /Type /FontDescriptor /FontName /${name} /Flags ${monospace ? 33 : 32} /FontBBox [${metrics.box.join(" ")}] /ItalicAngle 0 /Ascent ${metrics.ascent} /Descent ${metrics.descent} /CapHeight ${metrics.ascent} /StemV 120 /FontFile2 ${fontFile} >>`);
    const codes = new Map();
    const mapping = [], widths = [], glyphIds = ["0000"];
    for (const ch of chars) {
        const cid = hex(codes.size + 1);
        const glyph = face.glyphFor(ch.codePointAt(0));
        codes.set(ch, cid);
        mapping.push(`<${cid}> <${unicodeHex(ch)}>`);
        glyphIds.push(hex(glyph));
        widths.push(metrics.advance(glyph));
    }
    const cidMap = add(stream(glyphIds.join("") + ">", " /Filter /ASCIIHexDecode"));
    const descendant = add(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} /CIDToGIDMap ${cidMap} /W [1 [${widths.join(" ")}]] >>`);
    const sections = [];
    for (let i = 0; i < mapping.length; i += 100) {
        const group = mapping.slice(i, i + 100);
        sections.push(`${group.length} beginbfchar\n${group.join("\n")}\nendbfchar`);
    }
    const cMap = add(stream(
        `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /ASCIIprinter-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${sections.join("\n")}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`
    ));
    const font = add(`<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${descendant}] /ToUnicode ${cMap} >>`);
    return { font, codes };
}
