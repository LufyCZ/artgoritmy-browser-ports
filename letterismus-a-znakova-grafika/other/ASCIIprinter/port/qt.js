// Qt primitives used by ASCIIprinter, reproduced with Qt semantics.
import { windowsFontProfile } from './font-profiles.js';

/// qGray(r,g,b) = (r*11+g*16+b*5)/32 (integer division)
export function qGray(r, g, b) {
    return Math.floor((r * 11 + g * 16 + b * 5) / 32);
}

/// QString::arg(double) with default format 'g' and precision -1 (=> 6 significant digits)
export function argDouble(x) {
    if (x === 0) return "0";
    return String(Number(x.toPrecision(6)));
}

/// QFont(family, 8, 600) / default font -> CSS font for a canvas
export function cssFont(family, bold, pointSize) {
    const fallbacks = family === "Courier" ? ', "Courier New", monospace' :
        family === "Arial" ? ', Arimo, "Liberation Sans", sans-serif' : '';
    return (bold ? "bold " : "") + pointSize + 'pt "' + family.replace(/"/g, '') + '"' + fallbacks;
}

let _ctx = null;
export function measuredDensityRank(font, ch) {
    const profile = windowsFontProfile(font);
    const code = ch.charCodeAt(0);
    return profile?.rank[code - 32] ?? profile?.extra[code]?.[1];
}
function ctx() {
    if (!_ctx) _ctx = document.createElement("canvas").getContext("2d");
    return _ctx;
}

/// QFontMetrics emulation (integer metrics)
export class QFontMetrics {
    constructor(font) {
        this.font = font; // {family, bold, pointSize}
    }
    _c() {
        const c = ctx();
        c.font = cssFont(this.font.family, this.font.bold, this.font.pointSize);
        return c;
    }
    /// int width(QChar)
    width(ch) {
        const profile = windowsFontProfile(this.font);
        const code = ch.charCodeAt(0);
        const measured = profile?.width[code - 32] ?? profile?.extra[code]?.[0];
        if (measured !== undefined) return measured;
        return Math.round(this._c().measureText(ch).width);
    }
    /// widest glyph of the font (scans Latin-1 range)
    maxWidth() {
        const measured = windowsFontProfile(this.font)?.maxWidth;
        if (measured !== undefined) return measured;
        const c = this._c();
        let m = 0;
        for (let i = 32; i < 256; ++i) {
            if (i >= 127 && i < 160) continue;
            m = Math.max(m, Math.round(c.measureText(String.fromCharCode(i)).width));
        }
        return m;
    }
    /// ascent + descent + leading
    lineSpacing() {
        const measured = windowsFontProfile(this.font)?.lineSpacing;
        if (measured !== undefined) return measured;
        const m = this._c().measureText("Hg");
        return Math.round(m.fontBoundingBoxAscent) + Math.round(m.fontBoundingBoxDescent);
    }
}
