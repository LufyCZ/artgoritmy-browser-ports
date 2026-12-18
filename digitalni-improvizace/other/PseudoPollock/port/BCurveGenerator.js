import { f, Random } from './Java.js';
import { BCurve } from './BCurve.js';
export class BCurveGenerator {
  constructor(px1, px1D, py1, py1D, pctx1, pctx1D, pcty1, pcty1D, pctx2, pctx2D, pcty2, pcty2D, px2, px2D, py2, py2D, wt, wd, wp, c) {
    [this.x1, this.x1D, this.y1, this.y1D, this.ctx1, this.ctx1D, this.cty1, this.cty1D, this.ctx2, this.ctx2D, this.cty2, this.cty2D, this.x2, this.x2D, this.y2, this.y2D, this.widthT, this.widthD, this.widthP] =
      [px1, px1D, py1, py1D, pctx1, pctx1D, pcty1, pcty1D, pctx2, pctx2D, pcty2, pcty2D, px2, px2D, py2, py2D, wt, wd, wp].map(f);
    this.color = c;
    this.r = new Random();
  }
  genBCurve() {
    const point = (x, d) => f(f(x - f(d / 2)) + f(d * this.r.nextFloat()));
    return new BCurve(point(this.x1, this.x1D), point(this.y1, this.y1D),
      point(this.ctx1, this.ctx1D), point(this.cty1, this.cty1D),
      point(this.ctx2, this.ctx2D), point(this.cty2, this.cty2D),
      point(this.x2, this.x2D), point(this.y2, this.y2D), this.calcWidth(), this.color);
  }
  calcWidth() {
    const num = 99;
    const array = new Float32Array(num + 1);
    if (this.widthP === 0) return this.widthD;
    if (this.widthP === num) return this.widthT;
    const x = f(this.widthD + f(f(this.widthT - this.widthD) * f(this.widthP / num)));
    for (let i = 0; i < this.widthP; i++) array[i] = f(x + f(f(this.widthT - x) * this.r.nextFloat()));
    for (let i = Math.floor(this.widthP + 0.5); i <= num; i++) array[i] = f(this.widthD + f(f(x - this.widthD) * this.r.nextFloat()));
    return array[this.r.nextInt(num + 1)];
  }
}
