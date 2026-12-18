// Draw QTextDocument's measured printer layouts without a browser print dialog.
// Native embeds Win32 fonts. The portable substitutes preserve searchable
// text and use the printer layout while their outlines can differ.
import { embedUnicodeFont, winAnsiByte } from "./pdf-font.js";

function literal(byte) {
    if (byte < 32 || byte >= 127) return "(\\" + byte.toString(8).padStart(3, "0") + ")";
    const ch = String.fromCharCode(byte);
    return "(" + (ch === "(" || ch === ")" || ch === "\\" ? "\\" + ch : ch) + ")";
}

// Qt 5.0.2 lays out the generated borderless table in printer units. A
// short page can move the table, row and individual cell in separate steps.
// In particular, layoutBlock advances at most once even if the line cannot
// fit on the next page. Keep those moves instead of clamping rows per page.
const unit = .06;
const insetUnits = 94;
const margin = 944;
const courier = { baseFont: "Courier-Bold", line: 150, ascent: 110 };
const courierFallback = { line: 157, ascent: 127 };
const courierFallbackGlyphs = new Set(["Ω", "Ж"]);
const profiles = new Map([
    ["Arial", {
        baseFont: "Helvetica-Bold", line: 157, ascent: 127,
        latinCapBearing: 149 / 64,
        glyphs: { W: { minimum: 131, offset: 149 / 64 }, Ŵ: { minimum: 131 }, Œ: { minimum: 138 } },
    }],
    ["Calibri", {
        baseFont: "Helvetica-Bold", line: 163, ascent: 127,
        latinCapBearing: 166 / 64,
        glyphs: { "#": { minimum: 66 }, W: { minimum: 126, offset: 166 / 64 }, Ŵ: { minimum: 126 }, Ţ: { offset: 0 } },
    }],
    ["Consolas", { baseFont: "Courier-Bold", line: 155, ascent: 122 }],
    ["Segoe UI", {
        baseFont: "Helvetica-Bold", line: 175, ascent: 142,
        latinCapBearing: 149 / 64,
        glyphs: { W: { minimum: 139, offset: 149 / 64 }, Ŵ: { minimum: 139 } },
    }],
    ["Tahoma", {
        baseFont: "Helvetica-Bold", line: 160, ascent: 133,
        glyphs: { Œ: { minimum: 138 } },
    }],
    ["Times New Roman", {
        baseFont: "Times-Bold", line: 157, ascent: 128,
        latinCapBearing: 149 / 64,
        glyphs: { W: { offset: 149 / 64 } },
    }],
]);

// Printer text origins measured in the Windows Latin Extended-A chart.
const latinExtendedCapital = /^(?=[\u0100-\u017f]$)\p{Lu}/u;

function glyphOffset(profile, ch) {
    return profile.glyphs?.[ch]?.offset ?? (latinExtendedCapital.test(ch) ? profile.latinCapBearing ?? 0 : 0);
}

function paginate(rows, height) {
    const pages = [[]];
    if (height <= 0 || !rows.length) return pages;
    const cellTop = (start, line) => {
        const page = Math.floor(start / height);
        const top = Math.max(start, page * height + margin);
        const next = (page + 1) * height;
        return top + line > next - margin ? next + margin : top;
    };
    function table(frameTop) {
        const positions = [];
        const framePage = Math.floor(frameTop / height);
        let start = frameTop;
        let restarted = false;
        for (const {cells, line} of rows) {
            let top;
            for (;;) {
                const page = Math.floor(start / height);
                const bottom = (page + 1) * height - margin;
                const pageTop = page * height + margin;
                const nextTop = pageTop + height;
                start = start > bottom ? nextTop : Math.max(start, pageTop);
                top = cellTop(start, line);
                if (!positions.length && !restarted &&
                    (Math.floor(start / height) > framePage ||
                     (top >= bottom && Math.floor(nextTop / height) > framePage))) {
                    start = nextTop;
                    restarted = true;
                    continue;
                }
                if (top >= bottom) {
                    if (positions.length) positions.at(-1).end = bottom;
                    start = nextTop;
                    top = cellTop(start, line);
                }
                break;
            }
            const end = top + line;
            positions.push({start, end, top, cells, line});
            start = end;
        }
        return positions;
    }

    let positions = table(margin);
    if (positions[0].start > height - margin) positions = table(margin + height);
    const count = Math.ceil((positions.at(-1).end + margin) / height);
    while (pages.length < count) pages.push([]);
    for (const {start, end, top, cells, line} of positions) {
        // Qt clips both the cell and its text line when drawing each page.
        const first = Math.floor(Math.max(start, top) / height);
        const last = Math.ceil(Math.min(end, top + line) / height);
        for (let p = first; p < last; p++) {
            pages[p].push({cells, top: top - p * height});
        }
    }
    return pages;
}

function columnOrigins(rows, step, glyphs) {
    const widths = [];
    for (const row of rows) for (const [x, {ch}] of row.entries()) {
        // Qt's table layout takes the largest minimum in each column,
        // even when a narrower width was requested by the HTML.
        widths[x] = Math.max(widths[x] ?? step, glyphs?.[ch]?.minimum ?? 0);
    }
    let position = margin;
    return widths.map(width => {
        const left = position;
        position += width;
        return left;
    });
}

/// rows: array of arrays of {ch, r, g, b} ; bg/fg are [r,g,b]
export async function makePdf(pageW, pageH, rows, hs, bg, fg, gray, family) {
    // A failed QImage load sets a 0×0 custom size. The native Qt PDF has
    // the default Letter MediaBox but no visible artwork or footer.
    const hasPaper = pageW > 0 && pageH > 0;
    const [mediaW, mediaH] = hasPaper ? [pageW, pageH] : [612, 792];
    const profile = profiles.get(family) ?? courier;
    // The Windows Courier screen font falls back to Arial Bold for these
    // glyphs in the Qt PDF. Each cell retains its own ascent and bearing.
    const usesFallback = ch => family === "Courier" && courierFallbackGlyphs.has(ch);
    const inset = insetUnits * unit;
    const columns = columnOrigins(rows, hs * .75 / unit, profile.glyphs);
    const width = Math.max(0, Math.round(pageW / unit) - 2 * insetUnits);
    const height = Math.max(0, Math.round(pageH / unit) - 2 * insetUnits);
    const rowMetrics = rows.filter(cells => cells.length).map(cells => ({
        cells,
        line: cells.some(({ch}) => usesFallback(ch)) ? courierFallback.line : profile.line,
    }));
    const pageRows = paginate(rowMetrics, height);
    const format = (v) => Number(v.toFixed(5));
    const color = (rgb) => rgb.map(x => format(x/255)).join(" ");
    const rect = [inset,pageH-inset-height*unit,width*unit,height*unit].map(format).join(" ");
    const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "",
        `<< /Type /Font /Subtype /Type1 /BaseFont /${profile.baseFont} /Encoding /WinAnsiEncoding >>`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
    const chars = new Set(), fallbackChars = new Set();
    for (const placed of pageRows) for (const {cells} of placed) for (const {ch} of cells) {
        if (ch && winAnsiByte(ch) === undefined) {
            (usesFallback(ch) ? fallbackChars : chars).add(ch.toWellFormed());
        }
    }
    const unicode = await embedUnicodeFont(objs, chars, profile.baseFont);
    const fallback = await embedUnicodeFont(objs, fallbackChars, "Helvetica-Bold");
    const resources = "/F1 3 0 R /F2 4 0 R" +
        (unicode ? " /F3 " + unicode.font : "") + (fallback ? " /F4 " + fallback.font : "");
    const pages = [];
    for (const [p, placed] of pageRows.entries()) {
        let cs = `q ${rect} re W n
${color(bg)} rg ${rect} re f
`;
        if (placed.length) {
            cs += "BT /F1 7.98 Tf\n";
            let font = "F1";
            for (const {cells, top} of placed) {
                for (const [x,cell] of cells.entries()) {
                    const alternate = usesFallback(cell.ch);
                    const ascent = alternate ? courierFallback.ascent : profile.ascent;
                    const offset = alternate ? 149 / 64 : glyphOffset(profile, cell.ch);
                    const left = inset + (columns[x] + offset) * unit;
                    if (left >= inset + width * unit) break;
                    if (!cell.ch) continue;
                    const base = pageH - inset - (top + ascent) * unit;
                    const cid = (alternate ? fallback : unicode)?.codes.get(cell.ch.toWellFormed());
                    const nextFont = alternate ? "F4" : cid ? "F3" : "F1";
                    if (nextFont !== font) {
                        cs += `/${nextFont} 7.98 Tf\n`;
                        font = nextFont;
                    }
                    const text = cid ? `<${cid}>` : literal(winAnsiByte(cell.ch));
                    cs += `${color(gray ? fg : [cell.r,cell.g,cell.b])} rg 1 0 0 1 ${format(left)} ${format(base)} Tm ${text} Tj\n`;
                }
            }
            cs += "ET\n";
        }
        cs += "Q\n";
        // Qt draws page numbers in its document-default font (Tahoma on the
        // sampled system), after restoring the painted page's clip. Digits
        // advance 75 units and the rounded footer baseline is 723 above the
        // print rectangle's bottom.
        const footer = String(p+1);
        cs += `BT /F2 8.28 Tf 0 0 0 rg 1 0 0 1 ${format(inset+(width-margin-footer.length*75)*unit)} ${format(pageH-inset-(height-723)*unit)} Tm (${footer}) Tj ET
`;
        const page = objs.length+1;
        objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${mediaW} ${mediaH}] /Contents ${page+1} 0 R /Resources << /Font << ${resources} >> >> >>`);
        objs.push(`<< /Length ${cs.length} >>
stream
${cs}endstream`);
        pages.push(`${page} 0 R`);
    }
    objs[1] = `<< /Type /Pages /Kids [${pages.join(" ")}] /Count ${pages.length} >>`;
    let out = "%PDF-1.4\n";
    const offs = [];
    objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xr = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    for (const o of offs) out += String(o).padStart(10, "0") + " 00000 n \n";
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF\n`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; ++i) bytes[i] = out.charCodeAt(i) & 0xFF;
    return bytes;
}
