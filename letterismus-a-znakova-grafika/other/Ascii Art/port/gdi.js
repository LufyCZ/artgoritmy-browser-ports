import { pictureBoxPixels } from './gdi-picture-box.js';

// Small emulation layer for the .NET / GDI+ primitives used by the original (System.Drawing, System, System.Windows.Forms).
export const f32 = Math.fround;

// C# unchecked (int) cast of a double (x86/x64: cvttsd2si -> 0x80000000 for NaN / out of range)
export function cInt(x) {
  if (x !== x || x >= 2147483648 || x <= -2147483649) return -2147483648;
  return Math.trunc(x) | 0;
}

// System.Drawing.Color (only what is used). 'named' models Color.Black/White/Gray (known colors) vs Color.FromArgb(...)
export class Color {
  constructor(r, g, b, named = null) { this.R = r; this.G = g; this.B = b; this.named = named; }
  static FromArgb(a, r, g, b) {
    for (const [name, value] of Object.entries({alpha: a, red: r, green: g, blue: b})) {
      if (value < 0 || value > 255) throw new Error(`Value of '${value}' is not valid for '${name}'. '${name}' should be greater than or equal to 0 and less than or equal to 255.`);
    }
    return new Color(r, g, b, null);
  }
  static get Black() { return new Color(0, 0, 0, 'Black'); }
  static get White() { return new Color(255, 255, 255, 'White'); }
  static get Gray() { return new Color(128, 128, 128, 'Gray'); }
  // Color == Color compares name/known state too: Color.FromArgb(0,0,0) != Color.Black
  static eq(a, b) { return a.R === b.R && a.G === b.G && a.B === b.B && a.named === b.named; }
  css() { return `rgb(${this.R},${this.G},${this.B})`; }
}

// System.Random (.NET Framework, Knuth subtractive generator)
export class Random {
  constructor(seed) {
    if (seed === undefined) seed = Math.trunc(performance.now()) | 0; // Browser monotonic timer replaces Environment.TickCount.
    const MBIG = 2147483647, MSEED = 161803398;
    this.SeedArray = new Int32Array(56);
    let subtraction = (seed === -2147483648) ? 2147483647 : Math.abs(seed);
    let mj = MSEED - subtraction;
    this.SeedArray[55] = mj;
    let mk = 1, ii;
    for (let i = 1; i < 55; i++) {
      ii = (21 * i) % 55;
      this.SeedArray[ii] = mk;
      mk = (mj - mk) | 0;
      if (mk < 0) mk += MBIG;
      mj = this.SeedArray[ii];
    }
    for (let k = 1; k < 5; k++) {
      for (let i = 1; i < 56; i++) {
        this.SeedArray[i] -= this.SeedArray[1 + (i + 30) % 55];
        if (this.SeedArray[i] < 0) this.SeedArray[i] += MBIG;
      }
    }
    this.inext = 0; this.inextp = 21;
  }
  InternalSample() {
    const MBIG = 2147483647;
    let locINext = this.inext, locINextp = this.inextp;
    if (++locINext >= 56) locINext = 1;
    if (++locINextp >= 56) locINextp = 1;
    let retVal = (this.SeedArray[locINext] - this.SeedArray[locINextp]) | 0;
    if (retVal === MBIG) retVal--;
    if (retVal < 0) retVal += MBIG;
    this.SeedArray[locINext] = retVal;
    this.inext = locINext; this.inextp = locINextp;
    return retVal;
  }
  Sample() { return this.InternalSample() * (1.0 / 2147483647); }
  Next(min, max) {
    if (min > max) throw new Error("'minValue' cannot be greater than maxValue.");
    const range = max - min; // <= int.MaxValue here
    return Math.trunc(this.Sample() * range) + min;
  }
}

// System.Drawing.Drawing2D.Matrix (float elements), GDI+ MatrixOrderPrepend semantic
export class Matrix {
  constructor() { this.m11 = 1; this.m12 = 0; this.m21 = 0; this.m22 = 1; this.dx = 0; this.dy = 0; }
  Translate(tx, ty) {
    this.dx = f32(f32(f32(tx * this.m11) + f32(ty * this.m21)) + this.dx);
    this.dy = f32(f32(f32(tx * this.m12) + f32(ty * this.m22)) + this.dy);
  }
  Rotate(angle) {
    const rad = angle * Math.PI / 180;
    const c = f32(Math.cos(rad)), s = f32(Math.sin(rad));
    const a11 = f32(f32(c * this.m11) + f32(s * this.m21));
    const a12 = f32(f32(c * this.m12) + f32(s * this.m22));
    const a21 = f32(f32(-s * this.m11) + f32(c * this.m21));
    const a22 = f32(f32(-s * this.m12) + f32(c * this.m22));
    this.m11 = a11; this.m12 = a12; this.m21 = a21; this.m22 = a22;
  }
}

// ---- .NET string / conversion helpers with the original exception messages ----
export class ArgumentOutOfRangeException extends Error {}
export class FormatException extends Error {}
export class OverflowException extends Error {}

export function IndexOf(s, sub) { return s.indexOf(sub); }
export function Substring(s, startIndex, length) {
  if (length === undefined) length = s.length - startIndex;
  if (startIndex < 0) throw new ArgumentOutOfRangeException("StartIndex cannot be less than zero.\r\nParameter name: startIndex");
  if (startIndex > s.length) throw new ArgumentOutOfRangeException("startIndex cannot be larger than length of string.\r\nParameter name: startIndex");
  if (length < 0) throw new ArgumentOutOfRangeException("Length cannot be less than zero.\r\nParameter name: length");
  if (startIndex > s.length - length) throw new ArgumentOutOfRangeException("Index and length must refer to a location within the string.\r\nParameter name: length");
  return s.substr(startIndex, length);
}
// Convert.ToInt32(string)
export function ConvertToInt32(s) {
  if (s === null) return 0;
  const m = /^[ \t\n\v\f\r]*([+-]?)([0-9]+)[ \t\n\v\f\r]*$/.exec(s);
  if (!m) throw new FormatException("Input string was not in a correct format.");
  const v = Number((m[1] === '-' ? '-' : '') + m[2]);
  if (v > 2147483647 || v < -2147483648) throw new OverflowException("Value was either too large or too small for an Int32.");
  return v;
}

// ---- System.Drawing.Bitmap (BGRA, 32bppArgb, non-premultiplied) ----
export class Bitmap {
  constructor(w, h, data) {
    this._w = w; this._h = h;
    this.data = data || new Uint8Array(w * h * 4); // new Bitmap(w,h): transparent black
    this.disposed = false;
  }
  _check() { if (this.disposed) throw new Error("Parameter is not valid."); }
  get Width() { this._check(); return this._w; }
  get Height() { this._check(); return this._h; }
  // new Bitmap(Image)
  static Copy(img) { img._check(); return new Bitmap(img._w, img._h, img.data.slice()); }
  Dispose() { this.disposed = true; }
  toCanvas() {
    this._check();
    const c = document.createElement('canvas'); c.width = this._w; c.height = this._h;
    const id = new ImageData(this._w, this._h); const d = id.data, s = this.data;
    for (let k = 0; k < s.length; k += 4) { d[k] = s[k + 2]; d[k + 1] = s[k + 1]; d[k + 2] = s[k]; d[k + 3] = s[k + 3]; }
    c.getContext('2d').putImageData(id, 0, 0);
    return c;
  }
  static fromImageData(id) {
    const s = id.data, b = new Uint8Array(s.length);
    for (let k = 0; k < s.length; k += 4) { b[k] = s[k + 2]; b[k + 1] = s[k + 1]; b[k + 2] = s[k]; b[k + 3] = s[k + 3]; }
    return new Bitmap(id.width, id.height, b);
  }
  static async fromBlob(blob) {
    if (typeof ImageDecoder !== 'undefined' && await ImageDecoder.isTypeSupported(blob.type)) {
      let decoder, frame;
      try {
        decoder = new ImageDecoder({data: await blob.arrayBuffer(), type: blob.type, colorSpaceConversion: 'none', preferAnimation: false});
        frame = (await decoder.decode({frameIndex: 0})).image;
        const options = {format: 'RGBA'}, bytes = new Uint8Array(frame.allocationSize(options));
        const layout = await frame.copyTo(bytes, options), width = frame.codedWidth, height = frame.codedHeight;
        const rgba = new Uint8Array(width * height * 4);
        for (let y = 0; y < height; y++) rgba.set(bytes.subarray(layout[0].offset + y * layout[0].stride, layout[0].offset + y * layout[0].stride + width * 4), y * width * 4);
        return Bitmap.fromImageData({width, height, data: rgba});
      } catch {
        // Older browsers lack RGBA copyTo; their image decoder is reached through Canvas below.
      } finally { frame?.close(); decoder?.close(); }
    }
    let ib;
    try { ib = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'none' }); }
    catch (e) { throw new Error("Parameter is not valid."); }
    const c = document.createElement('canvas'); c.width = ib.width; c.height = ib.height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(ib, 0, 0);
    const result = Bitmap.fromImageData(ctx.getImageData(0, 0, c.width, c.height));
    ib.close(); return result;
  }
}

// ---- System.Drawing.Font ----
export const FontStyle = { Regular: 0, Bold: 1, Italic: 2, Underline: 4, Strikeout: 8 };
const KNOWN = ['Arial', 'Arial Black', 'Arial Narrow', 'Book Antiqua', 'Calibri', 'Cambria', 'Candara', 'Century Gothic', 'Comic Sans MS', 'Consolas', 'Constantia', 'Corbel', 'Courier New', 'Franklin Gothic Medium', 'Garamond', 'Georgia', 'Impact', 'Lucida Console', 'Lucida Sans Unicode', 'Microsoft Sans Serif', 'Palatino Linotype', 'Segoe UI', 'Symbol', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana', 'Webdings', 'Wingdings'];
export const FontFamilies = KNOWN;
const MONO = /courier|consolas|lucida console/i, SERIF = /times|georgia|garamond|palatino|book antiqua|cambria|constantia|century(?! gothic)/i;
export class Font {
  // new Font(name, size[, style]) ; unknown family -> generic sans serif (Microsoft Sans Serif) like GDI+
  constructor(name, size, style = 0) {
    const f = KNOWN.find(k => k.toLowerCase() === String(name).toLowerCase());
    this.FontFamilyName = f || 'Microsoft Sans Serif';
    if (!Number.isFinite(size) || size <= 0) throw new Error('Value of ‘emSize’ must be greater than 0.');
    this.Size = f32(size); this.Style = style;
  }
  FontFamilyToString() { return '[FontFamily: Name=' + this.FontFamilyName + ']'; }
  css(emPx) {
    const n = this.FontFamilyName;
    const gen = MONO.test(n) ? 'monospace' : SERIF.test(n) ? 'serif' : 'sans-serif';
    return `${this.Style & 2 ? 'italic ' : ''}${this.Style & 1 ? 'bold ' : ''}${emPx}px "${n}", ${n === 'Microsoft Sans Serif' ? 'Arial, ' : ''}${gen}`;
  }
}

// Graphics is used only for DrawString and the final self DrawImage, never for pixel math.
export class Graphics {
  constructor(bitmap) {
    this.canvas = bitmap.toCanvas(); this.ctx = this.canvas.getContext('2d');
    this.Transform = new Matrix();
  }
  TranslateTransform(x, y) { this.Transform.Translate(x, y); }
  RotateTransform(angle) { this.Transform.Rotate(angle); }
  apply() {
    const m = this.Transform;
    this.ctx.setTransform(m.m11, m.m12, m.m21, m.m22, m.dx, m.dy);
  }
  DrawString(text, font, color, x, y) {
    this.apply(); const ctx = this.ctx, em = f32(font.Size * 96 / 72);
    ctx.font = font.css(em); ctx.textBaseline = 'top'; ctx.fillStyle = color.css();
    // GDI+ GenericDefault has an em/6 side bearing; font rasterization is host dependent.
    const left = x + em / 6;
    ctx.fillText(text, left, y);
    if (font.Style & 12) {
      const width = ctx.measureText(text).width;
      if (font.Style & 4) ctx.fillRect(left, y + em, width, Math.max(1, em / 14));
      if (font.Style & 8) ctx.fillRect(left, y + em / 2, width, Math.max(1, em / 14));
    }
  }
  DrawImageSelf() {
    this.apply(); const copy = document.createElement('canvas');
    copy.width = this.canvas.width; copy.height = this.canvas.height;
    copy.getContext('2d').drawImage(this.canvas, 0, 0);
    this.ctx.drawImage(copy, 0, 0);
  }
  bitmap() { return Bitmap.fromImageData(this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height)); }
}

export function zoomBitmap(bitmap, width, height, background = new Color(171, 171, 171)) {
  return new Bitmap(width, height, pictureBoxPixels(bitmap.data, bitmap.Width, bitmap.Height,
    width, height, [background.B, background.G, background.R]));
}
