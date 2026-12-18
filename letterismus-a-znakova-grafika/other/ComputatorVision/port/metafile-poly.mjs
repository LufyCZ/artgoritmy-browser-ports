import { rasterDeviceLine } from '../../../../_runtime/gdi-line.mjs';
import { dashGeometry, dashPosition } from './metafile-dash.mjs';

const malformed = () => new Error('Metafile is not valid.');

export function readMetafilePolygons(args, enhanced, type) {
  const compact = !enhanced || type >= 85;
  const form = enhanced && compact ? type - 83 : type;
  const grouped = enhanced ? form === 7 || form === 8 : form === 0x0538;
  const stride = compact ? 4 : 8;
  const readCount = enhanced ? at => args.getUint32(at, true) : at => args.getUint16(at, true);
  const countSize = enhanced ? 4 : 2;
  const header = enhanced ? 16 : 0;
  const count = readCount(header);
  const groups = grouped ? count : 1;
  const groupStart = header + countSize * (enhanced && grouped ? 2 : 1);
  let at = groupStart + (grouped ? groups * countSize : 0);
  if (at > args.byteLength) throw malformed();
  const room = Math.floor((args.byteLength - at) / stride);
  const given = enhanced && grouped ? readCount(header + countSize) : null;
  if (given !== null && given > room) throw malformed();
  const coord = compact ? p => args.getInt16(p, true) : p => args.getInt32(p, true);
  const result = [];
  let total = 0;
  for (let group = 0; group < groups; group++) {
    const len = grouped ? readCount(groupStart + group * countSize) : count;
    total += len;
    if (total > room) throw malformed();
    const points = [];
    for (let i = 0; i < len; i++, at += stride) points.push([coord(at), coord(at + stride / 2)]);
    result.push(points);
  }
  if (given !== null && total !== given) throw malformed();
  return result;
}

export function readMetafilePolyDraw(args, type) {
  const points = readMetafilePolygons(args, true, type)[0];
  const start = 20 + points.length * (type === 92 ? 4 : 8);
  if (start + points.length > args.byteLength) throw malformed();
  const commands = [];
  for (let i = 0; i < points.length; i++) {
    const flag = args.getUint8(start + i);
    if (flag === 6) commands.push({move:true,points:[points[i]]});
    else if (flag === 2 || flag === 3) commands.push({points:[points[i]],closed:flag === 3});
    else if (flag === 4 && i + 2 < points.length && args.getUint8(start + i + 1) === 4) {
      const last = args.getUint8(start + i + 2);
      if (last !== 4 && last !== 5) throw malformed();
      commands.push({curve:true,points:points.slice(i,i+3),closed:last === 5});
      i += 2;
    } else throw malformed();
  }
  return commands;
}

export function paintPolygonFill(target, contours, color, winding, bounds, sample, mix=target.mix, destination=target.pixels) {
  if (color === null) return;
  const [clipLeft,clipTop,clipRight,clipBottom]=bounds??[0,0,target.width,target.height];
  const starts = Array.from({length:target.height}, () => []);
  for (const poly of contours) {
    if (poly.length < 3) continue;
    for (let i = 0; i < poly.length; i++) {
      const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length];
      if (y0 === y1) continue;
      const top = Math.max(0,clipTop,Math.ceil(Math.min(y0, y1)));
      const bottom = Math.min(target.height,clipBottom,Math.ceil(Math.max(y0, y1)));
      if (top >= bottom) continue;
      starts[top].push({x0,y0,dx:x1-x0,dy:y1-y0,bottom,dir:y1 > y0 ? 1 : -1});
    }
  }
  let active = [];
  for (let y = 0; y < target.height; y++) {
    active = active.filter(edge => edge.bottom > y);
    for (const edge of starts[y]) active.push(edge);
    const hits = active.map(({x0,y0,dx,dy,dir}) => ({x:x0 + (y - y0) * dx / dy,dir})).sort((a,b) => a.x - b.x);
    let rule = 0, prior = 0;
    for (const hit of hits) {
      if (rule) {
        const left = Math.max(0,clipLeft,Math.ceil(prior)), right = Math.min(target.width,clipRight,Math.ceil(hit.x));
        const from = y * target.width + left, to = y * target.width + right;
        if (sample || mix) {
          for (let x=left, i=from; i<to; x++, i++) {
            if (target.clip && !target.clip[i]) continue;
            const pixel=sample?sample(x,y):color;
            if (pixel!==null) target.pixels[i]=mix?mix(pixel,destination[i]):pixel;
          }
        } else if (right > left && !target.clip) target.pixels.fill(color, from, to);
        else if (target.clip) {
          for (let i = from; i < to; i++) if (target.clip[i]) target.pixels[i] = color;
        }
      }
      rule = winding ? rule + hit.dir : rule ^ 1;
      prior = hit.x;
    }
  }
}

// A cosmetic segment paints the pixels whose half-pixel diamonds it exits.
// In x+y and x-y coordinates the diamond becomes an axis-aligned box.
export function paintCosmeticLine(target, [x0, y0], [x1, y1], color, style) {
  if (color === null || (x0 === x1 && y0 === y1)) return;
  if (!style) {
    rasterDeviceLine([x0,y0],[x1,y1],target.width,target.height,(x,y)=>{
      if (x<0 || y<0 || x>=target.width || y>=target.height) return;
      const at = y*target.width+x;
      if (!target.clip || target.clip[at]) target.pixels[at]=target.mix?target.mix(color,target.pixels[at]):color;
    });
    return;
  }
  if (style) {
    if (x0===x1 && x0-Math.floor(x0)===0.5) x0 = x1 = Math.floor(x0);
    if (y0===y1 && y0-Math.floor(y0)===0.5) y0 = y1 = Math.floor(y0);
  }
  const acrossX = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
  const [a, b, q, r, limit] = acrossX ? [x0, x1, y0, y1, target.width] : [y0, y1, x0, x1, target.height];
  const phase = style ? dashGeometry(a,b,q,r) : null;
  const u = x0 + y0, v = x0 - y0;
  const du = x1 + y1 - u, dv = x1 - y1 - v;
  function hit(x, y) {
    if (x < 0 || y < 0 || x >= target.width || y >= target.height) return;
    let enter = 0, exit = Infinity;
    function intersect(delta, center, origin) {
      const a = (center - 0.5 - origin) / delta, b = (center + 0.5 - origin) / delta;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
    }
    const cu = x + y, cv = x - y;
    // A diagonal precisely on a diamond edge belongs to the upper
    // scanline.
    if (du) intersect(du, cu, u);
    else if (u - cu <= -0.5 || u - cu > 0.5) return;
    if (dv) intersect(dv, cv, v);
    else if (v - cv < -0.5 || v - cv >= 0.5) return;
    const at = y * target.width + x;
    if (exit <= 0 || exit > 1 || enter > exit || (target.clip && !target.clip[at])) return;
    if (enter === exit) {
      // When a segment passes through a diamond tip between pixels,
      // prefer the pixel to its left or above it.
      const px = x0 + (x1-x0)*exit, py = y0 + (y1-y0)*exit;
      if (!((px === x+0.5 && py === y) || (px === x && py === y+0.5))) return;
    }
    if (!phase || dashPosition(style.pattern,style.phase+phase.direction*((acrossX?x:y)-phase.start))) {
      target.pixels[at] = target.mix?target.mix(color,target.pixels[at]):color;
    } else if (style.background !== null) {
      target.pixels[at] = target.mix?target.mix(style.background,target.pixels[at]):style.background;
    }
  }
  const first = Math.max(0, Math.ceil(Math.min(a, b) - 0.5));
  const last = Math.min(limit - 1, Math.floor(Math.max(a, b) + 0.5));
  for (let i = first; i <= last; i++) {
    const minor = q + Math.max(0, Math.min(1, (i - a) / (b - a))) * (r - q);
    for (let j = Math.floor(minor); j <= Math.ceil(minor); j++) {
      if (acrossX) hit(i, j);
      else hit(j, i);
    }
  }
  if (phase) style.phase = (style.phase+phase.count)%style.pattern.period;
}
