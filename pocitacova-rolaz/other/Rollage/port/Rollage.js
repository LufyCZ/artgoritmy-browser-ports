import { MyImage } from './MyImage.js';
import { Template } from './Template.js';
import { Progress } from './Progress.js';
import { f, jint, rem, ratio, scale, Random } from './Java.js';
import { decodeGIF, decodeJPEG, decodePNG, decodeXBM } from './ImageDecoder.js';

export class Rollage {
  constructor() {
    this.GIF = 1; this.JPEG = 2; this.PPM = 3;
    this.rndC = f(0);
    this.bgColor = -1;
    this.myImages = [];
    this.templates = [];
    this.segments = [];
    this.phase = 1;
    this.segmentWidth = this.segmentHeight = 0;
    this.outImage = null;
    this.progress = new Progress();
    this.random = new Random();
  }
  async loadTemplates() {
    const dt = new Template();
    dt.source = '<none>';
    this.templates.push(dt);
    const response = await fetch('port/manifest.json');
    if (!response.ok) throw new Error(`Can't list templates: ${response.status}`);
    const fileNames = await response.json();
    for (let i = 0; i < fileNames.length; i++) {
      try {
        const t = new Template(await this.loadImage(`app/templates/${fileNames[i]}`));
        t.source = fileNames[i];
        this.templates.push(t);
      } catch { console.log(`Can't load template "${fileNames[i]}"`); }
    }
  }
  cutSegments(segWidth, segHeight, xShift, yShift, nRows, moveSeg, t) {
    this.segments.length = 0;
    let segNum = 0;
    let segCount = 0;
    for (let i = 0; i < this.myImages.length; i++) {
      const mi = this.myImages[i];
      const segXShift = scale(segWidth, xShift);
      const segYShift = scale(segHeight, yShift);
      const moveSegPx = scale(segWidth, moveSeg);
      let cx = 0, cy = 0, posx = 0, posy = 0;
      while (((cy + segHeight) | 0) <= mi.height) {
        const indent = Math.imul(rem(posy, (nRows + 1) | 0), moveSegPx);
        cx = indent;
        while (((cx + segWidth) | 0) <= mi.width) {
          segNum = (segNum + 1) | 0;
          cx = (cx + segXShift) | 0;
          posx = (posx + 1) | 0;
        }
        cy = (cy + segYShift) | 0;
        posy = (posy + 1) | 0;
      }
    }
    for (let i = 0; i < this.myImages.length; i++) {
      const mi = this.myImages[i];
      const segXShift = scale(segWidth, xShift);
      const segYShift = scale(segHeight, yShift);
      const moveSegPx = scale(segWidth, moveSeg);
      let cx = 0, cy = 0, posx = 0, posy = 0;
      while (((cy + segHeight) | 0) <= mi.height) {
        const indent = Math.imul(rem(posy, (nRows + 1) | 0), moveSegPx);
        cx = indent;
        while (((cx + segWidth) | 0) <= mi.width) {
          segCount = (segCount + 1) | 0;
          this.progress.setValue(ratio(segCount, segNum));
          const seg = mi.getSegment(cx, cy, segWidth, segHeight, t);
          seg.srcImage = i;
          seg.srcX = posx;
          seg.srcY = posy;
          this.segments.push(seg);
          cx = (cx + segXShift) | 0;
          posx = (posx + 1) | 0;
        }
        cy = (cy + segYShift) | 0;
        posx = 0;
        posy = (posy + 1) | 0;
      }
    }
    console.log(`Created [${this.segments.length}] segments.`);
  }
  phase4Random(xShift, yShift, nRows, moveSeg) {
    let minW = 1000000, minH = 1000000;
    for (let i = 0; i < this.myImages.length; i++) {
      const imgW = this.getMaxXSeg(i), imgH = this.getMaxYSeg(i);
      if (minW > imgW) minW = imgW;
      if (minH > imgH) minH = imgH;
    }
    const imgWidth = (Math.imul(scale(this.segmentWidth, xShift), minW) + this.segmentWidth + Math.imul(scale(this.segmentWidth, moveSeg), nRows)) | 0;
    const imgHeight = (Math.imul(scale(this.segmentHeight, yShift), minH) + this.segmentHeight) | 0;
    const outImg = new MyImage(imgWidth, imgHeight, this.bgColor);
    outImg.source = 'Rollage Output';
    for (let y = 0; y < ((minH + 1) | 0); y++) {
      for (let x = 0; x < ((minW + 1) | 0); x++) {
        const ax = (Math.imul(scale(this.segmentWidth, xShift), x) + Math.imul(rem(y, (nRows + 1) | 0), scale(this.segmentWidth, moveSeg))) | 0;
        const ay = Math.imul(scale(this.segmentHeight, yShift), y);
        const img = jint(Math.floor(this.myImages.length * this.random.nextDouble()));
        const seg = this.getSegment(x, y, img);
        this.progress.setValue(ratio((Math.imul(y, (minW + 1) | 0) + x) | 0, Math.imul((minW + 1) | 0, (minH + 1) | 0)));
        if (seg !== null) outImg.putSegment(seg, ax, ay);
      }
    }
    this.outImage = outImg;
  }
  phase4ZigZag(xShift, yShift, nRows, moveSeg) {
    let minW = 1000000, minH = 1000000;
    for (let i = 0; i < this.myImages.length; i++) {
      const imgW = this.getMaxXSeg(i), imgH = this.getMaxYSeg(i);
      if (minW > imgW) minW = imgW;
      if (minH > imgH) minH = imgH;
    }
    const imgWidth = (Math.imul(scale(this.segmentWidth, xShift), minW) + this.segmentWidth + Math.imul(scale(this.segmentWidth, moveSeg), nRows)) | 0;
    const imgHeight = (Math.imul(scale(this.segmentHeight, yShift), minH) + this.segmentHeight) | 0;
    const outImg = new MyImage(imgWidth, imgHeight, this.bgColor);
    outImg.source = 'Rollage Output';
    for (let y = 0; y < ((minH + 1) | 0); y++) {
      for (let x = 0; x < ((minW + 1) | 0); x++) {
        const ax = (Math.imul(scale(this.segmentWidth, xShift), x) + Math.imul(rem(y, (nRows + 1) | 0), scale(this.segmentWidth, moveSeg))) | 0;
        const ay = Math.imul(scale(this.segmentHeight, yShift), y);
        const img = rem((x + rem(y, this.myImages.length)) | 0, this.myImages.length);
        const seg = this.getSegment(x, y, img);
        this.progress.setValue(ratio((Math.imul(y, (minW + 1) | 0) + x) | 0, Math.imul((minW + 1) | 0, (minH + 1) | 0)));
        if (seg !== null) outImg.putSegment(seg, ax, ay);
      }
    }
    this.outImage = outImg;
  }
  phase4Custom1(xShift, yShift, nRows, moveSeg) {
    let minW = 1000000, minH = 1000000;
    for (let i = 0; i < this.myImages.length; i++) {
      const imgW = this.getMaxXSeg(i), imgH = this.getMaxYSeg(i);
      if (minW > imgW) minW = imgW;
      if (minH > imgH) minH = imgH;
    }
    const imgWidth = (Math.imul(scale(this.segmentWidth, xShift), minW) + this.segmentWidth + Math.imul(scale(this.segmentWidth, moveSeg), nRows)) | 0;
    const imgHeight = (Math.imul(scale(this.segmentHeight, yShift), minH) + this.segmentHeight) | 0;
    const outImg = new MyImage(imgWidth, imgHeight, this.bgColor);
    outImg.source = 'Rollage Output';
    for (let y = 0; y < ((minH + 1) | 0); y++) {
      for (let x = 0; x < ((minW + 1) | 0); x++) {
        const ax = (Math.imul(scale(this.segmentWidth, xShift), x) + Math.imul(rem(y, (nRows + 1) | 0), scale(this.segmentWidth, moveSeg))) | 0;
        const ay = Math.imul(scale(this.segmentHeight, yShift), y);
        const img = rem((x + rem(y, this.myImages.length)) | 0, this.myImages.length);
        const rx = jint(Math.floor(this.random.nextDouble() * minW));
        const ry = jint(Math.floor(this.random.nextDouble() * minH));
        const seg = this.getSegment(rx, ry, img);
        this.progress.setValue(ratio((Math.imul(y, (minW + 1) | 0) + x) | 0, Math.imul((minW + 1) | 0, (minH + 1) | 0)));
        if (seg !== null) outImg.putSegment(seg, ax, ay);
      }
    }
    this.outImage = outImg;
  }
  phase4Template(xShift, yShift, nRows, moveSeg, template, width, height, method) {
    const imgWidth = (Math.imul(scale(this.segmentWidth, xShift), (width - 1) | 0) + this.segmentWidth + Math.imul(scale(this.segmentWidth, moveSeg), nRows)) | 0;
    const imgHeight = (Math.imul(scale(this.segmentHeight, yShift), (height - 1) | 0) + this.segmentHeight) | 0;
    const outImg = new MyImage(imgWidth, imgHeight, this.bgColor);
    outImg.source = 'Rollage Output';
    if (method === 'Nearest Brightness') {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const ax = (Math.imul(scale(this.segmentWidth, xShift), x) + Math.imul(rem(y, (nRows + 1) | 0), scale(this.segmentWidth, moveSeg))) | 0;
          const ay = Math.imul(scale(this.segmentHeight, yShift), y);
          if (!template) throw new Error('java.lang.NullPointerException');
          const value = template.get(ratio(x, width), ratio(y, height));
          const seg = this.getNearestSegment(value);
          if (seg !== null) outImg.putSegment(seg, ax, ay);
          else console.log(`Can't find nearest segment to [${value}]`);
          this.progress.setValue(ratio((Math.imul(y, width) + x) | 0, Math.imul(width, height)));
        }
      }
    } else if (method === 'Nearest Color') {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const ax = (Math.imul(scale(this.segmentWidth, xShift), x) + Math.imul(rem(y, (nRows + 1) | 0), scale(this.segmentWidth, moveSeg))) | 0;
          const ay = Math.imul(scale(this.segmentHeight, yShift), y);
          if (!template) throw new Error('java.lang.NullPointerException');
          const color = template.getColor(ratio(x, width), ratio(y, height));
          const seg = this.getNearestSegment(color);
          if (seg !== null) outImg.putSegment(seg, ax, ay);
          else console.log(`Can't find nearest segment to [${color}]`);
          this.progress.setValue(ratio((Math.imul(y, width) + x) | 0, Math.imul(width, height)));
        }
      }
    } else console.log(`Unrecognized Template method [${method}]`);
    this.outImage = outImg;
  }
  getNearestSegment(value) {
    const isColor = Array.isArray(value);
    const rndConst = isColor ? f(this.rndC * f(Math.sqrt(Math.sqrt(2) + 1))) : f(this.rndC * f(255));
    if (this.segments.length === 0) throw new Error('java.lang.ArrayIndexOutOfBoundsException: 0 >= 0');
    let ret = this.segments[0];
    for (let i = 1; i < this.segments.length; i++) {
      const seg = this.segments[i];
      const diff = isColor
        ? f(this.colorDistance(seg.avgColor, value) - this.colorDistance(ret.avgColor, value))
        : f((Math.abs((seg.avgBright - value) | 0) - Math.abs((ret.avgBright - value) | 0)) | 0);
      const noise = f(f(f(rndConst * f(2)) * f(this.random.nextDouble())) - rndConst);
      if (f(diff + noise) < 0) ret = seg;
    }
    return ret;
  }
  colorDistance(c1, c2) {
    const rd = f((c1[0] - c2[0]) * f(0.3));
    const gd = f((c1[1] - c2[1]) * f(0.5));
    const bd = f((c1[2] - c2[2]) * f(0.2));
    return f(Math.sqrt(f(f(f(rd * rd) + f(gd * gd)) + f(bd * bd))));
  }
  getSegment(x, y, img) {
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (seg.srcX === x && seg.srcY === y && seg.srcImage === img) return seg;
    }
    return null;
  }
  getMaxXSeg(img) {
    let max = 0;
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (seg.srcImage === img && seg.srcX > max) max = seg.srcX;
    }
    return max;
  }
  getMaxYSeg(img) {
    let max = 0;
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (seg.srcImage === img && seg.srcY > max) max = seg.srcY;
    }
    return max;
  }
  async loadImage(fileName) {
    try {
      const response = typeof fileName === 'string' ? await fetch(fileName) : null;
      if (response && !response.ok) return null;
      const blob = response ? await response.blob() : fileName;
      const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
      const gif = header[0] === 71 && header[1] === 73 && header[2] === 70;
      const png = header[0] === 137 && header[1] === 80 && header[2] === 78 && header[3] === 71;
      const jpeg = header[0] === 255 && header[1] === 216;
      const xbm = header[0] === 35;
      if (!gif && !png && !jpeg && !xbm) return null;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const myImg = gif ? decodeGIF(bytes) : png ? await decodePNG(bytes)
        : jpeg ? await decodeJPEG(bytes) : decodeXBM(bytes);
      for (let y = 0; y < myImg.height; y++) this.progress.setValue(ratio(y, myImg.height));
      this.progress.setValue(0);
      myImg.source = typeof fileName === 'string' ? fileName : fileName.name;
      return myImg;
    } catch { return null; }
  }
  saveImage(myImg, fileName, type) {
    // The entire encoder switch in Rollage.java is commented out: every type writes PPM.
    return myImg.saveAsPPM();
  }
  getMinImageWidth() {
    let min = 1000000;
    for (let i = 0; i < this.myImages.length; i++) if (this.myImages[i].width < min) min = this.myImages[i].width;
    return min;
  }
  getMinImageHeight() {
    let min = 1000000;
    for (let i = 0; i < this.myImages.length; i++) if (this.myImages[i].height < min) min = this.myImages[i].height;
    return min;
  }
}
