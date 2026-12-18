// TSymbol (Symbol.cpp / Symbol.h)
import { f32, measureString, LEAD, familyMetrics, quoteFamily } from './dotnet.js';
import { arial14Stamp, paintArialStamp } from './arial14-units.js';
import { arialPointSizeMasks } from './arial-point-size-masks.js';

const rightAngles = new Set([0, -90, -180, -270]);

export class TSymbol {
  constructor(symbol, x, y, angle, brush, font) {
    this.m_x = x; this.m_y = y;
    this.m_symbol = symbol; this.m_angle = angle;
    this.m_brush = brush;   // css colour string
    this.m_font = font;
    this.m_fntHeight = font.Height;
  }
  // go: CanvasRenderingContext2D with identity transform
  Draw(go, xOffset, yOffset, dpiX = 96, previouslyRotated = false) {
    // GDI+ point fonts are scaled uniformly by the drawing context's
    // horizontal resolution. Font.Height, stored at creation, stays in
    // screen pixels and still controls the top edge of the text cell.
    const f = dpiX === 96 ? this.m_font : {
      family: this.m_font.family,
      emPx: f32(this.m_font.emPx * dpiX / 96),
    };
    const cx = f32((this.m_x + xOffset) | 0), cy = f32((this.m_y + yOffset) | 0);
    if (!Number.isFinite(this.m_angle)) throw new Error('Parameter is not valid.');
    let stamp;
    if (dpiX === 96 && f.family.toLowerCase() === 'arial') {
      if (this.m_font.size === 14 && rightAngles.has(this.m_angle)) {
        stamp = arial14Stamp(this.m_symbol, this.m_angle, previouslyRotated);
      } else if (this.m_angle === 0) {
        stamp = arialPointSizeMasks[this.m_font.size]?.[this.m_symbol.charCodeAt(0)];
      }
    }
    if (stamp === null) return;
    // GDI+ samples horizontal and vertical glyphs differently. The opposite
    // direction in each pair rotates those same samples by exactly 180°.
    const invertStamp = this.m_angle === -180 || this.m_angle === -270;
    const cos = stamp ? (invertStamp ? -1 : 1) : f32(Math.cos(this.m_angle * Math.PI / 180));
    const sin = stamp ? 0 : f32(Math.sin(this.m_angle * Math.PI / 180));
    const dx = f32(f32(cx - f32(cx * cos)) + f32(cy * sin));
    const dy = f32(f32(cy - f32(cx * sin)) - f32(cy * cos));
    go.save();
    go.setTransform(cos, sin, -sin, cos, dx, dy);
    if (stamp) {
      paintArialStamp(go, stamp, this.m_brush, cx, cy);
    } else if (this.m_symbol !== '\n' && this.m_symbol !== '\r' && this.m_symbol !== '') {
      const width = measureString(this.m_symbol, f);
      const x = f32(f32(f32(this.m_x) + f32(xOffset)) - f32(width / 2));
      const y = f32(f32(f32(this.m_y) + f32(yOffset)) - Math.trunc(this.m_fntHeight / 2));
      go.font = `${f.emPx}px ${quoteFamily(f.family)}`;
      go.textBaseline = 'alphabetic';
      go.textAlign = 'left';
      go.fillStyle = this.m_brush;
      go.fillText(this.m_symbol, f32(x + LEAD(f)), f32(y + f32(familyMetrics(f.family).ascent * f.emPx)));
    }
    go.restore();
  }
  SetAngle(angle) { this.m_angle = f32(angle); }
  GetX() { return this.m_x; }
  GetY() { return this.m_y; }
}
