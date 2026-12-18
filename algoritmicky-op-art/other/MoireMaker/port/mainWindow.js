import { Decimal, czechNumberFormat, int32Parse } from '../../../../_runtime/winforms-decimal.mjs';
import * as maps from './colormaps.js';
import { cvCreateImage, cvCloneImage, cvSet, cvSet2D, cvResize, cvAddWeighted } from './cv.js';

export const colorNames = ['Blue', 'Gold', 'Green', 'Ice', 'Juteblue', 'Jutemap', 'Jutes', 'Mandmap', 'Phong', 'Rose'];
export const functionNames = ['Circle', 'Anticircle', 'X3Y3', 'X4Y4', 'FUN', 'FUN2'];
export const colorMaps = [maps.blues, maps.gold, maps.greens, maps.ice, maps.juteblue, maps.jutemap, maps.jutes, maps.mandmap, maps.phong, maps.rose];
export const parameterNames = ['xMin', 'yMin', 'xMax', 'yMax', 'colorMap', 'function1', 'aditive1', 'multiplicative1', 'multiImage', 'functionTB', 'function2', 'aditive2', 'multiplicative2'];
const bounds = [[-65535,65535], [-65535,65535], [-65535,65535], [-65535,65535], [0,9], [0,5], [-255,255], [-20,20], [0,1], [0,100], [0,5], [-255,255], [-20,20]];
const decimalFields = new Set([6, 7, 11, 12]);
const invalid = 'Not a valid MMR parameters file!';
const outside = 'Value in parameter file outside of allowed range!';

export function loadParams(text, format = czechNumberFormat) {
  // fopen("r") translates CRLF; the C string comparisons stop at a NUL byte.
  text = text.replace(/\r\n/g, '\n').split('\x1a')[0];
  if (text.slice(0, 4) !== 'MMR;') throw new Error(invalid);
  let offset = 4;
  const result = {};
  for (let i = 0; i < parameterNames.length; i++) {
    const end = text.indexOf(';', offset);
    if (end < 0) throw new Error(invalid);
    const part = text.slice(offset, end).split('\0')[0];
    const value = decimalFields.has(i) ? Decimal.parse(part, format) : int32Parse(part, format);
    if (value === null) throw new Error(invalid);
    const [min, max] = bounds[i];
    if (decimalFields.has(i) ? Decimal.cmp(value, Decimal.fromInt(min)) < 0 || Decimal.cmp(value, Decimal.fromInt(max)) > 0 : value < min || value > max) throw new Error(outside);
    result[parameterNames[i]] = value;
    offset = end + 1;
  }
  if (text.slice(offset).split('\0')[0] !== 'MMR') throw new Error(invalid);
  result.multiImage = !!result.multiImage;
  return result;
}
export function saveParams(p, format = czechNumberFormat) {
  const fields = parameterNames.map(name => {
    const value = p[name];
    if (name === 'multiImage') return Number(value);
    if (value instanceof Decimal) return value.toString(format);
    return String(value).replace(/^-/, format.minus);
  });
  return 'MMR;' + fields.join(';') + ';MMR';
}

// MSVC/CLR conv.i4: truncation, with integer indefinite on a nonrepresentable value.
export function int(v) {
  v = Math.trunc(v);
  return !Number.isFinite(v) || v < -2147483648 || v > 2147483647 ? -2147483648 : v === 0 ? 0 : v;
}
export function decimalAsDouble(value) {
  // The CLR divides by a correctly rounded power of ten. V8's Math.pow
  // can return the adjacent value, which affects the next Int32 truncation.
  return Decimal.fromInt(value.m).toDouble() / Number('1e' + value.s);
}
export function circle(x, y) { return x*x + y*y; }
export function anticircle(x, y) { return x*x - y*y; }
export function xyfun(x, y) { return x*x + 1.5*x*y + y*y; }
export function xyfun2(x, y) { return x*x*x + y*y*x; }
export function x3y3(x, y) { return x*x*x + y*y*y; }
export function x4y4(x, y) { return x*x*x*x + y*y*y*y; }
const functions = [circle, anticircle, x3y3, x4y4, xyfun, xyfun2];

export class mainWindow {
  constructor() {
    this.parameters = loadParams('MMR;-100;-100;100;100;0;0;0;1;0;0;0;0;1;MMR');
    this.mainImage = cvCreateImage({width:1200, height:1200});
    cvSet(this.mainImage, [255,255,255]);
    this.firstImage = cvCloneImage(this.mainImage);
    this.secondImage = cvCloneImage(this.mainImage);
    this.previewImage = cvCreateImage({width:300, height:300});
    cvSet(this.previewImage, [255,255,255]);
    this.firstpImage = cvCloneImage(this.previewImage);
    this.secondpImage = cvCloneImage(this.previewImage);
    this.previewMode = false;
    this.stopRender = false;
    this.renderRunning = false;
    this.actualPixel = [0,0,0];
  }
  setActualPixel(value, colorIndex) {
    const map = colorMaps[colorIndex] || colorMaps[0];
    this.actualPixel[0] = map[value*3+2];
    this.actualPixel[1] = map[value*3+1];
    this.actualPixel[2] = map[value*3];
  }
  *computePattern() {
    const p = {...this.parameters};
    let y1 = this.parameters.yMin;
    const actualImage = this.previewMode ? this.previewImage : this.mainImage;
    const actualFirst = this.previewMode ? this.firstpImage : this.firstImage;
    const actualSecond = this.previewMode ? this.secondpImage : this.secondImage;
    if (this.previewMode) cvResize(this.mainImage, this.previewImage);
    const a1 = decimalAsDouble(p.aditive1), m1 = decimalAsDouble(p.multiplicative1);
    const a2 = decimalAsDouble(p.aditive2), m2 = decimalAsDouble(p.multiplicative2);
    for (let i = 0; i < actualImage.height; i++) {
      if (this.stopRender) break;
      let x1 = this.parameters.xMin;
      for (let j = 0; j < actualImage.width; j++) {
        x1 += (this.parameters.xMax-this.parameters.xMin)/actualImage.width;
        let pixelValue = int(functions[p.function1](x1, y1));
        pixelValue = int(pixelValue+a1);
        pixelValue = int(pixelValue*m1);
        pixelValue &= 0xff;
        this.setActualPixel(pixelValue, p.colorMap);
        if (!p.multiImage) {
          cvSet2D(actualImage, j, i, this.actualPixel);
          continue;
        }
        cvSet2D(actualFirst, j, i, this.actualPixel);
        pixelValue = int(functions[p.function2](x1, y1));
        pixelValue = int(pixelValue+a2);
        pixelValue = int(pixelValue*m2);
        pixelValue &= 0xff;
        this.setActualPixel(pixelValue, p.colorMap);
        cvSet2D(actualSecond, j, i, this.actualPixel);
      }
      const alpha = p.functionTB/100;
      // After the first whole-image blend only column i changes, including on a stopped render.
      if (p.multiImage) cvAddWeighted(actualFirst, 1-alpha, actualSecond, alpha, 0, actualImage, i === 0 ? undefined : i, i+1);
      yield Math.trunc(100*i/actualImage.height);
      y1 += (this.parameters.yMax-this.parameters.yMin)/actualImage.height;
    }
    this.stopRender = false;
    this.renderRunning = false;
  }
}
