// Link the MyImage superclass after module initialization to resolve the Java classes' cycle.
export class Segment {
  constructor(mi, t) {
    this.width = mi.width;
    this.height = mi.height;
    this.rgbPixels = mi.rgbPixels;
    this.template = t;
    this.srcImage = this.srcX = this.srcY = 0;
    let brightSum = 0n, redSum = 0n, greenSum = 0n, blueSum = 0n;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        brightSum += BigInt(this.getBright(x, y));
        redSum += BigInt(this.getRed(x, y));
        greenSum += BigInt(this.getGreen(x, y));
        blueSum += BigInt(this.getBlue(x, y));
      }
    }
    const pixNum = BigInt(Math.imul(this.width, this.height));
    if (pixNum === 0n) throw new Error('java.lang.ArithmeticException: / by zero');
    this.avgColor = [Number(redSum / pixNum) | 0, Number(greenSum / pixNum) | 0, Number(blueSum / pixNum) | 0];
    if (this.avgColor.some(c => c < 0 || c > 255)) throw new Error('java.lang.IllegalArgumentException: Color parameter outside of expected range');
    this.avgBright = Number(brightSum / pixNum) | 0;
  }
}
