// Minimal java.awt.image.BufferedImage replacement (pixel buffer + Java semantics for getRGB/setRGB).
// TYPE_INT_RGB: stores 0x00RRGGBB, getRGB returns 0xFFRRGGBB. TYPE_INT_ARGB: stores ARGB (non-premultiplied).
export const TYPE_INT_RGB = 1;
export const TYPE_INT_ARGB = 2;

export class ArrayIndexOutOfBoundsException extends Error {
  constructor(m) { super(m); this.name = 'ArrayIndexOutOfBoundsException'; }
}
export class IndexOutOfBoundsException extends Error {
  constructor(m) { super(m); this.name = 'IndexOutOfBoundsException'; }
}

export class BufferedImage {
  constructor(w, h, type) {
    if (w <= 0 || h <= 0) throw javaError('IllegalArgumentException', `Width (${w}) and height (${h}) cannot be <= 0`);
    this.width = w; this.height = h; this.type = type;
    this.data = new Int32Array(w * h);
  }
  getWidth() { return this.width; }
  getHeight() { return this.height; }
  getRGB(x, y) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height)
      throw new ArrayIndexOutOfBoundsException('Coordinate out of bounds!');
    const v = this.data[y * this.width + x];
    return this.type === TYPE_INT_RGB ? (v | 0xFF000000) | 0 : v;
  }
  setRGB(x, y, rgb) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height)
      throw new ArrayIndexOutOfBoundsException('Coordinate out of bounds!');
    this.data[y * this.width + x] = this.type === TYPE_INT_RGB ? (rgb & 0xFFFFFF) : rgb | 0;
  }
}

// Java's (int) cast of a double: truncation toward zero, NaN -> 0, saturating.
export function d2i(d) {
  if (d !== d) return 0;
  if (d >= 2147483647) return 2147483647;
  if (d <= -2147483648) return -2147483648;
  return Math.trunc(d) || 0;
}

// ArrayList.get(i)
export function listGet(list, i) {
  if (!Number.isInteger(i) || i < 0 || i >= list.length) throw new IndexOutOfBoundsException('Index: ' + i + ', Size: ' + list.length);
  return list[i];
}

export function idiv(a, b) {
  if (b === 0) throw javaError('ArithmeticException', '/ by zero');
  return Math.trunc(a / b) | 0;
}
export function javaError(name, message = '') {
  const error = new Error(message);
  error.name = name;
  return error;
}
export function imageRequired(img) {
  if (img === null) throw javaError('NullPointerException');
  return img;
}
export function mul8(a, b) {
  const t = a * b + 128;
  return (t + (t >> 8)) >> 8;
}

export function sampleAxis(size, inverse, bilinear) {
  const axis=[];
  const step=BigInt(Math.trunc(inverse*4294967296));
  let position=BigInt(Math.trunc(0.5*inverse*4294967296))-(bilinear?2147483648n:0n);
  for(let i=0;i<size;i++,position+=step) axis.push([Number(position>>32n),Number((position&0xffffffffn)>>24n)]);
  return axis;
}

// Java2D bilinear: inverse pixel centres, clamped edges, eight fractional bits,
// premultiplied samples, one rounded interpolation, SrcOver an initially black RGB destination.
export function scaleBilinear(img, w, h) {
  const result = new BufferedImage(w, h, TYPE_INT_RGB);
  const ys=sampleAxis(h,1/(h/img.height),true), xs=sampleAxis(w,1/(w/img.width),true);
  for (let y = 0; y < h; y++) {
    const [iy,fy]=ys[y];
    const y0 = Math.max(0, Math.min(img.height - 1, iy));
    const y1 = Math.max(0, Math.min(img.height - 1, iy + 1));
    for (let x = 0; x < w; x++) {
      const [ix,fx]=xs[x];
      const x0 = Math.max(0, Math.min(img.width - 1, ix));
      const x1 = Math.max(0, Math.min(img.width - 1, ix + 1));
      const colors = [img.getRGB(x0,y0), img.getRGB(x1,y0), img.getRGB(x0,y1), img.getRGB(x1,y1)];
      let rgb = 0;
      for (const shift of [16, 8, 0]) {
        const c = colors.map(p => mul8((p >>> shift) & 255, p >>> 24));
        const top = (c[0] << 8) + (c[1] - c[0]) * fx;
        const bottom = (c[2] << 8) + (c[3] - c[2]) * fx;
        const v = ((top << 8) + (bottom - top) * fy + 32768) >> 16;
        rgb |= v << shift;
      }
      result.setRGB(x, y, rgb);
    }
  }
  return result;
}

// Only the opaque display surface uses Canvas; algorithm pixels never round-trip through it.
export function drawImage(img, canvas, scale) {
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  if (!img) return;
  // XRender clips the destination at pixel centers, excluding a center
  // exactly on the right or bottom edge of the scaled image.
  const w = Math.min(canvas.width, Math.ceil(img.width * scale - 0.5));
  const h = Math.min(canvas.height, Math.ceil(img.height * scale - 0.5));
  if (w <= 0 || h <= 0) return;
  const image = g.createImageData(w,h);
  // The desktop XRender preview blit uses a 16.16 inverse transform.
  // At an exact source-pixel boundary nearest sampling takes the lower pixel.
  const unit=1<<16,step=Math.floor(unit/scale);
  const previewAxis=length=>Int32Array.from({length},(_,i)=>
    Math.floor((Math.floor((i+0.5)*step)-1)/unit));
  const xs=previewAxis(w),ys=previewAxis(h);
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
    const sx = xs[x], sy = ys[y];
    if (sx >= img.width || sy >= img.height) continue;
    // Swing's scaled preview paints undefined packed BMP entries black.
    const p = img.getRGB(sx,sy), a = img.bmpMirrorBlack === undefined ? p >>> 24 : 255, i=(y*w+x)*4;
    // JPanel background is #eeeeee.
    for (let c=0;c<3;c++) image.data[i+c] = mul8((p >>> (16-8*c))&255,a) + mul8(238,255-a);
    image.data[i+3]=255;
  }
  g.putImageData(image,0,0);
}
