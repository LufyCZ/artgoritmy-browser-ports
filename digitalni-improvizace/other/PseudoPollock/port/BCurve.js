import { f, JavaException } from './Java.js';
export class BCurve {
  constructor(x1, y1, ctrlx1, ctrly1, ctrlx2, ctrly2, x2, y2, width, col) {
    [this.x1, this.y1, this.ctrlx1, this.ctrly1, this.ctrlx2, this.ctrly2, this.x2, this.y2] =
      [x1, y1, ctrlx1, ctrly1, ctrlx2, ctrly2, x2, y2].map(f);
    this.color = col;
    this.setStroke(width);
  }
  getColor() { return this.color; }
  setColor(c) { this.color = c; }
  getStrokeWidth() { return this.stroke; }
  setStroke(width) {
    width = f(width);
    if (width < 0) throw new JavaException('IllegalArgumentException', 'negative width');
    this.stroke = width;
  }
  getX1() { return this.x1; }
  getY1() { return this.y1; }
  getCtrlX1() { return this.ctrlx1; }
  getCtrlY1() { return this.ctrly1; }
  getCtrlX2() { return this.ctrlx2; }
  getCtrlY2() { return this.ctrly2; }
  getX2() { return this.x2; }
  getY2() { return this.y2; }
  drawBCurve(g) { g.draw(this); }
}
