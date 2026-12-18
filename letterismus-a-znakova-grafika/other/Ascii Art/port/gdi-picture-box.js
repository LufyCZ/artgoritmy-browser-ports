// The 64-bit WinForms PictureBox uses the screen GDI+ defaults. The bitmap
// remains straight BGRA for processing. Only the displayed surface is composited.
const bits = new Uint32Array(1);
const single = new Float32Array(bits.buffer);
function down(value) {
  single[0] = value;
  if (single[0] > value) bits[0] += single[0] > 0 ? -1 : 1;
  return single[0];
}
const div255 = value => Math.floor((value + 127) / 255);

// GDI+ builds the transform from destination points with directed Single
// rounding, then inverts it. Cancellation can leave non-zero off-axis terms.
function inverseTransform(sw, sh, dw, dh, left, top) {
  const ew = down(down(dw / sw) * sw), eh = down(down(dh / sh) * sh);
  const x = down(left + dw - ew), y = down(top + dh - eh);
  const right = down(x + ew), bottom = down(y + eh);
  const area = down(sw * sh), inverseArea = down(1 / area);
  const a = down(down(down(-sh * x) + down(sh * right)) * inverseArea);
  const b = down(down(down(-sh * y) + down(sh * y)) * inverseArea);
  const c = down(down(down(-sw * x) + down(sw * x)) * inverseArea);
  const d = down(down(down(-sw * y) + down(sw * bottom)) * inverseArea);
  const tx = down(down(area * x) * inverseArea), ty = down(down(area * y) * inverseArea);
  const inverseDet = down(1 / down(down(a * d) - down(b * c)));
  return [
    down(d * inverseDet), down(-b * inverseDet), down(-c * inverseDet), down(a * inverseDet),
    down(down(down(ty * c) - down(tx * d)) * inverseDet),
    down(down(down(tx * b) - down(ty * a)) * inverseDet),
  ];
}

const bilinearUnit = 2048;
function bilinear(source, sw, sh, dw, dh, left, top, put) {
  const [a, b, c, d, tx, ty] = inverseTransform(sw, sh, dw, dh, left, top);
  const offset = (x, y) => x >= 0 && x < sw && y >= 0 && y < sh ? (y * sw + x) * 4 : -4;
  const fraction = (value, whole) => Math.floor(down(down(down(value - whole) * bilinearUnit) + .5));
  const result = new Uint8Array(4);
  for (let y = top; y < top + dh; y++) {
    const rowX = down(c * y), rowY = down(d * y);
    const at = (col, row, shift, x) => down(down(down(col * x) + row) + shift);
    let u = at(a, rowX, tx, left), v = at(b, rowY, ty, left);
    const stepX = down(down(at(a, rowX, tx, left + dw) - u) / dw);
    const stepY = down(down(at(b, rowY, ty, left + dw) - v) / dw);
    for (let x = left; x < left + dw; x++) {
      const ix = Math.floor(u), iy = Math.floor(v);
      const fx = fraction(u, ix), fy = fraction(v, iy);
      const p00 = offset(ix, iy), p10 = offset(ix + 1, iy);
      const p01 = offset(ix, iy + 1), p11 = offset(ix + 1, iy + 1);
      const w00 = (bilinearUnit - fx) * (bilinearUnit - fy);
      const w10 = fx * (bilinearUnit - fy);
      const w01 = (bilinearUnit - fx) * fy, w11 = fx * fy;
      for (let k = 0; k < 4; k++) {
        const sum = (source[p00 + k] ?? 0) * w00 + (source[p10 + k] ?? 0) * w10
          + (source[p01 + k] ?? 0) * w01 + (source[p11 + k] ?? 0) * w11;
        result[k] = (sum + 2 ** 21) >> 22;
      }
      put(x, y, result, 0);
      u = down(u + stepX);
      v = down(v + stepY);
    }
  }
}

const areaUnit = 65536;
function areaAxis(size, target) {
  const step = Math.floor(size * areaUnit / target), inverse = Math.floor(target * areaUnit / size);
  const average = sum => Math.floor((sum * inverse + 2 ** 31) / 2 ** 32);
  const taps = Array.from({length: target}, (_, i) => {
    const start = i * step, end = start + step, first = Math.floor(start / areaUnit);
    const weights = Array.from({length: Math.ceil(end / areaUnit) - first}, (_, j) =>
      Math.min(end, (first + j + 1) * areaUnit) - Math.max(start, (first + j) * areaUnit));
    return {first, weights};
  });
  return {average, taps};
}
function area(source, sw, sh, dw, dh, left, top, put) {
  // GDI+ quantizes to a byte at each step of the separable 16.16 box filter.
  const horizontal = areaAxis(sw, dw), vertical = areaAxis(sh, dh);
  const temp = new Uint8Array(dw * sh * 4), result = new Uint8Array(4);
  for (let y = 0; y < sh; y++) for (let x = 0; x < dw; x++) {
    const {first, weights} = horizontal.taps[x];
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let j = 0; j < weights.length; j++) sum += source[(y * sw + first + j) * 4 + c] * weights[j];
      temp[(y * dw + x) * 4 + c] = horizontal.average(sum);
    }
  }
  for (let y = 0; y < dh; y++) {
    const {first, weights} = vertical.taps[y];
    for (let x = 0; x < dw; x++) {
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        for (let j = 0; j < weights.length; j++) sum += temp[((first + j) * dw + x) * 4 + c] * weights[j];
        result[c] = vertical.average(sum);
      }
      put(left + x, top + y, result, 0);
    }
  }
}

export function pictureBoxPixels(data, sw, sh, width, height, background) {
  const surface = new Uint8Array(width * height * 4);
  const [blue, green, red] = background;
  for (let i = 0; i < surface.length; i += 4) {
    surface[i] = blue; surface[i + 1] = green; surface[i + 2] = red; surface[i + 3] = 255;
  }
  // PictureBoxSizeMode.Zoom computes this rectangle in Single, independently
  // of the directed rounding used later by GDI+.
  const f = Math.fround;
  const ratio = Math.min(f(width / sw), f(height / sh));
  const dw = Math.trunc(f(sw * ratio)), dh = Math.trunc(f(sh * ratio));
  if (dw === 0 || dh === 0) return surface;
  const left = Math.trunc((width - dw) / 2), top = Math.trunc((height - dh) / 2);
  const premultiplied = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    premultiplied[i] = div255(data[i] * a);
    premultiplied[i + 1] = div255(data[i + 1] * a);
    premultiplied[i + 2] = div255(data[i + 2] * a);
    premultiplied[i + 3] = a;
  }
  const put = (x, y, pixels, i) => {
    const k = (y * width + x) * 4, remainder = 255 - pixels[i + 3];
    surface[k] = pixels[i] + div255(blue * remainder);
    surface[k + 1] = pixels[i + 1] + div255(green * remainder);
    surface[k + 2] = pixels[i + 2] + div255(red * remainder);
  };
  if (dw === sw && dh === sh) {
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) put(left + x, top + y, premultiplied, (y * sw + x) * 4);
  } else {
    const filter = Math.max(sw, sh) >= 420 && dw <= sw && dh <= sh ? area : bilinear;
    filter(premultiplied, sw, sh, dw, dh, left, top, put);
  }
  return surface;
}
