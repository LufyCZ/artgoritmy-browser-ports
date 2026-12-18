// Fixed-point bilinear sampling translated from Anti-Grain Geometry 2.4,
// as used by matplotlib 1.3.1's non-resampling _image.resize branch.
// Copyright (C) 2002-2005 Maxim Shemanarev (http://www.antigrain.com)
// Permission to copy, use, modify, sell and distribute this software is
// granted provided this copyright notice appears in all copies.
// This software is provided "as is" without express or implied warranty,
// and with no claim as to its suitability for any purpose.
const iround = n => Math.trunc(n + (n < 0 ? -0.5 : 0.5));
const phase = p => Math.min(255, (p & 255) + 1);
const weight = (x, y) => (x*y+2)>>2;

function reflect(index, size) {
  const doubled = size * 2;
  const n = (index % doubled + doubled) % doubled;
  return n < size ? n : doubled - n - 1;
}

// AGG advances the span's quantized first and last samples with a forward
// DDA, not an independent float calculation and rounding at every pixel.
export function spanX(first, last, length) {
  const samples = new Int32Array(length);
  let increment = Math.trunc((last - first) / length);
  let remainder = (last - first) % length;
  if (remainder <= 0) { remainder += length; increment--; }
  let carry = remainder - length, current = first;
  for (let x = 0; x < length; x++) {
    samples[x] = current;
    current += increment;
    carry += remainder;
    if (carry > 0) { carry -= length; current++; }
  }
  return samples;
}

function sourcePair(p, n) {
  const i = p >> 8;
  return [reflect(i, n), reflect(i+1, n)];
}

export function paintAggImage(out, pixels, width, height, box, clip, transparent=false, flipY=false) {
  // Matplotlib 1.3.1 makes the intermediate image from rounded edges,
  // inclusive. The renderer then attaches its lower-left corner and clips.
  const w = out.width, h = out.height;
  const left = iround(clip.left), right = iround(clip.left + clip.width);
  const bottom = iround(h - clip.top - clip.height), top = iround(h - clip.top);
  const displayW = right - left + 1, displayH = top - bottom + 1;
  if (displayW <= 0 || displayH <= 0) return;
  const originY = transparent ? 0 : h - bottom - displayH;
  const scaleW = displayW*(box.width/clip.width), scaleH = displayH*(box.height/clip.height);
  const tx = (box.left-clip.left)*displayW/clip.width;
  const ty = ((clip.top-box.top)+(clip.height-box.height))*displayH/clip.height;
  if (!(scaleW > 0 && scaleH > 0)) return;

  // AGG quantizes the transformed rectangle to 8-bit subpixel vertices
  // before scan conversion. The negative signed area of its left edge
  // rounds a corner's absolute coverage upward.
  const subpixel = 256;
  const x0Edge = iround(tx*subpixel), x1Edge = iround((tx+scaleW)*subpixel);
  const y0Edge = iround(ty*subpixel), y1Edge = iround((ty+scaleH)*subpixel);
  const spanCoverage = (i,lo,hi) => Math.max(0,Math.min((i+1)*subpixel,hi)-Math.max(i*subpixel,lo));
  const xStart = Math.max(0,Math.floor(x0Edge/subpixel)), xEnd = Math.min(displayW,Math.ceil(x1Edge/subpixel));
  if (xStart >= xEnd) return;
  const a = scaleW/width, d = (flipY?-scaleH:scaleH)/height, det = 1/(a*d);
  const invX = d*det, invY = a*det;
  const matrixY = flipY ? ty+scaleH : ty;
  const mapX = x => iround(((x+0.5)*invX-tx*invX)*256);
  const span = spanX(mapX(xStart), mapX(xEnd), xEnd-xStart);
  const xData = Array.from(span, (n,i) => {
    const p = n-128, [x0,x1] = sourcePair(p,width), f = phase(p);
    const x = xStart+i;
    return {x0:x0*4,x1:x1*4,fx:f,cov:spanCoverage(x,x0Edge,x1Edge)};
  });
  const firstY = transparent ? 0 : Math.max(0, originY, iround(clip.top));
  const lastY = transparent ? Math.min(h-1, displayH-1) : Math.min(h-1, originY+displayH-1, h-bottom);
  for (let y = firstY; y <= lastY; y++) {
    const imageY = displayH - 1 - (y-originY);
    const yCov = spanCoverage(imageY,y0Edge,y1Edge);
    if (!yCov) continue;
    const yf = iround(((imageY+0.5)*invY - matrixY*invY)*256)-128;
    const fy = phase(yf), [ya,yb] = sourcePair(yf,height);
    const y0 = (height-1-ya)*width*4, y1 = (height-1-yb)*width*4;
    for (let i = 0; i < xData.length; i++) {
      const px = left+xStart+i;
      if (px < 0 || px >= w || px > right) continue;
      const {x0,x1,fx,cov} = xData[i];
      const p00 = y0+x0,p01 = y0+x1,p10 = y1+x0,p11 = y1+x1;
      const w00 = weight(256-fx,256-fy), w01 = weight(fx,256-fy);
      const w10 = weight(256-fx,fy), w11 = weight(fx,fy);
      const sample = c => (8192+w00*pixels[p00+c]+w01*pixels[p01+c]+w10*pixels[p10+c]+w11*pixels[p11+c])>>14;
      const alpha = Math.min(255,sample(3));
      const coverage = Math.min(255,(cov*yCov+255)>>8);
      const covered = alpha*(coverage+1)>>8;
      if (!covered) continue;
      const at = (y*w+px)*4;
      for (let c = 0; c < 3; c++) {
        const value = Math.min(alpha,sample(c));
        out.data[at+c] = transparent ? Math.round(value*255/alpha) : covered === 255 ? value : Math.floor(
          ((value*256-65025)*covered+65025*256) / ((covered+255)*256-covered*255));
      }
      out.data[at+3] = transparent ? covered : 255;
    }
  }
}
