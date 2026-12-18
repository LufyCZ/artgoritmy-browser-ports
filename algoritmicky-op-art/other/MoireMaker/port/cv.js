// Minimal reimplementation of the OpenCV 2.0 (cxcore/cv/highgui) calls used by MoireMaker:
// IplImage (8U, 3 channels, BGR), cvCreateImage, cvSet, cvCloneImage, cvSet2D, cvResize (INTER_LINEAR),
// cvAddWeighted, cvSaveImage (.bmp).

// cvRound: round half to even (x87 fistp / SSE2 cvtsd2si default rounding mode)
export function cvRound(v) {
  const f = Math.floor(v), d = v - f;
  const r = d < 0.5 ? f : d > 0.5 ? f + 1 : (f % 2 === 0) ? f : f + 1;
  return !Number.isFinite(r) || r < -2147483648 || r > 2147483647 ? -2147483648 : r === 0 ? 0 : r;
}
// saturate_cast<uchar>
export function saturate_cast_uchar(v) {
  const r = cvRound(v);
  return r > 255 ? 255 : (r < 0 ? 0 : r);
}

export class IplImage {
  constructor(width, height) {
    this.width = width; this.height = height;
    this.widthStep = (width * 3 + 3) & ~3;   // IPL 4-byte row alignment (cvCreateImage default)
    this.imageData = new Uint8Array(this.widthStep * height);
  }
}
export function cvSize(w, h) { return { width: w, height: h }; }
export function cvCreateImage(size) { return new IplImage(size.width, size.height); }
export function cvCloneImage(src) {
  const d = new IplImage(src.width, src.height);
  d.imageData.set(src.imageData);
  return d;
}
// cvSet(img, scalar): scalar = [b,g,r,a]
export function cvSet(img, s) {
  const b = saturate_cast_uchar(s[0]), g = saturate_cast_uchar(s[1]), r = saturate_cast_uchar(s[2]);
  for (let y = 0; y < img.height; y++) {
    let p = y * img.widthStep;
    for (let x = 0; x < img.width; x++, p += 3) { img.imageData[p] = b; img.imageData[p + 1] = g; img.imageData[p + 2] = r; }
  }
}
// cvSet2D(arr, idx0 = row, idx1 = col, value)
export function cvSet2D(img, idx0, idx1, s) {
  if (idx0 < 0 || idx0 >= img.height || idx1 < 0 || idx1 >= img.width) throw new Error('OpenCV: One of arguments\' values is out of range (index is out of range) in cvSet2D');
  const p = idx0 * img.widthStep + idx1 * 3;
  img.imageData[p] = saturate_cast_uchar(s[0]);
  img.imageData[p + 1] = saturate_cast_uchar(s[1]);
  img.imageData[p + 2] = saturate_cast_uchar(s[2]);
}

// OpenCV 2.0's large 8U-image path uses two 14-bit lookup tables, not float arithmetic.
// Verified by reading cxcore200.dll's cvAddWeighted worker (RVA 0x2790); never executed.
export function cvAddWeighted(src1, alpha, src2, beta, gamma, dst, x0, x1) {
  if (x0 === undefined) { x0 = 0; x1 = dst.width; }
  const fast = dst.width*dst.height*3 > 256 && Math.abs(alpha) <= 256 && Math.abs(beta) <= 256 && Math.abs(gamma) <= 65536;
  const t1 = new Int32Array(256), t2 = new Int32Array(256);
  if (fast) {
    for (let i = 0; i < 256; i++) {
      t1[i] = cvRound(i*alpha*16384);
      t2[i] = cvRound(i*beta*16384 + gamma*16384 + 8192);
    }
  }
  const a = Math.fround(alpha), b = Math.fround(beta), g = Math.fround(gamma);
  for (let y = 0; y < dst.height; y++) {
    const offset = y*dst.widthStep;
    for (let p = offset+x0*3; p < offset+x1*3; p++) {
      const v = fast ? (t1[src1.imageData[p]]+t2[src2.imageData[p]]) >> 14 : cvRound(Math.fround(src1.imageData[p]*a+src2.imageData[p]*b+g));
      dst.imageData[p] = Math.max(0, Math.min(255, v));
    }
  }
}

// The sole cvResize call is 1200×1200 → 300×300, CV_INTER_LINEAR, 8U BGR.
// Its 11-bit coefficients are exactly 1024/1024 on both axes; CV_DESCALE rounds halves up.
export function cvResize(src, dst) {
  if (src.width !== dst.width*4 || src.height !== dst.height*4) throw new Error('cvResize: MoireMaker uses a 4:1 image size');
  for (let y = 0; y < dst.height; y++) {
    for (let x = 0; x < dst.width; x++) {
      const s = (y*4+1)*src.widthStep+(x*4+1)*3, d = y*dst.widthStep+x*3;
      for (let c = 0; c < 3; c++) {
        dst.imageData[d+c] = (src.imageData[s+c]+src.imageData[s+c+3]+src.imageData[s+c+src.widthStep]+src.imageData[s+c+src.widthStep+3]+2) >> 2;
      }
    }
  }
}

// cvSaveImage(file.bmp, img): OpenCV BmpEncoder, 24-bit bottom-up, 54-byte header, rows padded to 4 bytes
export function encodeBMP(img) {
  const w = img.width, h = img.height, step = (w * 3 + 3) & ~3;
  const buf = new Uint8Array(54 + step * h);
  const dv = new DataView(buf.buffer);
  buf[0] = 0x42; buf[1] = 0x4D;
  dv.setUint32(2, buf.length, true); dv.setUint32(6, 0, true); dv.setUint32(10, 54, true);
  dv.setUint32(14, 40, true); dv.setInt32(18, w, true); dv.setInt32(22, h, true);
  dv.setUint16(26, 1, true); dv.setUint16(28, 24, true);
  // compression, image size, ppm x/y, colours used/important: all 0 (as written by OpenCV 2.0)
  for (let y = 0; y < h; y++) {
    const src = (h - 1 - y) * img.widthStep, dst = 54 + y * step;
    buf.set(img.imageData.subarray(src, src + w * 3), dst);
  }
  return buf;
}
