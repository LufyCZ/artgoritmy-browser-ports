import { idiv } from './Java.js';
import labelMasks from './NavigationLabelMasks.js';

const boxes = [['x1','y1','s'], ['ctx1','cty1','c1'], ['ctx2','cty2','c2'], ['x2','y2','e']];

function paintLabel(context, mask, text, x, y) {
  if (!mask) {
    context.fillText(text, x, y);
    return;
  }
  const [offsetX, offsetY, rows] = mask;
  const left = Math.floor(Math.fround(x + 0.5)) + offsetX;
  const top = Math.floor(Math.fround(y + 0.5)) + offsetY;
  for (let row = 0; row < rows.length; row++) {
    for (let column = 0, bits = rows[row]; bits; column++, bits >>>= 1) {
      if (bits & 1) context.fillRect(left + column, top + row, 1, 1);
    }
  }
}

export class NavigationPanel {
  constructor(element) {
    this.element = element; this.max = 2500; this.min = 2500;
    for (const name of ['x1', 'y1', 'x2', 'y2', 'ctx1', 'cty1', 'ctx2', 'cty2']) {
      this[name] = 0; this[name + 'D'] = 0;
      this['b' + name] = true; this['b' + name + 'D'] = true;
    }
  }
  setBounds(pmin, pmax) { this.min = pmin; this.max = pmax; this.repaint(); }
  setSizes(w, h) { this.canvasWidth = w; this.canvasHeight = h; this.repaint(); }
  paintComponent() {
    const g2 = this.element.getContext('2d');
    g2.resetTransform();
    g2.fillStyle = '#fff';
    g2.fillRect(0, 0, this.element.width, this.element.height);
    const mSize = idiv(this.max, 8), m = (this.element.height - 1) / ((2 * this.max) | 0);
    if (!Number.isFinite(m)) return;
    const translate = this.max * m;
    const pos = v => v * m + translate;
    // Swing's aliased drawRect normalizes the stroke to the quarter-pixel
    // grid. A transformed one-unit stroke is at least one device pixel wide.
    const normal = v => Math.floor(v + 0.25) + 0.25;
    const half = Math.max(1, Math.abs(m)) / 2;
    const column = v => Math.ceil(v - 0.5);
    const row = v => Math.floor(v + 0.5);
    const rect = (x, y, w, h, color) => {
      if (w < 0 || h < 0) return;
      const px = pos(x), py = pos(y);
      g2.fillStyle = color;
      // Java uses its integer line loop for a thin rectangle with zero width or height.
      if ((!w || !h) && half === 0.5) {
        const x0 = Math.floor(px), x1 = Math.floor(pos(x + w));
        const y0 = Math.floor(py), y1 = Math.floor(pos(y + h));
        g2.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) + 1, Math.abs(y1 - y0) + 1);
        return;
      }
      const x0 = normal(px), x1 = normal(px + w * m);
      const y0 = normal(py), y1 = normal(py + h * m);
      const left = Math.min(x0, x1), right = Math.max(x0, x1);
      const top = Math.min(y0, y1), bottom = Math.max(y0, y1);
      const l = column(left - half), r = column(right + half);
      const t = row(top - half), b = row(bottom + half);
      const il = column(left + half), ir = column(right - half);
      const it = row(top + half), ib = row(bottom - half);
      if (il >= ir || it >= ib) {
        g2.fillRect(l, t, r - l, b - t);
        return;
      }
      g2.fillRect(l, t, r - l, it - t);
      g2.fillRect(l, ib, r - l, b - ib);
      g2.fillRect(l, it, il - l, ib - it);
      g2.fillRect(ir, it, r - ir, ib - it);
    };
    const fontSize = Math.fround(mSize) * Math.abs(m);
    const masks = labelMasks[Math.floor(fontSize * 64)];
    if (mSize > 0) {
      if (!masks) g2.font = `${fontSize}px Arial`;
      g2.fillStyle = '#707070';
      paintLabel(g2, masks?.[0], '[0,0]', pos(this.min), pos(this.min + mSize));
    }
    rect(0, 0, this.canvasWidth, this.canvasHeight, '#707070');
    for (const [index, [xn, yn, label]] of boxes.entries()) {
      const x = this[xn], y = this[yn], dx = this[xn+'D'], dy = this[yn+'D'];
      const random = this['b'+xn] || this['b'+xn+'D'] || this['b'+yn] || this['b'+yn+'D'];
      const sx = x - idiv(dx, 2), sy = y - idiv(dy, 2);
      if (dx === 0 && dy === 0) rect(x-idiv(mSize,8), y-idiv(mSize,8), idiv(mSize,4), idiv(mSize,4), random ? '#00f' : '#f00');
      else rect(sx, sy, dx, dy, random ? '#00f' : '#000');
      if (mSize > 0) {
        g2.fillStyle = '#000';
        paintLabel(g2, masks?.[index + 1], label, pos(sx), pos(sy+mSize));
      }
    }
  }
  repaint() { this.paintComponent(); }
  setBox(name, value, enabled) {
    const field = name.endsWith('T') ? name.slice(0, -1) : name;
    if (!(field in this)) return;
    this[field] = value; this['b'+field] = !enabled;
  }
}
