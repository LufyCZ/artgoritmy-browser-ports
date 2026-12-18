// The x86 GDI+ bilinear sampler quantizes its inverse transform to 16.16.
// Keep the single-precision operations separate: clipping can change a
// sampling coordinate even though the ideal affine map is unchanged.
const f = Math.fround;

function inferAffine(width, height, srcY, left, top, right, bottom) {
  // Axis-aligned case of the three-point transform, with srcX = 0.
  const endArea = f(width * f(srcY + height));
  const startArea = f(-srcY * width);
  const normalize = f(1 / f(endArea + startArea));
  return {
    sx: f(f(f(-height * left) + f(height * right)) * normalize),
    sy: f(f(f(-width * top) + f(width * bottom)) * normalize),
    tx: f(f(f(endArea * left) + f(startArea * left)) * normalize),
    ty: f(f(f(endArea * top) + f(startArea * bottom)) * normalize),
  };
}

function invert({sx, sy, tx, ty}) {
  const inverseDet = f(1 / f(sx * sy));
  return {
    sx: f(sy * inverseDet), sy: f(sx * inverseDet),
    tx: f(f(-tx * sy) * inverseDet), ty: f(f(-ty * sx) * inverseDet),
  };
}

export function linearZoomTransform(sw, sh, width, height, left, top, clipTop, clipBottom) {
  // GDI+ first derives the source-to-destination transform from two rects,
  // anchoring the translation to the right and bottom endpoints.
  const right = width - left, bottom = height - top;
  const x = f(right - f(f(width / sw) * sw));
  const y = f(bottom - f(f(height / sh) * sh));
  return linearDrawTransform(sw, sh, x, y, right, bottom, clipTop, clipBottom);
}

// DrawImageUnscaled supplies explicit destination points from the physical
// image size. It does not go through the rectangle endpoint anchoring above.
export function linearDrawTransform(sw, sh, left, top, right, bottom, clipTop, clipBottom) {
  let inverse = invert(inferAffine(sw, sh, 0, left, top, right, bottom));
  const sourceTop = f(f(clipTop * inverse.sy) + inverse.ty);
  const sourceBottom = f(f(clipBottom * inverse.sy) + inverse.ty);
  let y0 = 1, span = sh - 2, clipped = false;
  // The drawing path crops source rows outside the visible clip but keeps
  // a two-row margin for interpolation and the source rectangle adjustment.
  if (sourceTop > y0 && sourceTop < f(y0 + span)) {
    span = f(span - f(sourceTop - y0));
    y0 = sourceTop;
    clipped = true;
  }
  if (sourceBottom > y0 && sourceBottom < f(y0 + span)) {
    span = f(sourceBottom - y0);
    clipped = true;
  }
  let rowOffset = 0;
  if (clipped) {
    const unclamped = f(f(y0 - 1) - 1);
    const from = Math.max(0, unclamped);
    const to = Math.min(sh, f(unclamped + f(f(span + 2) + 2)));
    rowOffset = Math.max(0, Math.floor(from) - 1);
    // The clipped coordinates are mapped back through a second inverse
    // before inferring the transform of the cropped bitmap.
    const map = invert(inverse);
    const project = (v, scale, offset) => f(f(v * scale) + offset);
    inverse = invert(inferAffine(sw, f(to - from), f(from - rowOffset),
      map.tx, project(from, map.sy, map.ty), project(sw, map.sx, map.tx), project(to, map.sy, map.ty)));
  }
  const fixed = value => Math.floor(f(value * 65536 + 0.5));
  return {
    xStep: fixed(inverse.sx), yStep: fixed(inverse.sy),
    xPhase: fixed(inverse.tx), yPhase: fixed(inverse.ty) + rowOffset * 65536,
  };
}
