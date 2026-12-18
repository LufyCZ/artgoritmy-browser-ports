import { div } from './numeric.mjs';
// Recovered image class, 00448f98–004499a4. Own opaque BGR bottom-up DIB buffer.
export class EfxImage {
  constructor(width, height, fill = 0) {
    this.width = width; this.height = height;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 0 || height < 0) throw Error('Out of memory');
    this.stride = (width * 3 + 3) & ~3;
    try { this.data = new Uint8Array(this.stride * height + 20); }
    catch { throw Error('Out of memory'); }
    this.data.fill(fill);
  }
  clone() { const out = new EfxImage(this.width, this.height); out.data.set(this.data); return out; }
  get(x, y, c = 0) { return this.read(y * this.stride + x * 3 + c); }
  read(p) {
    if (p < 0 || p >= this.data.length) throw Error('Access violation');
    return this.data[p];
  }
  write(p, value) {
    if (p < 0 || p >= this.data.length) throw Error('Access violation');
    this.data[p] = value & 255;
  }
  copyPixel(source, src, dst) { for (let c = 0; c < 3; c++) this.write(dst + c, source.read(src + c)); }
  crop(x, y, width, height) {
    if (x > this.width || y > this.height) return null;
    width = Math.min(width, this.width - x); height = Math.min(height, this.height - y);
    if (!width || !height) throw Error('Zero size img.');
    const out = new EfxImage(width, height);
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++)
      out.copyPixel(this, (this.height - y - height + j) * this.stride + (x + i) * 3, j * out.stride + i * 3);
    return out;
  }
  paste(source, x, y) {
    const w = Math.min(source.width, this.width - x), h = Math.min(source.height, this.height - y);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++)
      this.copyPixel(source, j * source.stride + i * 3, (this.height - y - h + j) * this.stride + (x + i) * 3);
  }
  rgba() {
    const pixels = new Uint8ClampedArray(this.width * this.height * 4);
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
      const p = (y * this.width + x) * 4, s = (this.height - y - 1) * this.stride + x * 3;
      pixels[p] = this.data[s + 2]; pixels[p + 1] = this.data[s + 1]; pixels[p + 2] = this.data[s]; pixels[p + 3] = 255;
    }
    return pixels;
  }
}
export class BitmapStreamError extends Error {
  constructor(){super('Stream read error');}
}
export function decodeBMP(buffer) {
  const bytes = new Uint8Array(buffer), view = new DataView(buffer);
  const requireBytes=(offset,count)=>{
    if(offset<0||count<0||count>bytes.length-offset)throw new BitmapStreamError();
  };
  // The original reads a 14-byte file header and exactly 40 bytes of
  // BITMAPINFOHEADER. It does not branch on bfType or the declared biSize.
  const palette=54;
  requireBytes(0,palette);
  let start=view.getInt32(10,true);
  const w=view.getInt32(18,true),h=view.getInt32(22,true);
  const depth = view.getUint16(28, true), compression = view.getUint32(30, true);
  if([1,4,8].includes(depth))requireBytes(palette,4*(1<<depth));
  if(depth===16&&compression===3)requireBytes(palette,12);
  const colors=view.getInt32(46,true);
  if(depth===16&&colors>0)start+=colors*4;
  if (w < 1 || h < 1) throw Error('Out of memory');
  // Dispatch is by depth only. In particular BI_RLE4 and BI_RLE8 still
  // read raw packed rows; no Windows decoder expands their opcodes.
  const stride=depth===24?(w*3+3)&~3:(Math.ceil(w*depth/8)+3)&0xfffc;
  if([1,4,8,16,24].includes(depth))requireBytes(start,stride*h);
  const out = new EfxImage(w, h);
  if (depth === 24) { out.data.set(bytes.subarray(start, start + stride * h)); return out; }
  if (depth === 16 && compression !== 3) throw Error('The original reads uninitialized colour masks for this BMP.');
  const masks = depth === 16 ? [view.getUint32(palette + 8, true), view.getUint32(palette + 4, true), view.getUint32(palette, true)] : [];
  // Original palette conversion writes DWORDs at three-byte intervals, including padding pixels.
  for (let y = 0; y < h; y++) {
    let dst = y * out.stride;
    const count = depth === 1 ? stride * 8 : depth === 4 ? stride * 2 : depth === 8 ? stride : depth === 16 ? stride / 2 : 0;
    for (let x = 0; x < count; x++) {
      let value;
      if (depth === 1) value = bytes[start + y * stride + (x >> 3)] & (128 >> (x & 7)) ? 0xffffff : 0;
      if (depth === 4 || depth === 8) {
        const b = bytes[start + y * stride + (depth === 4 ? x >> 1 : x)];
        const index = depth === 8 ? b : x & 1 ? b & 15 : b >> 4;
        value = view.getUint32(palette + index * 4, true);
      }
      if (depth === 16) {
        const word = view.getUint16(start + y * stride + x * 2, true);
        const vals = [(word & masks[0]) << 3, (word & masks[1]) >>> 2, (word & masks[2]) >>> 7];
        for (let c = 0; c < 3; c++) for (let k = 0; k < 4; k++) out.write(dst + c + k, vals[c] >>> (8 * k));
      } else for (let k = 0; k < 4; k++) out.write(dst + k, value >>> (8 * k));
      dst += 3;
    }
  }
  return out;
}
export function encodeBMP(img) {
  const count = img.stride * img.height, out = new Uint8Array(54 + count), v = new DataView(out.buffer);
  out[0] = 66; out[1] = 77; v.setUint32(2, out.length, true); v.setUint32(10, 54, true); v.setUint32(14, 40, true);
  v.setInt32(18, img.width, true); v.setInt32(22, img.height, true); v.setUint16(26, 1, true); v.setUint16(28, 24, true);
  if (img.resolutionBytes) out.set(img.resolutionBytes, 38);
  out.set(img.data.subarray(0, count), 54); return out;
}
export function stretch(img, fx, fy) {
  fx &= 255; fy &= 255;
  const out = new EfxImage(img.width * fx, img.height * fy);
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) out.copyPixel(img, div(y, fy) * img.stride + div(x, fx) * 3, y * out.stride + x * 3);
  return out;
}
export function shrink(img, fx, fy) {
  fx &= 255; fy &= 255;
  const out = new EfxImage(div(img.width, fx), div(img.height, fy));
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) out.copyPixel(img, y * fy * img.stride + x * fx * 3, y * out.stride + x * 3);
  return out;
}
