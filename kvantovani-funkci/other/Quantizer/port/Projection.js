const f = Math.fround;

export class Projection {
  constructor(topLeft = [-1, 1], bottomRight = [1, -1]) {
    this.setWindow(topLeft, bottomRight);
  }
  setScreenSize(width, height) {
    this.mWidth = width; this.mHeight = height;
    this.mAspect = f(f(width) / f(height));
  }
  setWindow(topLeft, bottomRight) {
    this.mTopLeft = topLeft.map(f); this.mBottomRight = bottomRight.map(f);
  }
  middle() { return this.mTopLeft.map((v, i) => f(f(v + this.mBottomRight[i]) / 2)); }
  data() {
    const middle = this.middle();
    return new Float32Array([
      f(f(this.mAspect * f(this.mBottomRight[0] - this.mTopLeft[0])) / 2), 0, 0, 0,
      0, f(f(this.mBottomRight[1] - this.mTopLeft[1]) / 2), 0, 0,
      0, 0, 1, 0, middle[0], middle[1], 0, 1,
    ]);
  }
  screenFromMouse(m) {
    const xIn = f(f(f(f(m[0]) / f(this.mWidth)) * 2) - 1);
    const yIn = f(f(f(f(m[1]) / f(this.mHeight)) * -2) + 1);
    const mat = this.data();
    return [f(f(xIn * mat[0]) + mat[12]), f(f(yIn * mat[5]) + mat[13])];
  }
}
