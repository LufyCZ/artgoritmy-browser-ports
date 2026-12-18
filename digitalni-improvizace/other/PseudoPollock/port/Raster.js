import { stroke } from './3rdparty/java2d/stroker.mjs';

import { pathRaster as api } from '../../../../_runtime/java2d-path.mjs';

// RGBA bytes in WebAssembly's little-endian memory.
const packed = color => (color.getAlpha() << 24) | (color.getBlue() << 16) | (color.getGreen() << 8) | color.getRed();
const mul8 = (v, a) => ((v * a + 128) * 257) >> 16;
function backgroundPixel(color) {
  const a = color.getAlpha();
  if (a === 255) return packed(color);
  const under = mul8(102, 255 - a); // The opaque dark gray Swing desk under a translucent canvas.
  return 0xff000000 | (under + mul8(color.getBlue(), a)) << 16 |
    (under + mul8(color.getGreen(), a)) << 8 | (under + mul8(color.getRed(), a));
}

export class Raster {
  constructor(width, height, color, x = 0, y = 0) {
    this.width = width;
    this.height = height;
    this.x = x; this.y = y;
    this.byteLength = width * height * 4;
    if (!Number.isInteger(this.byteLength) || this.byteLength < 0 || this.byteLength > 0x7fffffff)
      throw new RangeError('Canvas is too large');
    this.pointer = api.malloc(this.byteLength);
    if (!this.pointer) throw new Error('Unable to allocate canvas pixels');
    new Uint32Array(api.memory.buffer, this.pointer, this.byteLength / 4).fill(backgroundPixel(color));
  }
  get pixels() {
    return new Uint8Array(api.memory.buffer, this.pointer, this.byteLength);
  }
  dispose() {
    api.free(this.pointer);
    this.pointer = 0;
    this.byteLength = 0;
  }
  fillPath(color, emit) {
    const ptr = api.begin_wide(this.pointer, this.width, this.height, packed(color));
    if (!ptr) throw new Error('Unable to allocate stroke data');
    let complete = false;
    try {
      emit((...step) => api.path_cmd(ptr, ...step));
      complete = true;
    } finally {
      if (!api.end_wide(ptr, complete) && complete) throw new Error('Unable to allocate stroke data');
    }
  }
  polygon(points, color) {
    if (!points.length) return;
    this.fillPath(color, emit => {
      for (let i = 0; i < points.length; i++) emit(i ? 1 : 0, ...points[i]);
      emit(4);
    });
  }
  draw(bc) {
    if (bc.color.getAlpha() === 0 || !Number.isFinite(bc.stroke)) return;
    const world = [bc.x1, bc.y1, bc.ctrlx1, bc.ctrly1, bc.ctrlx2, bc.ctrly2, bc.x2, bc.y2];
    const thin = bc.stroke <= 1 && bc.color.getAlpha() === 255;
    // DrawPath casts the integer translation to float before adding it. The
    // wide path receives coordinates from the double-precision view transform.
    const x = thin ? Math.fround(this.x) : this.x;
    const y = thin ? Math.fround(this.y) : this.y;
    const coords = world.map((v,i)=>Math.fround(v-(i%2===0?x:y)));
    if (thin) {
      // DrawPath handles invalid endpoints and falls back to a line when
      // only a control point is invalid.
      api.draw_thin(this.pointer, this.width, this.height, packed(bc.color), ...coords);
    } else {
      this.fillPath(bc.color, emit => stroke(...coords, Math.max(bc.stroke, 1), emit));
    }
  }
}
