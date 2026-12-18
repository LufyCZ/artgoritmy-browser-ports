import { MyImage } from './MyImage.js';
import { f, jint, rem } from './Java.js';

export class Template extends MyImage {
  constructor(mi) {
    super();
    if (arguments.length) {
      if (!mi) throw new Error('java.lang.NullPointerException');
      this.width = mi.width;
      this.height = mi.height;
      this.rgbPixels = mi.rgbPixels;
    } else {
      this.width = this.height = 1;
      this.rgbPixels = [new Int32Array(1)];
    }
  }
  at(x, y, edge = f(0.5)) { return f(f(this.get(x, y)) / f(255)) < f(edge); }
  get(x, y) {
    return this.getBright(rem(jint(f(f(this.width) * f(x))), this.width), rem(jint(f(f(this.height) * f(y))), this.height));
  }
  getColor(x, y) {
    const ix = rem(jint(f(f(this.width) * f(x))), this.width);
    const iy = rem(jint(f(f(this.height) * f(y))), this.height);
    return [this.getRed(ix, iy), this.getGreen(ix, iy), this.getBlue(ix, iy)];
  }
}
