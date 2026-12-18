import { jint, ratio } from './Java.js';
import { Segment } from './Segment.js';

export class MyImage {
  constructor(width = -1, height = -1, color) {
    this.width = width;
    this.height = height;
    this.source = null;
    if (arguments.length === 0) return;
    if (width < 0 || height < 0) throw new Error('java.lang.NegativeArraySizeException');
    try {
      this.rgbPixels = Array.from({ length: width }, () => new Int32Array(height));
    } catch { throw new Error('java.lang.OutOfMemoryError: Java heap space'); }
    if (color !== undefined) {
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) this.rgbPixels[x][y] = color;
    }
  }
  toString() {
    let ret = `MyImage [${this.width}:${this.height}]:\n`;
    for (let j = 0; j < this.height; j++) {
      ret += '|';
      for (let i = 0; i < this.width; i++) {
        const color = this.rgbPixels[i][j];
        const avg = jint((((color >> 16) & 255) + ((color >> 8) & 255) + (color & 255)) / 3);
        let c = 'x';
        if (avg < 255) c = '@';
        if (avg < 200) c = '$';
        if (avg < 150) c = 'o';
        if (avg < 100) c = '.';
        if (avg < 50) c = ' ';
        ret += c;
      }
      ret += '|\n';
    }
    return ret;
  }
  getImage() {
    const pixels = new Uint8ClampedArray(this.width * this.height * 4);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const px = this.rgbPixels[x][y], i = (y * this.width + x) * 4;
        pixels[i] = (px >> 16) & 255;
        pixels[i + 1] = (px >> 8) & 255;
        pixels[i + 2] = px & 255;
        pixels[i + 3] = (px >>> 24);
      }
    }
    return pixels;
  }
  getAlpha(x, y) { return (this.getPixel(x, y) >> 24) & 255; }
  getRed(x, y) { return (this.getPixel(x, y) >> 16) & 255; }
  getGreen(x, y) { return (this.getPixel(x, y) >> 8) & 255; }
  getBlue(x, y) { return this.getPixel(x, y) & 255; }
  setAlpha(x, y, a) { this.setPixel(x, y, (this.getPixel(x, y) & 0x00ffffff) | (a << 24)); }
  setRed(x, y, r) { this.setPixel(x, y, (this.getPixel(x, y) & 0xff00ffff) | (r << 16)); }
  setGreen(x, y, g) { this.setPixel(x, y, (this.getPixel(x, y) & 0xffff00ff) | (g << 8)); }
  setBlue(x, y, b) { this.setPixel(x, y, (this.getPixel(x, y) & 0xffffff00) | b); }
  getBright(x, y) {
    return jint(this.getRed(x, y) * 0.35 + this.getGreen(x, y) * 0.45 + this.getBlue(x, y) * 0.2);
  }
  check(x, y) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height)
      throw new Error('java.lang.ArrayIndexOutOfBoundsException');
  }
  setPixel(x, y, pixel) { this.check(x, y); this.rgbPixels[x][y] = pixel; }
  getPixel(x, y) { this.check(x, y); return this.rgbPixels[x][y]; }
  putSegment(seg, ax, ay) {
    for (let y = 0; y < seg.height; y++) {
      for (let x = 0; x < seg.width; x++) {
        const xp = ratio(x, seg.width), yp = ratio(y, seg.height);
        try {
          if (seg.template.at(xp, yp)) this.setPixel((ax + x) | 0, (ay + y) | 0, seg.getPixel(x, y));
        } catch { /* The Java source deliberately swallows each pixel exception. */ }
      }
    }
  }
  getSegment(fx, fy, width, height, t) {
    const mi = new MyImage(width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        try { mi.rgbPixels[x][y] = this.getPixel((fx + x) | 0, (fy + y) | 0); }
        catch { /* The original leaves out-of-bounds pixels as transparent black. */ }
      }
    }
    return new Segment(mi, t);
  }
  getSource() { return this.source ?? 'Unspecified source'; }
  saveAsPPM() {
    const header = new TextEncoder().encode(`P6\n${this.width} ${this.height}\n255\n`);
    const out = new Uint8Array(header.length + this.width * this.height * 3);
    out.set(header);
    let i = header.length;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const px = this.rgbPixels[x][y];
        out[i++] = (px >> 16) & 255;
        out[i++] = (px >> 8) & 255;
        out[i++] = px & 255;
      }
    }
    return out;
  }
}
Object.setPrototypeOf(Segment.prototype, MyImage.prototype);
