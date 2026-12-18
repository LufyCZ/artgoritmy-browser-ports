import { pathRaster } from '../../../../_runtime/java2d-path.mjs';
import { normalizeStrokeCoordinate, strokeContours } from './PolygonStroke.js';

// SVGOut wraps an ordinary aliased Graphics2D. It normalizes fill and wide
// stroke vertices to the quarter-pixel grid before scanning the contours.
// A thin stroke instead sends the original path directly to DrawPath.
const normalizeFill = coordinate => Math.fround(Math.floor(Math.fround(coordinate + 0.25)) + 0.25);
const normalizeStroke = coordinate => normalizeStrokeCoordinate(coordinate, 0.25, 0.25);
const packed = ([r,g,b]) => 0xff000000 | (b << 16) | (g << 8) | r;

function contour(emit, points) {
  points.forEach(([x,y],i) => emit(i ? 1 : 0,x,y));
  emit(4);
}

function roundPoint(emit, x, y, radius) {
  const offset = 0.5522847498307933 * radius;
  emit(0,x,y-radius);
  emit(3,x+offset,y-radius,x+radius,y-offset,x+radius,y);
  emit(3,x+radius,y+offset,x+offset,y+radius,x,y+radius);
  emit(3,x-offset,y+radius,x-radius,y+offset,x-radius,y);
  emit(3,x-radius,y-offset,x-offset,y-radius,x,y-radius);
  emit(4);
}

export function recorderPixels(scene, width = 600, height = 600) {
  if (!scene) return new Uint8Array(width*height*4);
  const bytes = width*height*4;
  const pixels = pathRaster.malloc(bytes);
  if (!pixels) throw new RangeError('Unable to allocate recorder surface');
  let coordinates = 0;
  try {
    coordinates = pathRaster.malloc(20*2*4);
    if (!coordinates) throw new RangeError('Unable to allocate recorder path');
    new Uint32Array(pathRaster.memory.buffer,pixels,bytes/4).fill(packed(scene.backColor ?? [204,204,204]));
    function fillPath(color,path) {
      const handle = pathRaster.begin_wide(pixels,width,height,packed(color));
      if (!handle) throw new RangeError('Unable to allocate recorder contours');
      let complete = false;
      try {
        path((...args) => pathRaster.path_cmd(handle,...args));
        complete = true;
      } finally {
        if (!pathRaster.end_wide(handle,complete) && complete) throw new RangeError('Unable to rasterize recorder contours');
      }
    }
    for (const {vertices,fill,stroke,strokeWeight} of scene.shapes) {
      if (strokeWeight <= 1) {
        new Float32Array(pathRaster.memory.buffer,coordinates,vertices.length*2).set(vertices.flat());
        const paint = (color,fill) => pathRaster.paint_poly(pixels,width,height,packed(color),coordinates,vertices.length,fill);
        if (fill) paint(fill,1);
        if (stroke) paint(stroke,0);
      } else {
        if (fill) fillPath(fill,emit => contour(emit,vertices.map(point=>point.map(normalizeFill))));
        if (!stroke) continue;
        fillPath(stroke,emit => {
          if (vertices.length === 1) {
            const [x,y] = vertices[0].map(normalizeStroke);
            roundPoint(emit,x,y,strokeWeight/2);
          } else {
            for (const path of strokeContours(vertices,strokeWeight,normalizeStroke)) contour(emit,path);
          }
        });
      }
    }
    return new Uint8Array(pathRaster.memory.buffer,pixels,bytes).slice();
  } finally {
    pathRaster.free(coordinates);
    pathRaster.free(pixels);
  }
}
